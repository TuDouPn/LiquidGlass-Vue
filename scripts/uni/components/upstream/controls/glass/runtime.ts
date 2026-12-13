// A single WebGL2 context renders compatible controls in place. Local
// canvases handle separate clips, nested glass and sparse layouts. The
// shader interpolates cached endpoint textures for all three controls.
//
// Plain WebGL2, no dependencies. It was written on three.js (WebGPURenderer on its WebGL
// backend, the shader as a TSL node graph), and this draws the same pixels: FRAGMENT is the GLSL
// three made of that graph, statement for statement, with its variables given names.
import { HANDED_ON, LIGHT, stepSpring, type Spring } from '../../engine'
import { attachTarget, detachTarget, glassDpr } from '../../render-target'
import { queueFrame } from '../../frame'
import { controlStage, type ControlLayout } from './stage'
import { watchGlassPanel } from '../../panel'
import type { LensState } from './physics'
import { glassTokens, hexToRgb, type GlassThemeName, type GlassTokens } from './tokens'

export type GlassViewSpec = {
  /** Canvas size in CSS px. */
  width: number
  height: number
  /** CSS px per design unit. */
  unit: number
  /** Advance animation; return true while anything still moves. */
  step?: (dt: number, reducedMotion: boolean) => boolean
  /** Equal track styles can share a texture across the page. */
  trackKey: string
  interpolateTrack?: boolean
  /** Design coordinates. Positive length clips a pill, zero draws a check. */
  reveal?: readonly [x: number, y: number, radiusOrBox: number, length: number]
  paintValue: () => number
  paint: (bg: CanvasRenderingContext2D, tokens: GlassTokens, value: number) => void
  lens: () => LensState
  /** Rim highlight leans toward the cursor. Off = fixed studio lighting. */
  cursorLight?: boolean
  /** Redraw every frame even while nothing moves (the naive loop the site's demo compares against). */
  alwaysRender?: boolean
}

/** Running totals for one view: GPU passes and main-thread time spent in them. */
export type GlassViewStats = { renders: number; ms: number }

export type GlassViewHandle = {
  invalidate: () => void
  dispose: () => void
  stats: () => GlassViewStats
}

const SHADER_DPR_REF = 2.27 // device px per design unit of the hero slider on a typical laptop

type Track = {
  refs: number
  base: WebGLTexture
  active: WebGLTexture | null
  reveal?: GlassViewSpec['reveal']
  pending: View[]
}

type View = {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  spec: () => GlassViewSpec
  track?: Track
  trackKey?: string
  fill: number
  rowIndex: number
  u: ReturnType<typeof createUniforms>
  devW: number
  devH: number
  dpr: number
  dirty: boolean
  visible: boolean
  surface: string
  /** Last lens centre in design units, for aiming the cursor light. */
  lensX: number
  lensY: number
  /** Where the cursor light last pointed, in half degrees (9999 = nowhere yet). */
  aim: number
  /** Last lens half size in design units, as drawn (0 while it is hidden). */
  lensHx: number
  lensHy: number
  /** Pointer light (LIGHT in engine.ts): how bright, where from the lens centre (CSS px), and why. */
  light: { glow: Spring; x: number; y: number; press: boolean; key: boolean }
  renders: number
  renderMs: number
}

type Vec2 = [number, number]
type Vec3 = [number, number, number]
type Vec4 = [number, number, number, number]

/** What a view last asked the shader for. Lengths are in design units unless they say otherwise. */
function createUniforms() {
  return {
    size: [1, 1] as Vec2,
    unit: 1,
    devicePx: 1,
    blurShift: 0,
    center: [0, 0] as Vec2,
    half: [1, 1] as Vec2,
    radius: 1,
    bevel: 1,
    refract: 0,
    mag: 0,
    disp: 0,
    blurC: 0.35,
    blurE: 2.2,
    frost: 0,
    rim: 0.55,
    caustic: 0.08,
    inner: 0.1,
    topRefl: 0.3,
    shOp: 0.12,
    shSoft: 34,
    shOff: 22,
    stretch: [1, 1] as Vec2,
    shift: [0, 0] as Vec2,
    frostCenter: [0.98, 0.98, 0.99] as Vec3,
    frostEdge: [0.89, 0.89, 0.91] as Vec3,
    surface: [0.87, 0.87, 0.89] as Vec3,
    lensOn: 1,
    // Cursor light: direction from the lens to the pointer and its fade-in amount.
    lightDir: [0, -1] as Vec2,
    lightMix: 0,
    // Pointer light: its centre from the lens centre and its radius (design units), and how white.
    light: [0, 0, 1, 0] as Vec4,
  }
}

// The quad three's PlaneGeometry drew: two triangles that meet on the same diagonal, each corner
// with its place in the layers (v = 1 at the top).
const QUAD = new Float32Array([-1, 1, 0, 1, -1, -1, 0, 0, 1, 1, 1, 1, -1, -1, 0, 0, 1, -1, 1, 0, 1, 1, 1, 1])

const UNIFORMS = ['uSize', 'uUnit', 'uCenter', 'uStretch', 'uHalf', 'uRadius', 'uBevel', 'uRefract', 'uShift', 'uMag', 'uDisp', 'uBlurC', 'uBlurE', 'uBlurShift', 'uSurface', 'uTopRefl', 'uFrostCenter', 'uFrostEdge', 'uFrost', 'uInner', 'uLightDir', 'uLightMix', 'uDevicePx', 'uRim', 'uCaustic', 'uLight', 'uLensOn', 'uShSoft', 'uShOff', 'uShOp'] as const
const BATCH_SIZE = 8
const VERTEX = `#version 300 es
in vec2 aPos;
in vec2 aUv;
out vec2 vUv;
flat out int row;
uniform float rows;
uniform vec4 placements[${BATCH_SIZE}];
void main() {
  vUv = aUv;
  row = gl_InstanceID;
  if (rows == 0.0) {
    vec4 box = placements[row];
    gl_Position = vec4(aPos * box.xy + box.zw, 0.0, 1.0);
  } else {
    float y = 1.0 - (1.0 - aPos.y + 2.0 * float(row)) / rows;
    gl_Position = vec4(aPos.x, y, 0.0, 1.0);
  }
}
`

// Hero slider constants (params.ts), as they stand in the shader: centre flatness 1.4 (its
// inverse, 0.7142857142857143), normal strength 42, edge distortion 1.6, fresnel power 6, rim
// width 1.1. The engine darkens linear colour; on sRGB values the same factor is k^(1 / 2.2),
// the 0.45454545454545453 below. q… is the rounded box's distance, written out where it is used:
// ( length( max( q, 0 ) ) + min( max( q.x, q.y ), 0 ) ) - radius.
//
// Do not tidy this source. A GPU's compiler rounds by the shape of an expression: the same maths
// in helper functions, or the values as plain uniforms and not a block, came out one level of
// colour off in a few pixels of every thousand controls. As it stands it matches three's output
// on every pixel. (No backtick may appear in it: it is a template string.)
//
// Two things were changed in it since, both where GLSL leaves the result undefined and some GPUs
// answer with a stray pixel: a squared value goes through abs() first (pow() of a negative base),
// and the slope under sdfDir is not normalized where it is ( 0, 0 ). On a GPU that drew them right
// the pixels are the same. perf/glsl/check.mjs finds such places.
const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

struct Parameters {
  vec2 uSize;
  float uUnit;
  vec2 uCenter;
  vec2 uStretch;
  vec2 uHalf;
  float uRadius;
  float uBevel;
  float uRefract;
  vec2 uShift;
  float uMag;
  float uDisp;
  float uBlurC;
  float uBlurE;
  float uBlurShift;
  vec3 uSurface;
  float uTopRefl;
  vec3 uFrostCenter;
  vec3 uFrostEdge;
  float uFrost;
  float uInner;
  vec2 uLightDir;
  float uLightMix;
  float uDevicePx;
  float uRim;
  float uCaustic;
  vec4 uLight;
  float uLensOn;
  float uShSoft;
  float uShOff;
  float uShOp;
  float uFill;
};
layout(std140) uniform Lens { Parameters params[${BATCH_SIZE}]; };
flat in int row;
${UNIFORMS.map(name => '#define ' + name + ' params[row].' + name).join('\n')}
uniform sampler2D uBack;
uniform sampler2D uActive;
uniform vec4 uTrack;
float stroke(vec2 pos, vec2 start, vec2 delta, float progress) {
  vec2 v = pos - start;
  float t = clamp(dot(v, delta) / dot(delta, delta), 0.0, progress);
  return length(v - t * delta);
}

// Clip the accent at each refracted sample, before applying the lens.
// Only endpoints are textures. Moving the thumb or drawing the check
// never needs to read a canvas back or regenerate a mip chain.
vec4 trackAt(vec2 uv, float level) {
  float fill = params[row].uFill;
  vec4 baseColor = textureLod(uBack, uv, level);
  if (fill <= 0.0) return baseColor;
  vec4 accent = textureLod(uActive, uv, level);
  if (uTrack.z == 0.0) return mix(baseColor, accent, fill);

  vec2 pos = vec2(uv.x, 1.0 - uv.y) * uSize / uUnit - uTrack.xy;
  float aa = 0.6 * exp2(max(0.0, level)) / uUnit;
  if (uTrack.w > 0.0) {
    float r = uTrack.z;
    pos.x -= max(2.0 * r, fill * uTrack.w) - r;
    if (fill >= 1.0 || pos.x <= 0.0) return accent;
    return mix(accent, baseColor, smoothstep(r - aa, r + aa, length(pos)));
  }

  vec4 color = mix(baseColor, accent, fill);
  if (fill <= 0.02) return color;
  pos /= uTrack.z;
  aa /= uTrack.z;
  const vec2 a = vec2(-0.27, 0.02), b = vec2(-0.08, 0.20), c = vec2(0.29, -0.20);
  float split = length(b - a) / (length(b - a) + length(c - b));
  float d = stroke(pos, a, b - a, min(1.0, fill / split));
  if (fill > split) d = min(d, stroke(pos, b, c - b, (fill - split) / (1.0 - split)));
  return mix(color, vec4(1.0), fill * (1.0 - smoothstep(0.065 - aa, 0.065 + aa, d)));
}

in vec2 vUv;
out vec4 outColor;

vec2 px;
vec2 p;
vec2 st;
vec2 stBack;
vec4 baseTexel;
vec4 base;
vec2 local;
vec2 q;
float dist;
vec2 qH;
float h;
vec2 qHx;
vec2 qHy;
vec3 normal;
float depth;
float edge;
vec2 qDx;
vec2 qDy;
vec2 sdfSlope;
vec2 sdfDir;
vec2 refr;
vec2 origin;
vec2 magnified;
vec2 atG;
vec2 uvG;
float disp;
vec2 atR;
vec2 uvR;
vec2 stR;
float lod;
vec4 texelR;
vec2 uvGreen;
vec2 stG;
vec4 texelG;
vec2 atB;
vec2 uvB;
vec2 stB;
vec4 texelB;
vec3 glass;
float nx;
float up;
float left;
float right;
float down;
float lightCos;
float facing;
vec3 rimCol;
float away;
float lean;
float rimW;
float aa;
float mask;
vec2 qNear;
vec2 qFar;
float keep;
vec4 col;

void main() {
  px = ( vec2( vUv.x, ( 1.0 - vUv.y ) ) * uSize );
  p = ( px / vec2( uUnit ) );
  st = vec2( vUv.x, vUv.y );
  stBack = st;
  baseTexel = trackAt(stBack, 0.0);
  base = baseTexel;

  // The lens: this pixel from its centre, and how far outside its edge (negative inside)
  local = ( ( p - uCenter ) / uStretch );
  q = ( ( abs( local ) - uHalf ) + vec2( uRadius ) );
  dist = ( ( length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) ) - uRadius );

  // The edge of the lens, one pixel soft
  aa = max( fwidth( dist ), 0.0001 );
  mask = ( smoothstep( aa, ( - aa ), dist ) * uLensOn );

  // Glass drop shadow (tight + ambient), kept close to the glass and faded at the canvas border
  qNear = ( ( abs( ( local - vec2( 0.0, uShOff ) ) ) - uHalf ) + vec2( uRadius ) );
  qFar = ( ( abs( ( local - vec2( 0.0, ( uShOff * 1.6 ) ) ) ) - uHalf ) + vec2( uRadius ) );
  keep = pow( clamp( ( 1.0 - ( ( clamp( ( ( ( ( ( 1.0 - smoothstep( -6.0, uShSoft, ( ( length( max( qNear, 0.0 ) ) + min( max( qNear.x, qNear.y ), 0.0 ) ) - uRadius ) ) ) * uShOp ) + ( ( 1.0 - smoothstep( -10.0, ( uShSoft * 1.5 ), ( ( length( max( qFar, 0.0 ) ) + min( max( qFar.x, qFar.y ), 0.0 ) ) - uRadius ) ) ) * uShOp ) ) * ( ( smoothstep( -0.1, 0.9, ( local.y / uHalf.y ) ) * 0.92 ) + 0.08 ) ) * smoothstep( -4.0, 14.0, dist ) ), 0.0, 0.85 ) * smoothstep( 0.0, 14.0, min( min( px.x, px.y ), min( ( uSize.x - px.x ), ( uSize.y - px.y ) ) ) ) ) * uLensOn ) ), 0.0, 1.0 ), 0.45454545454545453 );

  // Most pixels on a slider are track or transparent margin. Once the
  // one-pixel edge is resolved, those need only the track and its shadow.
  if (mask == 0.0) {
    outColor = max(vec4(base.xyz * keep, base.w + (1.0 - base.w) * (1.0 - keep)), 0.0);
    return;
  }

  // Surface normal from the bevel height field (0 at the rim, 1 across the flat middle)
  qH = ( ( abs( local ) - uHalf ) + vec2( uRadius ) );
  h = sqrt( ( 1.0 - pow( ( 1.0 - pow( clamp( ( ( - ( ( length( max( qH, 0.0 ) ) + min( max( qH.x, qH.y ), 0.0 ) ) - uRadius ) ) / uBevel ), 0.0, 1.0 ), 0.7142857142857143 ) ), 2.0 ) ) );
  qHx = ( ( abs( ( local + vec2( 1.25, 0.0 ) ) ) - uHalf ) + vec2( uRadius ) );
  qHy = ( ( abs( ( local + vec2( 0.0, 1.25 ) ) ) - uHalf ) + vec2( uRadius ) );
  normal = normalize( vec3( ( - ( ( vec2( ( sqrt( ( 1.0 - pow( ( 1.0 - pow( clamp( ( ( - ( ( length( max( qHx, 0.0 ) ) + min( max( qHx.x, qHx.y ), 0.0 ) ) - uRadius ) ) / uBevel ), 0.0, 1.0 ), 0.7142857142857143 ) ), 2.0 ) ) ) - h ), ( sqrt( ( 1.0 - pow( ( 1.0 - pow( clamp( ( ( - ( ( length( max( qHy, 0.0 ) ) + min( max( qHy.x, qHy.y ), 0.0 ) ) - uRadius ) ) / uBevel ), 0.0, 1.0 ), 0.7142857142857143 ) ), 2.0 ) ) ) - h ) ) / vec2( 1.25 ) ) * vec2( 42.0 ) ) ), 1.0 ) );
  depth = clamp( ( 1.0 - h ), 0.0, 1.0 );
  edge = smoothstep( ( uBevel * 0.35 ), 0.0, ( - dist ) );
  qDx = ( ( abs( ( local + vec2( 1.25, 0.0 ) ) ) - uHalf ) + vec2( uRadius ) );
  qDy = ( ( abs( ( local + vec2( 0.0, 1.25 ) ) ) - uHalf ) + vec2( uRadius ) );
  // On the diagonal of a box's flat middle a step to either side leaves the distance as it was:
  // the slope is ( 0, 0 ), and normalize() of that is not a number, which some GPUs draw as a
  // stray pixel. There the glass is flat, so it faces nowhere. Every other pixel is as it was.
  sdfSlope = vec2( ( ( ( length( max( qDx, 0.0 ) ) + min( max( qDx.x, qDx.y ), 0.0 ) ) - uRadius ) - dist ), ( ( ( length( max( qDy, 0.0 ) ) + min( max( qDy.x, qDy.y ), 0.0 ) ) - uRadius ) - dist ) );
  sdfDir = ( dot( sdfSlope, sdfSlope ) > 0.0 ) ? normalize( sdfSlope ) : vec2( 0.0 );

  // Refraction with chromatic dispersion; the layers are read where nothing was drawn as the
  // surface the control sits on
  refr = ( - ( ( sdfDir * vec2( uRefract ) ) * vec2( pow( edge, 1.6 ) ) ) );
  origin = ( uCenter + uShift );
  magnified = ( local * vec2( ( 1.0 / ( ( uMag * h ) + 1.0 ) ) ) );
  atG = ( ( ( origin + magnified ) + refr ) * vec2( uUnit ) );
  uvG = clamp( vec2( ( atG.x / uSize.x ), ( 1.0 - ( atG.y / uSize.y ) ) ), vec2( 0.0005, 0.0005 ), vec2( 0.9995, 0.9995 ) );
  disp = ( uDisp * 0.35 );
  atR = ( ( ( origin + magnified ) + ( refr * vec2( ( disp + 1.0 ) ) ) ) * vec2( uUnit ) );
  uvR = clamp( vec2( ( atR.x / uSize.x ), ( 1.0 - ( atR.y / uSize.y ) ) ), vec2( 0.0005, 0.0005 ), vec2( 0.9995, 0.9995 ) );
  stR = uvR;
  lod = max( ( mix( uBlurC, uBlurE, pow( edge, 1.3 ) ) + uBlurShift ), 0.0 );
  texelR = trackAt(stR, lod);
  uvGreen = uvG;
  stG = uvGreen;
  texelG = trackAt(stG, lod);
  atB = ( ( ( origin + magnified ) + ( refr * vec2( ( 1.0 - disp ) ) ) ) * vec2( uUnit ) );
  uvB = clamp( vec2( ( atB.x / uSize.x ), ( 1.0 - ( atB.y / uSize.y ) ) ), vec2( 0.0005, 0.0005 ), vec2( 0.9995, 0.9995 ) );
  stB = uvB;
  texelB = trackAt(stB, lod);
  glass = vec3( ( texelR.xyz + ( vec3( ( 1.0 - texelR.w ) ) * uSurface ) ).x, ( texelG.xyz + ( vec3( ( 1.0 - texelG.w ) ) * uSurface ) ).y, ( texelB.xyz + ( vec3( ( 1.0 - texelB.w ) ) * uSurface ) ).z );

  // Top reflection
  nx = ( local.x / uHalf.x );
  glass = ( glass * pow( clamp( ( vec3( 1.0 ) - ( vec3( 1.0, 1.0, 0.72 ) * vec3( ( ( ( ( smoothstep( 0.75, -0.05, ( local.y / uHalf.y ) ) * ( ( nx * -0.12 ) + 1.0 ) ) * uTopRefl ) * 0.6 ) + 0.02 ) ) ) ), vec3( 0.0 ), vec3( 1.0 ) ), vec3( 0.45454545454545453 ) ) );

  // Frosted resting state
  glass = mix( glass, mix( uFrostCenter, uFrostEdge, pow( depth, 1.6 ) ), uFrost );

  // Inner shading
  up = clamp( ( - sdfDir.y ), 0.0, 1.0 );
  left = clamp( ( - sdfDir.x ), 0.0, 1.0 );
  right = clamp( sdfDir.x, 0.0, 1.0 );
  down = clamp( sdfDir.y, 0.0, 1.0 );
  glass = ( glass * vec3( pow( clamp( ( 1.0 - ( ( ( smoothstep( ( uBevel * -0.19 ), ( uBevel * -0.024 ), dist ) * ( ( ( up + ( left * 0.6 ) ) + ( right * 0.3 ) ) + ( down * 0.15 ) ) ) * uInner ) * 2.2 ) ), 0.0, 1.0 ), 0.45454545454545453 ) ) );
  glass = ( glass * vec3( pow( clamp( ( 1.0 - ( ( ( smoothstep( ( uBevel * -0.73 ), ( uBevel * -0.13 ), dist ) * left ) * uInner ) * 2.0 ) ), 0.0, 1.0 ), 0.45454545454545453 ) ) );
  glass = ( glass * vec3( pow( clamp( ( 1.0 - ( ( ( exp( ( - pow( abs( ( ( dist + ( uBevel * 0.45 ) ) / ( uBevel * 0.26 ) ) ), 2.0 ) ) ) * ( ( ( ( right * 0.9 ) + ( up * 0.5 ) ) + ( left * 0.4 ) ) + ( down * 0.3 ) ) ) * uInner ) * 1.5 ) ), 0.0, 1.0 ), 0.45454545454545453 ) ) );

  // Rim light + fresnel. With a pointer on the page the rim faces the cursor instead: a bright
  // lit side and a faint cool bounce on the far side, so the highlight drifts a little as the
  // cursor moves. Only lean the fixed studio lighting toward the cursor (0.4): a full swing
  // reads as fake.
  lightCos = dot( sdfDir, uLightDir );
  facing = clamp( lightCos, 0.0, 1.0 );
  rimCol = mix( vec3( 1.0, 1.0, 1.0 ), mix( vec3( 0.82, 0.9, 1.08 ), vec3( 1.2, 0.95, 0.78 ), smoothstep( 0.1, -0.5, nx ) ), ( down * 0.6 ) );
  away = clamp( ( - lightCos ), 0.0, 1.0 );
  lean = ( uLightMix * 0.4 );
  rimCol = mix( rimCol, vec3( 0.12, 0.6, 1.2 ), ( mix( left, away, lean ) * 0.85 ) );
  rimW = max( ( uDevicePx * 1.1 ), 1.0 );
  glass = ( glass + ( rimCol * vec3( ( ( ( smoothstep( ( rimW * 1.6 ), 0.0, abs( ( dist + ( rimW * 1.8 ) ) ) ) * mix( ( ( ( ( pow( right, 2.0 ) * exp( ( - pow( abs( ( local.y / 30.0 ) ), 2.0 ) ) ) ) * 0.9 ) + ( pow( down, 2.0 ) * 0.2 ) ) + ( pow( left, 2.0 ) * 0.55 ) ), ( ( pow( facing, 2.0 ) * 0.9 ) + ( pow( away, 2.0 ) * 0.55 ) ), lean ) ) * uRim ) + ( ( pow( clamp( ( 1.0 - normal.z ), 0.0, 1.0 ), 6.0 ) * mix( right, facing, lean ) ) * 0.02 ) ) ) ) );

  // Caustic
  glass = ( glass + ( vec3( 1.0, 0.92, 0.86 ) * vec3( ( ( smoothstep( 0.72, 0.98, depth ) * down ) * uCaustic ) ) ) );

  // Pointer light (LIGHT in engine.ts): white laid over the glass, strongest under the
  // pointer and falling off evenly to nothing at its radius.
  glass = mix( glass, vec3( 1.0, 1.0, 1.0 ), ( uLight.w * max( ( 1.0 - ( length( ( ( p - uCenter ) - uLight.xy ) ) / max( uLight.z, 0.001 ) ) ), 0.0 ) ) );

  // The backdrop under its shadow outside the lens, glass inside.
  col = mix(vec4(base.xyz * keep, base.w + (1.0 - base.w) * (1.0 - keep)), vec4(clamp(glass, 0.0, 1.0), 1.0), mask);
  outColor = max( vec4( col.xyz, col.w ), 0.0 );
}
`

function makeLayer() {
  const canvas = document.createElement('canvas')
  canvas.width = 2
  canvas.height = 2
  return canvas
}

function themeOf(el: HTMLElement): GlassThemeName {
  // The nearest data-theme wins; otherwise a Tailwind/shadcn-style class="dark" on <html>.
  const scoped = el.closest('[data-theme]')?.getAttribute('data-theme')
  if (scoped) return scoped === 'dark' ? 'dark' : 'light'
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

function setVec3(u: Vec3, hex: string) {
  const [r, g, b] = hexToRgb(hex)
  u[0] = r
  u[1] = g
  u[2] = b
}

async function createRuntime() {
  const direct = matchMedia('(pointer: coarse)').matches
  const glCanvas = document.createElement('canvas')
  const context = glCanvas.getContext('webgl2', { preserveDrawingBuffer: direct, alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false })
  if (!context) throw new Error('WebGL2 is not available')
  const gl = context
  let glW = 0
  let glH = 0
  /** Where each member of the Lens block starts, in floats, and the block as it is sent. */
  let at: Record<(typeof UNIFORMS)[number] | 'uFill', number>
  let stride = 0
  const boxes = new Float32Array(4 * BATCH_SIZE)
  let placements: WebGLUniformLocation | null
  let rows: WebGLUniformLocation | null
  let reveal: WebGLUniformLocation | null
  let block = new Float32Array(0)
  /** False between a lost context and its return: nothing is drawn. */
  let alive = false

  /** The program, the quad and the state every draw shares. Again after a lost context comes back. */
  function setUp() {
    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!
      gl.shaderSource(sh, src)
      gl.compileShader(sh)
      return sh
    }
    const vs = compile(gl.VERTEX_SHADER, VERTEX)
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT)
    const program = gl.createProgram()!
    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.bindAttribLocation(program, 0, 'aPos')
    gl.bindAttribLocation(program, 1, 'aUv')
    gl.linkProgram(program)
    // A shader's own status is asked for only when linking fails (as in engine.ts).
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      if (gl.isContextLost()) return false
      for (const sh of [vs, fs]) if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.warn('[liquid-glass] control shader failed to compile', gl.getShaderInfoLog(sh))
      throw new Error('The glass shader did not link')
    }
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, QUAD, gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8)
    const lens = gl.getUniformBlockIndex(program, 'Lens')
    gl.uniformBlockBinding(program, lens, 0)
    const fields = [...UNIFORMS, 'uFill']
    const indices = gl.getUniformIndices(program, [...fields.map(name => 'params[0].' + name), 'params[1].uSize'])!
    const offsets: number[] = gl.getActiveUniforms(program, indices, gl.UNIFORM_OFFSET)
    at = Object.fromEntries(fields.map((name, i) => [name, offsets[i] / 4])) as typeof at
    // Some WebViews report a block size without the final struct's trailing
    // padding. Use actual array offsets, never block size / instance count.
    stride = (offsets[fields.length] - offsets[0]) / 4
    block = new Float32Array(Math.max(stride * BATCH_SIZE, gl.getActiveUniformBlockParameter(program, lens, gl.UNIFORM_BLOCK_DATA_SIZE) / 4))
    placements = gl.getUniformLocation(program, 'placements[0]')
    rows = gl.getUniformLocation(program, 'rows')
    reveal = gl.getUniformLocation(program, 'uTrack')
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, gl.createBuffer())
    gl.bufferData(gl.UNIFORM_BUFFER, block.byteLength, gl.DYNAMIC_DRAW)
    gl.uniform1i(gl.getUniformLocation(program, 'uBack'), 0)
    gl.uniform1i(gl.getUniformLocation(program, 'uActive'), 1)
    // The glass is opaque where it draws and the canvas is see-through elsewhere: nothing blends.
    gl.disable(gl.BLEND)
    gl.disable(gl.DEPTH_TEST)
    // The layers are 2D canvases: top row at v = 1, colour already multiplied by alpha, untouched.
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
    return true
  }
  alive = setUp()

  /** Uploads a layer into its texture (made on first use), the backdrop with its mipmaps for the blur. */
  function upload(tex: WebGLTexture | null, layer: HTMLCanvasElement) {
    gl.activeTexture(gl.TEXTURE0)
    if (!tex) {
      tex = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, layer)
    } else {
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, layer)
    }
    gl.generateMipmap(gl.TEXTURE_2D)
    return tex!
  }

  // Copy on write. Identical resting or moving controls reuse the same GPU
  // texture. A switch only needs its two endpoints, even during a drag.
  const tracks = new Map<string, Track>()
  const batches = new Set<Track>()
  // Different controls can animate on the same frame. Resizing a shared
  // 2D context between slider and checkbox uploads reallocates its pixels.
  const brushes = new Map<string, CanvasRenderingContext2D>()
  function brushFor(width: number, height: number) {
    const key = width + 'x' + height
    const found = brushes.get(key)
    if (found) return found
    const canvas = makeLayer()
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')!
    if (brushes.size === BATCH_SIZE) brushes.delete(brushes.keys().next().value!)
    brushes.set(key, ctx)
    return ctx
  }
  function release(v: View) {
    const t = v.track
    v.track = undefined
    if (!t || --t.refs) return
    tracks.delete(v.trackKey!)
    if (alive) {
      gl.deleteTexture(t.base)
      gl.deleteTexture(t.active)
    }
  }

  function background(v: View, spec: GlassViewSpec, theme: GlassThemeName) {
    const fade = spec.interpolateTrack
    const fill = spec.paintValue()
    v.fill = fade ? fill : 0
    const key = [spec.trackKey, theme, spec.width, spec.height, spec.unit, v.dpr, fade ? (spec.reveal?.join(',') ?? 'fade') : fill].join('|')
    if (v.track && v.trackKey === key) return
    const hit = tracks.get(key)
    if (hit) {
      release(v)
      v.trackKey = key
      v.track = hit
      hit.refs++
      return
    }
    let t = v.track
    if (t && t.refs === 1) tracks.delete(v.trackKey!)
    else {
      release(v)
      t = undefined
    }
    const brush = brushFor(v.devW, v.devH)
    const paint = (value: number, current: WebGLTexture | null) => {
      brush.clearRect(0, 0, v.devW, v.devH)
      brush.save()
      brush.scale(v.dpr, v.dpr)
      spec.paint(brush, glassTokens[theme], value)
      brush.restore()
      return upload(current, brush.canvas)
    }
    const base = paint(fade ? 0 : fill, t?.base ?? null)
    const active = fade ? paint(1, t?.active ?? null) : null
    v.trackKey = key
    v.track = { refs: 1, base, active, reveal: spec.reveal, pending: [] }
    tracks.set(key, v.track)
  }

  const views = new Set<View>()
  const suspended = new Set<View>()
  const coarse = window.matchMedia('(pointer: coarse)')
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

  // The loop runs only while a control moves, a view is dirty or the cursor light changes;
  // at rest it stops completely, and whatever can change a control wakes it.
  let raf = 0
  const wake = () => {
    if (!raf) raf = queueFrame(tick, () => beam.id !== -1 && beam.over instanceof Element &&
      !!beam.over.closest('[role=switch],[role=checkbox],[data-slot=slider-track]'))
  }

  const stage = direct ? controlStage<View>(glCanvas, wake) : null

  // A lost context takes the program and every texture with it. When it comes back they are
  // made again and every view is drawn again; until then the canvases keep their last picture.
  glCanvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    alive = false
  })
  glCanvas.addEventListener('webglcontextrestored', () => {
    stage?.mark()
    tracks.clear()
    batches.clear()
    for (const v of views) {
      v.track = undefined
      v.dirty = true
    }
    glW = glCanvas.width
    glH = glCanvas.height
    alive = setUp()
    wake()
  })

  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      for (const v of views) {
        if (v.canvas === entry.target) {
          stage?.mark()
          v.visible = entry.isIntersecting
          if (v.visible) v.dirty = true
        }
      }
    }
    wake()
  })
  // Theme switches anywhere re-render every view.
  const themeChanged = () => {
    views.forEach((v) => (v.dirty = true))
    wake()
  }
  new MutationObserver(themeChanged).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
    subtree: true,
  })
  // class="dark" is only watched on <html> (a subtree class watch would fire on every re-render).
  new MutationObserver(themeChanged).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

  function resizeLayers(v: View, spec: GlassViewSpec) {
    const dpr = glassDpr(coarse.matches)
    const devW = Math.max(2, Math.round(spec.width * dpr))
    const devH = Math.max(2, Math.round(spec.height * dpr))
    if (devW === v.devW && devH === v.devH && dpr === v.dpr) return
    v.devW = devW
    v.devH = devH
    v.dpr = dpr
    stage?.mark()
    v.canvas.width = devW
    v.canvas.height = devH
    release(v)
  }

  // Cursor light, shared by every view. `mix` fades in on the first move and out when the
  // pointer leaves the window, so touch-only or idle pages keep the original fixed lighting.
  const pointer = { x: 0, y: 0, active: false, moved: false, mix: 0 }
  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return
      pointer.x = e.clientX
      pointer.y = e.clientY
      pointer.active = true
      pointer.moved = true
      wake()
    },
    { passive: true },
  )
  // Scrolling moves the controls under a still cursor.
  window.addEventListener(
    'scroll',
    () => {
      pointer.moved = true
      wake()
    },
    { passive: true, capture: true },
  )
  document.documentElement.addEventListener('pointerleave', () => {
    pointer.active = false
    pointer.moved = true
    wake()
  })
  // A control answers a press by writing to the refs its `step` reads, and tells no one:
  // any press or release on the page starts the loop, which stops again if nothing moved.
  for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'pointerout'] as const) {
    window.addEventListener(type, wake, { passive: true, capture: true })
  }

  // Pointer light (LIGHT in engine.ts), as the kit's own engine does it: a held pointer (or
  // Space / Enter on the focused control) lights the glass where the press landed, and the light
  // stays at that point of the glass until it lets go. It follows nothing.
  const beam = { x: 0, y: 0, over: null as EventTarget | null, id: -1 }
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!LIGHT.on || e.pointerId !== beam.id) return
      beam.x = e.clientX
      beam.y = e.clientY
      beam.over = e.target
    },
    { passive: true, capture: true },
  )
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (!LIGHT.on || e.button !== 0 || HANDED_ON.has(e)) return
      beam.x = e.clientX
      beam.y = e.clientY
      beam.over = e.target
      beam.id = e.pointerId
    },
    { passive: true, capture: true },
  )
  const lift = (e: PointerEvent) => {
    if (e.pointerId !== beam.id) return
    beam.id = -1
    for (const v of views) v.light.press = false
  }
  window.addEventListener('pointerup', lift, { passive: true, capture: true })
  window.addEventListener('pointercancel', lift, { passive: true, capture: true })
  const key = (e: KeyboardEvent) => {
    if (e.key !== ' ' && e.key !== 'Enter') return
    const down = e.type === 'keydown'
    if (down && (!LIGHT.on || e.repeat)) return
    const focused = document.activeElement
    for (const v of views) {
      const host = v.canvas.parentElement
      const held = down && !!focused && !!host && (host.contains(focused) || focused.contains(host))
      if (held && !v.light.key && !v.light.press) v.light.x = v.light.y = 0
      v.light.key = held
    }
    wake()
  }
  window.addEventListener('keydown', key, true)
  window.addEventListener('keyup', key, true)
  window.addEventListener(
    'focusout',
    () => {
      for (const v of views) v.light.key = false
      wake()
    },
    true,
  )

  /** Works out and advances a view's pointer light. `changed`: it must be drawn again; `moving`: it still changes. */
  function pointerLight(v: View, spec: GlassViewSpec, dt: number, still: boolean) {
    const l = v.light
    const u = v.u.light
    if (!LIGHT.on && l.glow.x === 0 && u[3] === 0) return { changed: false, moving: false }
    // (Only a held pointer that has not lit this glass yet can light it: no other frame measures it.)
    if (LIGHT.on && v.lensHx > 0 && beam.id !== -1 && !l.press && beam.over instanceof Node && v.canvas.parentElement?.contains(beam.over)) {
      const rect = v.canvas.getBoundingClientRect()
      const cx = rect.left + v.lensX * spec.unit
      const cy = rect.top + v.lensY * spec.unit
      const host = v.canvas.parentElement
      const over =
        Math.abs(beam.x - cx) <= v.lensHx * spec.unit &&
        Math.abs(beam.y - cy) <= v.lensHy * spec.unit &&
        !!host &&
        !host.matches(':disabled, [data-disabled], [aria-disabled="true"]')
      if (over) {
        l.press = true
        l.x = beam.x - cx
        l.y = beam.y - cy
      }
    }
    const held = l.press || l.key
    if (!held && l.glow.x === 0 && l.glow.v === 0 && u[3] === 0) return { changed: false, moving: false }
    const target = LIGHT.on && held ? LIGHT.press : 0
    let moving = false
    if (still) {
      l.glow.x = target
      l.glow.v = 0
    } else {
      moving = stepSpring(l.glow, target, held ? { omega: (2 * Math.PI) / Math.max(LIGHT.rise, 0.01), zeta: Math.min(1, Math.max(0.05, 1 - LIGHT.riseBounce)) } : { omega: (2 * Math.PI) / Math.max(LIGHT.fade, 0.01), zeta: 1 }, dt)
    }
    const shine = Math.min(1, Math.max(0, l.glow.x))
    const strength = themeOf(v.canvas) === 'dark' ? LIGHT.strengthDark : LIGHT.strength
    const span = Math.min(Math.max(LIGHT.sizeMin, LIGHT.sizeMax), Math.max(LIGHT.sizeMin, LIGHT.size * 2 * Math.max(v.lensHx, v.lensHy) * spec.unit))
    const next = shine > 0 ? [l.x / spec.unit, l.y / spec.unit, span / spec.unit, shine * Math.min(1, Math.max(0, strength))] : [0, 0, 1, 0]
    const changed = next[0] !== u[0] || next[1] !== u[1] || next[2] !== u[2] || next[3] !== u[3]
    if (changed) for (let i = 0; i < 4; i++) u[i] = next[i]
    return { changed, moving }
  }

  /** Aims the cursor light. False when it lands where it already was: nothing to draw again. */
  function aimLight(v: View, spec: GlassViewSpec) {
    const mix = spec.cursorLight ? pointer.mix : 0
    if (!mix && !v.u.lightMix) return false
    const rect = v.canvas.getBoundingClientRect()
    const dx = pointer.x - (rect.left + v.lensX * spec.unit)
    const dy = pointer.y - (rect.top + v.lensY * spec.unit)
    const d = Math.hypot(dx, dy)
    // The light turns in half-degree steps (one step is less than a level of rim light on an
    // 8-bit screen): a cursor moving far from a control leaves it as it is.
    const aim = d > 0.5 ? Math.round(Math.atan2(dy, dx) * (360 / Math.PI)) : v.aim
    const same = mix === v.u.lightMix && (mix === 0 || aim === v.aim)
    if (aim !== v.aim) {
      v.aim = aim
      v.u.lightDir[0] = Math.cos((aim * Math.PI) / 360)
      v.u.lightDir[1] = Math.sin((aim * Math.PI) / 360)
    }
    v.u.lightMix = mix
    return !same
  }

  function present(v: View) {
    if (!alive || !v.track) return
    v.track.pending.push(v)
    batches.add(v.track)
  }

  function writeLens(v: View, block: Float32Array) {
    block[at.uFill] = v.fill
    const u = v.u
    block.set(u.size, at.uSize)
    block[at.uUnit] = u.unit
    block[at.uDevicePx] = u.devicePx
    block[at.uBlurShift] = u.blurShift
    block.set(u.center, at.uCenter)
    block.set(u.half, at.uHalf)
    block[at.uRadius] = u.radius
    block[at.uBevel] = u.bevel
    block[at.uRefract] = u.refract
    block[at.uMag] = u.mag
    block[at.uDisp] = u.disp
    block[at.uBlurC] = u.blurC
    block[at.uBlurE] = u.blurE
    block[at.uFrost] = u.frost
    block[at.uRim] = u.rim
    block[at.uCaustic] = u.caustic
    block[at.uInner] = u.inner
    block[at.uTopRefl] = u.topRefl
    block[at.uShOp] = u.shOp
    block[at.uShSoft] = u.shSoft
    block[at.uShOff] = u.shOff
    block.set(u.stretch, at.uStretch)
    block.set(u.shift, at.uShift)
    block.set(u.frostCenter, at.uFrostCenter)
    block.set(u.frostEdge, at.uFrostEdge)
    block.set(u.surface, at.uSurface)
    block[at.uLensOn] = u.lensOn
    block.set(u.lightDir, at.uLightDir)
    block[at.uLightMix] = u.lightMix
    block.set(u.light, at.uLight)
  }

  const atlas = makeLayer()
  const copy = atlas.getContext('2d')!

  // Pack compatible views into strips. Different textures require their own
  // draw, but can still share the GPU -> 2D snapshot, even for mixed controls.
  type Strip = { track: Track; from: number; count: number; x: number }
  const strips: Strip[] = []
  // Linked controls often have identical springs. Share one row only when
  // their entire lens state, including lighting, matches on this exact frame.
  function pack(track: Track, from: number, count: number) {
    let unique = 0
    for (let j = 0; j < count; j++) {
      const v = track.pending[from + j]
      const base = unique * stride
      writeLens(v, block.subarray(base, base + stride))
      let row = 0
      for (; row < unique; row++) {
        let i = 0
        while (i < stride && block[row * stride + i] === block[base + i]) i++
        if (i === stride) break
      }
      v.rowIndex = row
      if (row === unique) unique++
    }
    return unique
  }

  function bindTrack(track: Track) {
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, track.base)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, track.active ?? track.base)
    if (track.reveal) gl.uniform4f(reveal, ...track.reveal)
    else gl.uniform4f(reveal, 0, 0, 0, 0)
  }

  function resolve(width: number, height: number, total: number) {
    if (glW < width) glW = glCanvas.width = width
    if (glH < height) glH = glCanvas.height = height
    let usedHeight = 0
    for (const { track, from, count, x } of strips) {
      const { devW, devH } = track.pending[from]
      bindTrack(track)
      const unique = pack(track, from, count)
      usedHeight = Math.max(usedHeight, unique * devH)
      gl.viewport(x, glH - devH * unique, devW, devH * unique)
      gl.uniform1f(rows, unique)
      gl.bufferSubData(gl.UNIFORM_BUFFER, 0, block, 0, unique * stride)
      if (unique === 1) gl.drawArrays(gl.TRIANGLES, 0, 6)
      else gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, unique)
    }
    if (total > 1) {
      if (atlas.width < width) atlas.width = width
      if (atlas.height < height) atlas.height = height
      copy.clearRect(0, 0, width, usedHeight)
      copy.drawImage(glCanvas, 0, 0, width, usedHeight, 0, 0, width, usedHeight)
    }
    for (const { track, from, count, x } of strips) {
      for (let j = 0; j < count; j++) {
        const { ctx, devW, devH, rowIndex } = track.pending[from + j]
        ctx.clearRect(0, 0, devW, devH)
        ctx.drawImage(total > 1 ? atlas : glCanvas, x, rowIndex * devH, devW, devH, 0, 0, devW, devH)
      }
    }
    strips.length = 0
  }

  // Submit each compatible track once, using clip-space instance boxes.
  // The WebGL output is already the actual DOM surface: no per-control
  // snapshots or compositing through a second 2D canvas.
  function drawStage(layout: ControlLayout<View>, reset: boolean) {
    const { w, h, members } = layout
    if (glW !== w) glW = glCanvas.width = w
    if (glH !== h) glH = glCanvas.height = h
    gl.viewport(0, 0, w, h)
    // The shared surface is persistent. Clear only the dirty rectangle,
    // including transparent shadow margins. Repaint overlapping neighbours
    // inside the same scissor so translucent edges never accumulate.
    let x = reset ? 0 : w, y = reset ? 0 : h
    let right = reset ? w : 0, bottom = reset ? h : 0
    if (!reset) {
      for (const t of batches) for (const v of t.pending) {
        const box = members.get(v)
        if (!box) continue
        x = Math.min(x, box.left)
        y = Math.min(y, box.top)
        right = Math.max(right, box.left + box.width)
        bottom = Math.max(bottom, box.top + box.height)
      }
      if (right <= x || bottom <= y) return
      gl.enable(gl.SCISSOR_TEST)
      gl.scissor(x, h - bottom, right - x, bottom - y)
    }
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.uniform1f(rows, 0)
    for (const t of batches) t.pending.length = 0
    batches.clear()
    for (const [v, b] of members) {
      if (b.left < right && b.top < bottom && b.left + b.width > x && b.top + b.height > y) present(v)
    }
    for (const t of batches) {
      bindTrack(t)
      for (let from = 0; from < t.pending.length; from += BATCH_SIZE) {
        const count = Math.min(t.pending.length - from, BATCH_SIZE)
        for (let i = 0; i < count; i++) {
          const v = t.pending[from + i]
          const r = members.get(v)!
          boxes[i*4] = r.width / w
          boxes[i*4+1] = r.height / h
          boxes[i*4+2] = (2 * r.left + r.width) / w - 1
          boxes[i*4+3] = 1 - (2 * r.top + r.height) / h
          writeLens(v, block.subarray(i * stride, (i + 1) * stride))
        }
        gl.uniform4fv(placements, boxes, 0, count * 4)
        gl.bufferSubData(gl.UNIFORM_BUFFER, 0, block, 0, count * stride)
        if (count === 1) gl.drawArrays(gl.TRIANGLES, 0, 6)
        else gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count)
      }
    }
    gl.disable(gl.BLEND)
    if (!reset) gl.disable(gl.SCISSOR_TEST)
  }

  function flush() {
    if (!alive) return
    const changed = stage?.needsLayout && stage.update([...views].filter(v => v.visible && !suspended.has(v) && v.track))
    if (stage?.active) {
      if (changed || batches.size) {
        const start = performance.now()
        drawStage(stage.active, !!changed)
        const share = (performance.now() - start) / stage.active.members.size
        for (const v of stage.active.members.keys()) v.renderMs += share
        for (const t of batches) t.pending.length = 0
        batches.clear()
      }
      return
    }
    if (changed) for (const v of views) {
      if (v.visible && !suspended.has(v) && !v.track?.pending.includes(v)) present(v)
    }
    if (!batches.size) return
    const t0 = performance.now()
    let width = 0, height = 0, total = 0, viewsDrawn = 0
    // A tall instanced strip should not allocate a wide slider-sized
    // backing store. Fit once per frame so alternating sizes cannot thrash.
    let maxW = 0, maxH = 0, combined = 0
    for (const { pending } of batches) {
      const { devW, devH } = pending[0]
      combined += devW
      maxW = Math.max(maxW, devW)
      maxH = Math.max(maxH, devH * Math.min(BATCH_SIZE, pending.length, Math.max(1, Math.floor(4096 / devH))))
    }
    // Pack short groups of different controls into one snapshot too.
    const mixed = combined <= 4096 && combined * maxH <= 2048 * 1024
    const fittedWidth = mixed ? combined : maxW
    if (glW > fittedWidth * 1.5) glW = glCanvas.width = fittedWidth
    if (atlas.width > fittedWidth * 1.5) atlas.width = fittedWidth
    if (glH > maxH * 2) glH = glCanvas.height = maxH
    if (atlas.height > maxH * 2) atlas.height = maxH
    for (const track of batches) {
      const list = track.pending
      const { devW, devH } = list[0]
      const limit = Math.min(BATCH_SIZE, Math.max(1, Math.floor(4096 / devH)))
      viewsDrawn += list.length
      for (let from = 0; from < list.length; from += limit) {
        const count = Math.min(limit, list.length - from)
        if (total && (!mixed || width + devW > 4096 || (width + devW) * Math.max(height, devH * count) > 2048 * 1024)) {
          resolve(width, height, total)
          width = height = total = 0
        }
        strips.push({ track, from, count, x: width })
        width += devW
        height = Math.max(height, devH * count)
        total += count
      }
    }
    resolve(width, height, total)
    const perView = (performance.now() - t0) / viewsDrawn
    for (const track of batches) {
      for (const v of track.pending) v.renderMs += perView
      track.pending.length = 0
    }
    batches.clear()
  }

  function render(v: View, spec: GlassViewSpec, refresh: boolean) {
    const t0 = performance.now()
    resizeLayers(v, spec)
    const theme = themeOf(v.canvas)
    const tokens = glassTokens[theme]
    if (alive) background(v, spec, theme)
    const lens = spec.lens()
    const u = v.u
    u.size[0] = v.devW
    u.size[1] = v.devH
    u.unit = spec.unit * v.dpr
    u.devicePx = 1 / (spec.unit * v.dpr)
    u.blurShift = Math.log2(Math.max((spec.unit * v.dpr) / SHADER_DPR_REF, 1e-3))
    u.center[0] = lens.x
    u.center[1] = lens.y
    u.half[0] = Math.max(lens.hx, 0.5)
    u.half[1] = Math.max(lens.hy, 0.5)
    u.radius = Math.max(0, Math.min(lens.radius, Math.min(lens.hx, lens.hy) - 0.5))
    u.bevel = Math.max(lens.bevel, 1)
    u.refract = lens.refract
    u.mag = lens.mag
    u.disp = lens.disp
    u.blurC = lens.blurCenter
    u.blurE = lens.blurEdge
    u.frost = lens.frost
    u.rim = lens.rim
    u.caustic = lens.caustic
    u.inner = lens.inner
    u.topRefl = lens.topRefl
    u.shOp = lens.shadowOpacity
    u.shSoft = lens.shadowSoftness
    u.shOff = lens.shadowOffset
    u.stretch[0] = lens.stretchX
    u.stretch[1] = lens.stretchY
    u.shift[0] = lens.shiftX
    u.shift[1] = 0
    setVec3(u.frostCenter, lens.frostCenter ?? tokens.frostCenter)
    setVec3(u.frostEdge, lens.frostEdge ?? tokens.frostEdge)
    // What the glass sits on (a card, the page) comes from CSS so nested glass matches it.
    if (refresh || !v.surface) v.surface = getComputedStyle(v.canvas).getPropertyValue('--glass-surface').trim() || tokens.surface
    setVec3(u.surface, v.surface.startsWith('#') ? v.surface : tokens.surface)
    u.lensOn = lens.visible === false ? 0 : 1
    v.lensX = lens.x
    v.lensY = lens.y
    v.lensHx = lens.visible === false ? 0 : lens.hx * lens.stretchX
    v.lensHy = lens.visible === false ? 0 : lens.hy * lens.stretchY
    aimLight(v, spec)
    present(v)
    v.renders++
    v.renderMs += performance.now() - t0
  }

  const updates: { view: View; spec: GlassViewSpec; refresh: boolean }[] = []
  let last = 0
  function tick(now: number) {
    raf = 0
    const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60
    last = now
    const mixTarget = pointer.active ? 1 : 0
    const mixBefore = pointer.mix
    pointer.mix = reducedMotion.matches ? mixTarget : pointer.mix + (mixTarget - pointer.mix) * Math.min(1, dt * 6)
    if (Math.abs(pointer.mix - mixTarget) < 0.002) pointer.mix = mixTarget
    const relight = pointer.moved || pointer.mix !== mixBefore
    pointer.moved = false
    let running = pointer.mix !== mixTarget
    for (const v of views) {
      if (suspended.has(v) || !v.visible) continue
      const spec = v.spec()
      const moving = spec.step?.(dt, reducedMotion.matches) ?? false
      if (moving) running = true
      const lit = pointerLight(v, spec, dt, reducedMotion.matches)
      if (lit.moving) running = true
      if (moving || v.dirty || spec.alwaysRender) {
        const refresh = v.dirty
        v.dirty = false
        updates.push({ view: v, spec, refresh })
        // A naive view asks for another frame always.
        if (spec.alwaysRender) running = true
      } else if (relight && v.devW > 0) {
        // Only the light moved: re-shade with the existing layers, no redraw or upload.
        if ((spec.cursorLight && aimLight(v, spec)) || lit.changed) present(v)
      } else if (lit.changed && v.devW > 0) {
        present(v)
      }
    }
    // Advance every active control before doing any texture work.
    for (const item of updates) render(item.view, item.spec, item.refresh)
    updates.length = 0
    flush()
    if (running) wake()
    else last = 0
  }
  wake()

  return {
    async createView(canvas: HTMLCanvasElement, spec: () => GlassViewSpec): Promise<GlassViewHandle> {
      const view: View = {
        canvas,
        ctx: canvas.getContext('2d', { willReadFrequently: false })!,
        spec,
        fill: 0,
        rowIndex: 0,
        u: createUniforms(),
        devW: 0,
        devH: 0,
        dpr: 0,
        dirty: true,
        visible: true,
        surface: '',
        lensX: 0,
        lensY: 0,
        aim: 9999,
        lensHx: 0,
        lensHy: 0,
        light: { glow: { x: 0, v: 0 }, x: 0, y: 0, press: false, key: false },
        renders: 0,
        renderMs: 0,
      }
      attachTarget(canvas, coarse.matches)
      views.add(view)
      stage?.mark()
      const stopPanel = watchGlassPanel(canvas, (hidden) => {
        stage?.invalidate()
        if (hidden) suspended.add(view)
        else {
          suspended.delete(view)
          wake()
        }
      })
      io.observe(canvas)
      resizeLayers(view, spec())
      wake()
      return {
        invalidate: () => {
          view.dirty = true
          if (!stage?.active) stage?.mark()
          if (!suspended.has(view)) wake()
        },
        stats: () => ({ renders: view.renders, ms: view.renderMs }),
        dispose: () => {
          stopPanel?.()
          suspended.delete(view)
          detachTarget(canvas)
          views.delete(view)
          if (stage?.active?.members.has(view)) {
            stage.close()
            // The remaining anchors may switch back to local rendering.
            for (const other of views) other.dirty = true
          }
          stage?.invalidate()
          io.unobserve(canvas)
          release(view)
        },
      }
    },
  }
}

let runtime: ReturnType<typeof createRuntime> | null = null

/** Lazily creates the shared renderer (client only). */
export function getGlassRuntime() {
  runtime ??= createRuntime()
  return runtime
}
