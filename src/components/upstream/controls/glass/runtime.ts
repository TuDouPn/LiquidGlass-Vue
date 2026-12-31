// One shared WebGL2 context draws every glass control and copies the result into each control's
// own <canvas>, so a page full of controls never runs into the browser's GPU context limit.
//
// A view supplies a Canvas2D backdrop (track, fill or mark) and one lens in
// design units. All four controls leave the shader's foreground transparent.
//
// Plain WebGL2, no dependencies. It was written on three.js (WebGPURenderer on its WebGL
// backend, the shader as a TSL node graph), and this draws the same pixels: FRAGMENT is the GLSL
// three made of that graph, statement for statement, with its variables given names.
import { HANDED_ON, LIGHT, stepSpring, type Spring } from '../../engine'
import { linkWhenReady } from '../../glass-gpu'
import { offscreenQueue } from '../../offscreen'
import type { LensState } from './physics'
import type { Backdrop, BeginLayer } from './draw'
import { glassTokens, hexToRgb, type GlassThemeName, type GlassTokens } from './tokens'

export type GlassViewSpec = {
  /** Canvas size in CSS px. */
  width: number
  height: number
  /** Match the CSS width to a measured track without patching its Vue subtree. */
  fitWidth?: boolean
  /** CSS px per design unit. */
  unit: number
  /** Advance animation; return true while anything still moves. */
  step?: (dt: number, reducedMotion: boolean) => boolean
  /** Request the backdrop once, then return the lens even if the backdrop is unchanged. */
  draw: (begin: BeginLayer, tokens: GlassTokens, theme: GlassThemeName) => LensState
  /** Rim highlight leans toward the cursor. Off = fixed studio lighting. */
  cursorLight?: boolean
  /** Redraw every frame even while nothing moves (the naive loop the site's demo compares against). */
  alwaysRender?: boolean
}

/** Running totals for one view: GPU passes and main-thread time spent in them. */
export type GlassViewStats = { renders: number; ms: number }

export type GlassViewHandle = {
  invalidate: (event?: PointerEvent) => void
  flushDrag: (event: PointerEvent) => void
  dispose: () => void
  stats: () => GlassViewStats
}

/** How long a lost context may take to come back (ms) before the controls show their CSS look. */
const GONE_AFTER = 1000

const SHADER_DPR_REF = 2.27 // device px per design unit of the hero slider on a typical laptop

type View = {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  spec: () => GlassViewSpec
  onGone: (gone: boolean) => void
  painted: boolean
  bgCanvas?: HTMLCanvasElement
  bgTex: WebGLTexture | null
  mipLimit?: number
  /** Deepest level used by another slider since this view last drew. */
  sharedMipLimit?: number
  /** Last pixels in our private layer and texture. A borrowed frame only
   * advances backdrop, so an independent draw can patch from this fill. */
  privateBackdrop?: Backdrop
  backdrop?: Backdrop
  previousLens?: Rect
  u: ReturnType<typeof createUniforms>
  devW: number
  devH: number
  dpr: number
  dirty: boolean
  pressPainted?: boolean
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

// Half-open device pixels, measured from the top left of this view.
type Rect = { left: number; top: number; right: number; bottom: number; coversContent?: boolean }

type FrameTrack = { view: View; track: Backdrop; output: HTMLCanvasElement; uniforms: Float32Array }

function sameTrack(a: Backdrop, b: Backdrop) {
  return a.kind === b.kind && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height &&
    a.radius === b.radius && a.end === b.end && a.base === b.base && a.accent === b.accent
}

// Fixed lighting ignores direction. With cursor light even the direction
// must match before the final pixels can be copied from another view.
function sameLens(a: Float32Array, b: Float32Array, direction?: number) {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i] && (direction === undefined || (i !== direction && i !== direction + 1))) return false
  }
  return true
}

const solid = /^#[\da-f]{6}$/i

function bounds(v: View, left: number, top: number, right: number, bottom: number, pad = 3): Rect {
  // Include antialiasing and the linear sampler's footprint.
  return {
    left: Math.max(0, Math.floor(left) - pad), top: Math.max(0, Math.floor(top) - pad),
    right: Math.min(v.devW, Math.ceil(right) + pad), bottom: Math.min(v.devH, Math.ceil(bottom) + pad),
  }
}

// Only the lens mask and the two drop shadows can change outside the track.
// The far shadow in FRAGMENT reaches 1.5 times the softness at 1.6 times
// the offset. Keep the original viewport so UVs and derivatives stay intact.
function redrawArea(v: View, change: Rect | null | undefined, fixedShadow: boolean): Rect | undefined {
  if (!v.backdrop) return
  const u = v.u
  const slider = v.backdrop.kind === 'slider'
  if (u.shSoft < 0 || u.shOff < 0 || !Number.isFinite(u.shSoft + u.shOff + u.half[1])) {
    v.previousLens = undefined
    return
  }
  const x = u.center[0] * u.unit
  const y = u.center[1] * u.unit
  const sx = u.stretch[0] * u.unit, sy = u.stretch[1] * u.unit
  const hx = u.half[0] * sx, hy = u.half[1] * sy
  const prev = v.previousLens
  // A moving light only changes the lens. An unpressed checkbox can
  // also change its fill and check mark without changing its shadow.
  // Keep previousLens for the next frame that moves the glass.
  if (fixedShadow && prev && change !== undefined) {
    const area = bounds(v, x - hx, y - hy, x + hx, y + hy)
    if (change) {
      area.left = Math.min(area.left, change.left)
      area.top = Math.min(area.top, change.top)
      area.right = Math.max(area.right, change.right)
      area.bottom = Math.max(area.bottom, change.bottom)
    }
    return area
  }
  const shadow = u.shOp > 0 ? u.shSoft * 1.5 : 0
  const down = u.shOp > 0 ? u.shOff * 1.6 : 0
  const above = u.shOp > 0 ? Math.max(0, u.shSoft - u.shOff, shadow - down) : 0
  // The lens mask needs its three-pixel AA guard. The analytic
  // shadows already end at their smoothstep cutoffs, so union those
  // extents with the guard rather than padding the shadows again.
  const guard = 3
  const w = hx + Math.max(guard, shadow * sx)
  const next = v.previousLens = bounds(v, x - w, y - hy - Math.max(guard, above * sy),
    x + w, y + hy + Math.max(guard, (shadow + down) * sy), 0)
  if (!prev || change === undefined) return
  const left = Math.min(prev.left, next.left, change?.left ?? v.devW)
  const top = Math.min(prev.top, next.top, change?.top ?? v.devH)
  const right = Math.max(prev.right, next.right, change?.right ?? 0)
  const bottom = Math.max(prev.bottom, next.bottom, change?.bottom ?? 0)
  if ((right - left) * (bottom - top) >= v.devW * v.devH * 0.9) return
  const track = v.backdrop
  const coversContent = !slider && left <= track.x * v.dpr - 3 && top <= track.y * v.dpr - 3 &&
    right >= (track.x + track.width) * v.dpr + 3 && bottom >= (track.y + track.height) * v.dpr + 3
  return { left, top, right, bottom, coversContent }
}

// undefined requests a full repaint, null reuses the existing texture.
function backdropChange(v: View, old: Backdrop | undefined, next?: Backdrop): Rect | null | undefined {
  if (!next || !old || !sameTrack(old, next)) return
  if (old.fill === next.fill) return null
  let left = next.x
  let right = left + next.width
  if (next.kind === 'slider') {
    // The moving end is round. Include the entire cap on both sides of a reversal.
    left = Math.max(left, Math.min(old.fill, next.fill) - next.height)
    right = Math.max(old.fill, next.fill)
  }
  return bounds(v, left * v.dpr, next.y * v.dpr, right * v.dpr, (next.y + next.height) * v.dpr)
}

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

const VERTEX = `#version 300 es
in vec2 aPos;
in vec2 aUv;
out vec2 vUv;
void main() {
  vUv = aUv;
  gl_Position = vec4(aPos, 0.0, 1.0);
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

layout( std140 ) uniform Lens {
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
  float uFgHide;
  float uShSoft;
  float uShOff;
  float uShOp;
};
uniform sampler2D uBack;
uniform sampler2D uFront;

uniform highp usampler2D uGrid;
uniform ivec2 uOrigin;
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
vec2 stFg;
vec2 stFront;
vec4 fgTexel;
vec4 fg;
vec2 qNear;
vec2 qFar;
float keep;
vec4 col;

void main() {
  vec2 uv = uOrigin == ivec2(0) ? vUv : uintBitsToFloat(texelFetch(uGrid, ivec2(gl_FragCoord.xy) - uOrigin, 0).xy);
  px = ( vec2( uv.x, ( 1.0 - uv.y ) ) * uSize );
  p = ( px / vec2( uUnit ) );
  st = uv;
  stBack = st;
  baseTexel = texture( uBack, stBack );
  base = baseTexel;

  // The lens: this pixel from its centre, and how far outside its edge (negative inside)
  local = ( ( p - uCenter ) / uStretch );
  q = ( ( abs( local ) - uHalf ) + vec2( uRadius ) );
  dist = ( ( length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) ) - uRadius );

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
  texelR = textureLod( uBack, stR, lod );
  uvGreen = uvG;
  stG = uvGreen;
  texelG = textureLod( uBack, stG, lod );
  atB = ( ( ( origin + magnified ) + ( refr * vec2( ( 1.0 - disp ) ) ) ) * vec2( uUnit ) );
  uvB = clamp( vec2( ( atB.x / uSize.x ), ( 1.0 - ( atB.y / uSize.y ) ) ), vec2( 0.0005, 0.0005 ), vec2( 0.9995, 0.9995 ) );
  stB = uvB;
  texelB = textureLod( uBack, stB, lod );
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

  // The edge of the lens, one pixel soft
  aa = max( fwidth( dist ), 0.0001 );
  mask = ( smoothstep( aa, ( - aa ), dist ) * uLensOn );

  // Foreground layer on top (optionally hidden inside the clear lens)
  stFg = uv;
  stFront = stFg;
  fgTexel = texture( uFront, stFront );
  fg = ( fgTexel * vec4( ( 1.0 - ( ( mask * ( 1.0 - uFrost ) ) * uFgHide ) ) ) );

  // Glass drop shadow (tight + ambient), kept close to the glass and faded at the canvas border
  qNear = ( ( abs( ( local - vec2( 0.0, uShOff ) ) ) - uHalf ) + vec2( uRadius ) );
  qFar = ( ( abs( ( local - vec2( 0.0, ( uShOff * 1.6 ) ) ) ) - uHalf ) + vec2( uRadius ) );
  keep = pow( clamp( ( 1.0 - ( ( clamp( ( ( ( ( ( 1.0 - smoothstep( -6.0, uShSoft, ( ( length( max( qNear, 0.0 ) ) + min( max( qNear.x, qNear.y ), 0.0 ) ) - uRadius ) ) ) * uShOp ) + ( ( 1.0 - smoothstep( -10.0, ( uShSoft * 1.5 ), ( ( length( max( qFar, 0.0 ) ) + min( max( qFar.x, qFar.y ), 0.0 ) ) - uRadius ) ) ) * uShOp ) ) * ( ( smoothstep( -0.1, 0.9, ( local.y / uHalf.y ) ) * 0.92 ) + 0.08 ) ) * smoothstep( -4.0, 14.0, dist ) ), 0.0, 0.85 ) * smoothstep( 0.0, 14.0, min( min( px.x, px.y ), min( ( uSize.x - px.x ), ( uSize.y - px.y ) ) ) ) ) * uLensOn ) ), 0.0, 1.0 ), 0.45454545454545453 );

  // Outside the lens the backdrop under its shadow, inside it the glass, and the foreground over both
  col = ( fg + ( mix( vec4( ( base.xyz * vec3( keep ) ), ( base.w + ( ( 1.0 - base.w ) * ( 1.0 - keep ) ) ) ), vec4( clamp( glass, vec3( 0.0 ), vec3( 1.0 ) ), 1.0 ), mask ) * vec4( ( 1.0 - fg.w ) ) ) );
  outColor = max( vec4( col.xyz, col.w ), 0.0 );
}
`

/** The members of the shader's Lens block, as createUniforms() names them. */
const UNIFORMS = ['uSize', 'uUnit', 'uCenter', 'uStretch', 'uHalf', 'uRadius', 'uBevel', 'uRefract', 'uShift', 'uMag', 'uDisp', 'uBlurC', 'uBlurE', 'uBlurShift', 'uSurface', 'uTopRefl', 'uFrostCenter', 'uFrostEdge', 'uFrost', 'uInner', 'uLightDir', 'uLightMix', 'uDevicePx', 'uRim', 'uCaustic', 'uLight', 'uLensOn', 'uFgHide', 'uShSoft', 'uShOff', 'uShOp'] as const

function makeLayer(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

function themeOf(el: HTMLElement): GlassThemeName {
  // The nearest data-theme wins; otherwise a Tailwind/shadcn-style class="dark" on <html>.
  const scoped = el.closest('[data-theme]')?.getAttribute('data-theme')
  if (scoped) return scoped === 'dark' ? 'dark' : 'light'
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

// Each uniform owns its color vector. Avoid parsing three unchanged CSS
// colors on every spring step without retaining an unbounded color palette.
function setVec3(u: Vec3 & { hex?: string }, hex: string) {
  if (u.hex === hex) return
  u.hex = hex
  const [r, g, b] = hexToRgb(hex)
  u[0] = r
  u[1] = g
  u[2] = b
}

function makeSurface() {
  const options: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false }
  if (typeof OffscreenCanvas !== 'undefined' && typeof OffscreenCanvas.prototype.transferToImageBitmap === 'function' &&
      typeof ImageBitmap !== 'undefined' && typeof ImageBitmap.prototype.close === 'function') {
    try {
      const canvas = new OffscreenCanvas(1, 1)
      const gl = canvas.getContext('webgl2', options)
      if (gl) return { canvas, gl }
    } catch {
      // An engine may support offscreen 2D but not offscreen WebGL.
    }
  }
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', options)
  if (!gl) throw new Error('WebGL2 is not available')
  return { canvas, gl }
}

async function createRuntime() {
  const { canvas: glCanvas, gl } = makeSurface()
  let transfer = 'transferToImageBitmap' in glCanvas
  // A transfer swaps the entire backing store, even for a tiny dirty
  // rectangle. Budget for a pressed and a neutral output, up to 2 MiB
  // of RGBA8 pixels per frame. Additional draws copy their patch directly.
  const pixelBudget = 512 * 1024
  let remaining = pixelBudget
  const maxTransfers = 2
  let draws = 0
  let busy = false
  // The grid stores the exact UV interpolants of the original two triangles.
  // Calculating them from gl_FragCoord instead changes rounding at the rim.
  let gridProgram: WebGLProgram | null = null
  let gridReady: ReturnType<typeof linkWhenReady> | undefined
  let gridDisabled = false
  let gridUsed = false
  let shifted = false
  let activeProgram: WebGLProgram
  let grid: { texture: WebGLTexture; w: number; h: number } | undefined
  let origin: WebGLUniformLocation | null
  let glW = 0
  let glH = 0
  /** Where each member of the Lens block starts, in floats, and the block as it is sent. */
  let at: Record<(typeof UNIFORMS)[number], number>
  let block = new Float32Array(0)
  // A bounded set of completed draws, available for this frame only.
  // Each owner paints immediately, so even the first frame can be shared.
  const tracks: FrameTrack[] = []
  const revealed: View[] = []
  const highlights: View[] = []
  const buffers: Float32Array[] = []
  /** False between a lost context and its return: nothing is drawn. */
  let alive = false

  function compile(type: number, src: string) {
    const sh = gl.createShader(type)
    if (sh) {
      gl.shaderSource(sh, src)
      gl.compileShader(sh)
    }
    return sh
  }

  function setUp() {
    const vs = compile(gl.VERTEX_SHADER, VERTEX)
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT)
    const program = gl.createProgram()
    if (!vs || !fs || !program) {
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      gl.deleteProgram(program)
      return () => null
    }
    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.bindAttribLocation(program, 0, 'aPos')
    gl.bindAttribLocation(program, 1, 'aUv')
    const complete = linkWhenReady(gl, program)
    // Issue the pending link before waiting for the next animation frame.
    gl.flush()
    gl.deleteShader(vs)
    gl.deleteShader(fs)
    return () => {
      if (!complete()) return false
      return finish(program)
    }
  }
  function finish(program: WebGLProgram) {
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) console.warn('[liquid-glass] control shader failed to link', gl.getProgramInfoLog(program))
      gl.deleteProgram(program)
      return null
    }
    gl.useProgram(program)
    activeProgram = program
    gl.uniform1i(gl.getUniformLocation(program, 'uGrid'), 2)
    origin = gl.getUniformLocation(program, 'uOrigin')
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, QUAD, gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8)
    const lens = gl.getUniformBlockIndex(program, 'Lens')
    gl.uniformBlockBinding(program, lens, 0)
    const offsets: number[] = gl.getActiveUniforms(program, gl.getUniformIndices(program, [...UNIFORMS])!, gl.UNIFORM_OFFSET)
    at = Object.fromEntries(UNIFORMS.map((name, i) => [name, offsets[i] / 4])) as typeof at
    block = new Float32Array(gl.getActiveUniformBlockParameter(program, lens, gl.UNIFORM_BLOCK_DATA_SIZE) / 4)
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, gl.createBuffer())
    gl.bufferData(gl.UNIFORM_BUFFER, block.byteLength, gl.DYNAMIC_DRAW)
    gl.uniform1i(gl.getUniformLocation(program, 'uBack'), 0)
    gl.uniform1i(gl.getUniformLocation(program, 'uFront'), 1)
    // Nothing is painted over the lens. Bind one transparent texel per context
    // (also on restoration) instead of uploading an empty canvas per control.
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.activeTexture(gl.TEXTURE0)
    // The glass is opaque where it draws and the canvas is see-through elsewhere: nothing blends.
    gl.disable(gl.BLEND)
    gl.disable(gl.DEPTH_TEST)
    // The layers are 2D canvases: top row at v = 1, colour already multiplied by alpha, untouched.
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
    return true
  }
  let linking: ReturnType<typeof setUp> | null = setUp()

  /** A null change keeps level zero, a rect patches it, undefined replaces it. */
  function updateBackdrop(tex: WebGLTexture | null, layer: HTMLCanvasElement, change: Rect | null | undefined, limit: number, previousLimit: number) {
    if (!tex) {
      change = undefined
      tex = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    } else gl.bindTexture(gl.TEXTURE_2D, tex)
    if (limit !== previousLimit) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, limit)
    if (change) {
      const { left, top, right, bottom } = change
      gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, left)
      // With UNPACK_FLIP_Y_WEBGL both offsets count from the bottom.
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, layer.height - bottom)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, left, layer.height - bottom, right - left, bottom - top, gl.RGBA, gl.UNSIGNED_BYTE, layer)
      gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0)
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0)
    } else if (change === undefined) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, layer)
    }
    if (limit > 0) gl.generateMipmap(gl.TEXTURE_2D)
    return tex
  }

  const views = new Set<View>()
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

  // The loop runs only while a control moves, a view is dirty or the cursor light changes;
  // at rest it stops completely, and whatever can change a control wakes it.
  let raf = 0
  const wake = () => {
    if (!raf) raf = requestAnimationFrame(tick)
  }

  // A lost context takes the program and every texture with it. When it comes back they are
  // made again and every view is drawn again; until then the canvases keep their last picture,
  // and a control that waits longer than GONE_AFTER shows its CSS look, which can still change.
  let goneTimer = 0
  const showFallback = () => {
    for (const v of views) {
      v.painted = false
      v.onGone(true)
    }
  }
  glCanvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    dragOrigin = undefined
    linking = null
    grid = undefined
    gridUsed = shifted = gridDisabled = false
    gridReady = undefined
    gridProgram = null
    retire.clear()
    queued.length = batchX = batchY = rowHeight = 0
    alive = false
    clearTimeout(goneTimer)
    goneTimer = window.setTimeout(showFallback, GONE_AFTER)
  })
  glCanvas.addEventListener('webglcontextrestored', () => {
    for (const v of views) {
      v.bgTex = null
      v.pressPainted = false
      v.backdrop = v.privateBackdrop = v.previousLens = undefined
      v.dirty = true
    }
    glW = glCanvas.width
    glH = glCanvas.height
    clearTimeout(goneTimer)
    linking = setUp()
    wake()
  })

  // Keep the last presented frame, pointer state and springs. Only this view's
  // private backdrop needs rebuilding. The drawing buffer and foreground are shared.
  function releaseBackdrop(v: View) {
    if (alive && v.bgTex) gl.deleteTexture(v.bgTex)
    v.bgTex = null
    if (v.bgCanvas) v.bgCanvas.width = 0
    v.bgCanvas = undefined
    v.backdrop = v.privateBackdrop = v.previousLens = undefined
  }

  const offscreen = offscreenQueue<View>(releaseBackdrop)

  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      for (const v of views) {
        if (v.canvas === entry.target && v.visible !== entry.isIntersecting) {
          v.visible = entry.isIntersecting
          if (v.visible) {
            offscreen.cancel(v)
            v.dirty = true
          } else if (v.bgCanvas) offscreen.defer(v)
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
  // A change in physical pixels need not resize the CSS layout. Wake idle
  // controls too, without polling the DPR on every animation frame.
  let resolution = window.devicePixelRatio
  const resolutionChanged = () => {
    dragOrigin = undefined
    if (resolution === window.devicePixelRatio) return
    resolution = window.devicePixelRatio
    themeChanged()
  }
  window.addEventListener('resize', resolutionChanged)
  function watchDpr() {
    matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener('change', () => {
      watchDpr()
      resolutionChanged()
    }, { once: true })
  }
  watchDpr()

  function resizeLayers(v: View, spec: GlassViewSpec) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    if (spec.fitWidth && v.canvas.style.width !== spec.width + 'px') v.canvas.style.width = spec.width + 'px'
    const devW = Math.max(2, Math.round(spec.width * dpr))
    const devH = Math.max(2, Math.round(spec.height * dpr))
    if (devW === v.devW && devH === v.devH && dpr === v.dpr) return
    if (dragOrigin?.canvas === v.canvas) dragOrigin = undefined
    v.devW = devW
    v.backdrop = v.privateBackdrop = v.previousLens = undefined
    v.devH = devH
    v.dpr = dpr
    v.canvas.width = devW
    v.canvas.height = devH
    if (v.bgCanvas) {
      v.bgCanvas.width = devW
      v.bgCanvas.height = devH
    }
  }

  // Cursor light, shared by every view. `mix` fades in on the first move and out when the
  // pointer leaves the window, so touch-only or idle pages keep the original fixed lighting.
  const pointer = { x: 0, y: 0, active: false, moved: false, mix: 0 }
  // A captured drag already measures the track before updating the model.
  // Sample the light in the same coordinate space, before thumb and label
  // updates invalidate layout. Never reuse the sample on a later tick.
  let dragOrigin: { view: View; canvas: HTMLCanvasElement; rect: DOMRect } | undefined
  const lightRect = (v: View) => dragOrigin?.canvas === v.canvas ? dragOrigin.rect : v.canvas.getBoundingClientRect()
  window.addEventListener(
    'pointermove',
    (e) => {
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
      dragOrigin = undefined
      pointer.moved = true
      wake()
    },
    { passive: true, capture: true },
  )
  document.documentElement.addEventListener('pointerleave', () => {
    dragOrigin = undefined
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
      // Keep a raw sample's measurement for its matching move until tick.
      if (dragOrigin && dragOrigin.canvas.parentElement !== e.target) dragOrigin = undefined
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
    dragOrigin = undefined
    if (e.pointerId !== beam.id) return
    beam.id = -1
    beam.over = null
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
    // Reject other controls before reading layout. During a captured drag
    // the pointer can only light a lens whose host contains the target.
    const host = LIGHT.on && v.lensHx > 0 && beam.id !== -1 && !l.press ? v.canvas.parentElement : null
    if (host && beam.over instanceof Node && host.contains(beam.over)) {
      const rect = lightRect(v)
      const cx = rect.left + v.lensX * spec.unit
      const cy = rect.top + v.lensY * spec.unit
      const over =
        Math.abs(beam.x - cx) <= v.lensHx * spec.unit &&
        Math.abs(beam.y - cy) <= v.lensHy * spec.unit &&
        !host.matches(':disabled, [data-disabled], [aria-disabled="true"]')
      if (over) {
        l.press = true
        l.x = beam.x - cx
        l.y = beam.y - cy
      }
    }
    const held = l.press || l.key
    const target = LIGHT.on && held ? LIGHT.press : 0
    if (!held && l.glow.x === 0 && l.glow.v === 0 && u[0] === 0 && u[1] === 0 && u[2] === 1 && u[3] === 0) {
      return { changed: false, moving: false }
    }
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
    // Fixed lighting is independent of the cursor direction. In particular,
    // toggling a group by keyboard or tap should not measure every canvas.
    if (mix === 0 && v.u.lightMix === 0) return false
    const rect = lightRect(v)
    const dx = pointer.x - (rect.left + v.lensX * spec.unit)
    const dy = pointer.y - (rect.top + v.lensY * spec.unit)
    const d = Math.hypot(dx, dy)
    // The light turns in half-degree steps (one step is less than a level of rim light on an
    // 8-bit screen): a cursor moving far from a control leaves it as it is.
    const aim = d > 0.5 ? Math.round(Math.atan2(dy, dx) * (360 / Math.PI)) : v.aim
    const same = mix === v.u.lightMix && aim === v.aim
    if (aim !== v.aim) {
      v.aim = aim
      v.u.lightDir[0] = Math.cos((aim * Math.PI) / 360)
      v.u.lightDir[1] = Math.sin((aim * Math.PI) / 360)
    }
    v.u.lightMix = mix
    return !same
  }

  // undefined: not eligible. null: the first view of this track.
  function matches(v: View, first: View, track: Backdrop, other: Backdrop) {
    return first.dpr === v.dpr && first.devW === v.devW && first.devH === v.devH &&
      other.fill === track.fill && sameTrack(other, track)
  }

  function findTrack(v: View, track: Backdrop | undefined, theme?: GlassThemeName): FrameTrack | View | null | undefined {
    if (views.size < 2 || !track || !solid.test(track.accent) ||
        (track.kind === 'checkbox' ? track.base !== glassTokens[theme ?? themeOf(v.canvas)].well : !solid.test(track.base))) return
    for (const entry of tracks) {
      if (matches(v, entry.view, track, entry.track)) return entry
    }
    // A press can light one control while the original owner is idle.
    // Only borrow the exact texture for this draw, never its old output.
    if (v.backdrop !== v.privateBackdrop && v.backdrop && v.backdrop.fill === track.fill && sameTrack(v.backdrop, track)) {
      let checked = 0
      for (const first of views) {
        if (++checked > 8) break
        if (first !== v && first.visible && first.bgTex && first.privateBackdrop &&
            matches(v, first, track, first.privateBackdrop)) return first
      }
    }
    return null
  }

  function present(v: View, change: Rect | null | undefined, upload: Rect | null | undefined,
    entry?: FrameTrack | View | null, fixedShadow = false) {
    if (!alive) return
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
    block[at.uFgHide] = 0
    const area = redrawArea(v, change, fixedShadow)
    const track = v.backdrop
    let limit = 1000
    // The check mark and its fill share a level-zero background at common
    // sizes. Larger boxes and higher DPRs still need the sampled mip levels.
    if (track?.kind === 'slider' || track?.kind === 'checkbox') {
      const lod = Math.max(u.blurC, u.blurE) + u.blurShift
      if (Number.isFinite(lod)) limit = Math.min(1000, Math.max(0, Math.ceil(lod + 0.001)))
    }
    const sharedLimit = v.sharedMipLimit
    v.sharedMipLimit = undefined
    if (entry) {
      const first = 'view' in entry ? entry.view : entry
      if (!first.bgTex || !first.bgCanvas) return
      if (limit !== 1000) first.sharedMipLimit = Math.max(first.sharedMipLimit ?? 0, limit)
      if ((first.mipLimit ?? 1000) < limit) {
        // A resting slider can need a deeper blur than the pressed owner.
        updateBackdrop(first.bgTex, first.bgCanvas, null, limit, first.mipLimit ?? 1000)
        first.mipLimit = limit
      }
      if ('view' in entry && sameLens(entry.uniforms, block, u.lightMix === 0 ? at.uLightDir : undefined)) {
        // The source canvas is complete, even after a partial update.
        if (queued.length && queued.some(q => q.view.canvas === entry.output)) flushBatch()
        copy(v, entry.output, area)
      } else {
        draw(v, first.bgTex, area, track?.kind === 'slider')
        // If the first control is pressed, the other controls can still
        // share their unlit output. The texture owner does not change.
        if ('view' in entry && u.lightMix === 0 && u.light[3] === 0) {
          entry.output = v.canvas
          entry.uniforms.set(block)
        }
      }
      return
    }
    if (!v.bgCanvas) return
    const previousLimit = v.bgTex ? v.mipLimit ?? 1000 : 1000
    // During a linked drag the pressed owner needs less blur than its
    // peers. Build their levels in the same pass on the next update.
    // An unexpected higher request is still handled above immediately.
    if (v.bgTex && sharedLimit !== undefined && entry === null) limit = Math.max(limit, sharedLimit)
    if (v.bgTex && upload === null) limit = Math.max(previousLimit, limit)
    if (!v.bgTex || upload !== null || limit !== previousLimit) {
      v.bgTex = updateBackdrop(v.bgTex, v.bgCanvas, upload, limit, previousLimit)
      v.mipLimit = limit
    }
    if (!v.bgTex) return
    draw(v, v.bgTex, area)
    if (entry === null && track && tracks.length < 8) {
      const i = tracks.length
      if (buffers[i]?.length !== block.length) buffers[i] = new Float32Array(block.length)
      buffers[i].set(block)
      tracks.push({ view: v, track, output: v.canvas, uniforms: buffers[i] })
    }
  }

  function copy(v: View, source: CanvasImageSource, area?: Rect, sourceX?: number, sourceY?: number) {
    const x = area?.left ?? 0
    const y = area?.top ?? 0
    const width = (area?.right ?? v.devW) - x
    const height = (area?.bottom ?? v.devH) - y
    // Discard the old image only when the patch covers all its content.
    if (area?.coversContent) v.ctx.clearRect(0, 0, v.devW, v.devH)
    else v.ctx.clearRect(x, y, width, height)
    v.ctx.drawImage(source, sourceX ?? x, sourceY ?? y, width, height, x, y, width, height)
  }

  // Relocate only the changed rectangle. Align viewport offsets to even
  // pixels to preserve the fragment pairs used for lens edge derivatives.
  const queued: { view: View; area: Rect; x: number; y: number }[] = []
  let batchX = 0, batchY = 0, rowHeight = 0

  // Only linked sliders pay for the grid, and only when the batch is
  // busy. Leave the normal path live while this tiny pass links.
  function prepareGrid() {
    const vs = compile(gl.VERTEX_SHADER, VERTEX)
    const fs = compile(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;
in vec2 vUv;
layout(location = 0) out highp uvec2 coords;
void main() { coords = floatBitsToUint(vUv); }
`)
    const program = gl.createProgram()
    if (vs && fs && program) {
      gl.attachShader(program, vs)
      gl.attachShader(program, fs)
      gl.bindAttribLocation(program, 0, 'aPos')
      gl.bindAttribLocation(program, 1, 'aUv')
      gridReady = linkWhenReady(gl, program)
      gridProgram = program
    } else {
      gl.deleteProgram(program)
      gridDisabled = true
    }
    gl.deleteShader(vs)
    gl.deleteShader(fs)
  }

  function releaseGrid() {
    if (grid) gl.deleteTexture(grid.texture)
    grid = undefined
  }
  const retire = offscreenQueue<null>(releaseGrid)
  function coordinates(v: View) {
    // RG32UI uses twice as much space per pixel as RGBA8. Keep the same
    // 2 MiB ceiling and never allocate a second grid for a different size.
    const { devW: w, devH: h } = v
    if (gridDisabled || w * h > pixelBudget / 2) return false
    if (grid) return grid.w === w && grid.h === h
    if (!gridProgram) {
      prepareGrid()
      return false
    }
    if (gridReady && !gridReady()) return false
    if (gridReady) {
      gridReady = undefined
      if (!gl.getProgramParameter(gridProgram, gl.LINK_STATUS)) {
        gl.deleteProgram(gridProgram)
        gridProgram = null
        gridDisabled = true
        return false
      }
    }
    const texture = gl.createTexture()
    const frame = gl.createFramebuffer()
    if (frame && texture) {
      gl.activeTexture(gl.TEXTURE2)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG32UI, w, h)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) {
        gl.viewport(0, 0, w, h)
        gl.useProgram(gridProgram)
        gl.drawArrays(gl.TRIANGLES, 0, 6)
        gl.useProgram(activeProgram)
        grid = { texture, w, h }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    }
    gl.deleteFramebuffer(frame)
    if (!grid) {
      gl.deleteTexture(texture)
      gridDisabled = true
      return false
    }
    return true
  }

  function flushBatch() {
    for (const q of queued) copy(q.view, glCanvas, q.area, q.x, glH - q.y - (q.area.bottom - q.area.top))
    queued.length = batchX = batchY = rowHeight = 0
  }

  function draw(v: View, texture: WebGLTexture, area?: Rect, linked = false) {
    const batch = linked && area && busy && views.size >= 3 && dragOrigin?.canvas !== v.canvas &&
      v.devW <= glW && v.devH <= glH && coordinates(v)
    if (!batch && queued.length) flushBatch()
    // The shared buffer only grows. Keep the GL origin fixed when another
    // control grows it by an odd number of rows: moving the viewport by one
    // row changes the fragment pairs used for fwidth at the glass edge.
    if (glW < v.devW || glH < v.devH) {
      if (glW < v.devW) glW = glCanvas.width = v.devW
      if (glH < v.devH) glH = glCanvas.height = v.devH
    }
    let dx = 0, dy = 0
    if (batch && area) {
      const left = area.left, bottom = v.devH - area.bottom
      const w = area.right - left, h = area.bottom - area.top
      const align = (n: number, origin: number) => n + ((origin - n) & 1)
      if (align(batchX, left) + w > glW) {
        batchY += rowHeight
        batchX = rowHeight = 0
      }
      if (align(batchY, bottom) + h > glH) flushBatch()
      const x = align(batchX, left), y = align(batchY, bottom)
      dx = x - left
      dy = y - bottom
      gridUsed = true
      queued.push({ view: v, area, x, y })
      batchX = x + w
      rowHeight = Math.max(rowHeight, y - batchY + h)
    }
    if (batch || shifted) {
      gl.uniform2i(origin, dx, dy)
      shifted = dx !== 0 || dy !== 0
    }
    gl.viewport(dx, dy, v.devW, v.devH)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    // Several draws now share a single render pass. Give each packed
    // draw its own uniform storage or later lights can leak into its rim.
    if (batch) gl.bufferData(gl.UNIFORM_BUFFER, block, gl.STREAM_DRAW)
    else gl.bufferSubData(gl.UNIFORM_BUFFER, 0, block)
    if (area) {
      gl.enable(gl.SCISSOR_TEST)
      gl.scissor(dx + area.left, dy + v.devH - area.bottom, area.right - area.left, area.bottom - area.top)
    }
    gl.drawArrays(gl.TRIANGLES, 0, 6)
    if (area) gl.disable(gl.SCISSOR_TEST)
    // A view needs its own immutable frame before the shared surface is
    // overwritten. The scissor covers every pixel read from the new buffer.
    let image: ImageBitmap | undefined
    draws++
    if (batch) return
    if (transfer && !busy && draws <= maxTransfers && glW * glH <= remaining && 'transferToImageBitmap' in glCanvas) {
      try {
        image = glCanvas.transferToImageBitmap()
        remaining -= glW * glH
      } catch {
        transfer = false
      }
    }
    try {
      copy(v, image ?? glCanvas, area, undefined, glH - v.devH + (area?.top ?? 0))
    } finally {
      image?.close()
    }
  }

  function render(v: View, spec: GlassViewSpec, refresh: boolean) {
    const t0 = performance.now()
    resizeLayers(v, spec)
    const theme = themeOf(v.canvas)
    const tokens = glassTokens[theme]

    let change: Rect | null | undefined
    let upload: Rect | null | undefined
    let entry: FrameTrack | View | null | undefined
    const lens = spec.draw(next => {
      entry = findTrack(v, next, theme)
      change = backdropChange(v, v.backdrop, next)
      const previous = v.backdrop
      v.backdrop = next
      if (entry) return null
      upload = previous === v.privateBackdrop ? change : backdropChange(v, v.privateBackdrop, next)
      v.privateBackdrop = next
      if (upload === null) return null
      const layer = v.bgCanvas ??= makeLayer(v.devW, v.devH)
      const bg = layer.getContext('2d')!
      bg.setTransform(1, 0, 0, 1, 0, 0)
      bg.clearRect(0, 0, v.devW, v.devH)
      bg.setTransform(v.dpr, 0, 0, v.dpr, 0, 0)
      return bg
    }, tokens, theme)
    const u = v.u
    const radius = Math.max(0, Math.min(lens.radius, Math.min(lens.hx, lens.hy) - 0.5))
    const fixedShadow = v.backdrop?.kind === 'checkbox' && u.unit === spec.unit * v.dpr &&
      u.center[0] === lens.x && u.center[1] === lens.y && u.radius === radius &&
      u.half[0] === lens.hx && u.half[1] === lens.hy &&
      u.stretch[0] === lens.stretchX && u.stretch[1] === lens.stretchY &&
      u.shOp === lens.shadowOpacity && u.shSoft === lens.shadowSoftness &&
      u.shOff === lens.shadowOffset && u.lensOn === (lens.visible === false ? 0 : 1)
    u.size[0] = v.devW
    u.size[1] = v.devH
    u.unit = spec.unit * v.dpr
    u.devicePx = 1 / (spec.unit * v.dpr)
    u.blurShift = Math.log2(Math.max((spec.unit * v.dpr) / SHADER_DPR_REF, 1e-3))
    u.center[0] = lens.x
    u.center[1] = lens.y
    u.half[0] = Math.max(lens.hx, 0.5)
    u.half[1] = Math.max(lens.hy, 0.5)
    u.radius = radius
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
    present(v, change, upload, entry, fixedShadow)
    if (!v.painted) {
      v.painted = true
      revealed.push(v)
    }
    v.renders++
    v.renderMs += performance.now() - t0
  }

  function relightView(v: View, spec: GlassViewSpec) {
    // The thumb can settle before the pointer light. Register a
    // stationary owner's texture too, or every follower will allocate
    // its own copy as it enters the light-only path.
    const entry = findTrack(v, v.backdrop)
    if (!entry && v.backdrop !== v.privateBackdrop) render(v, spec, false)
    else present(v, null, null, entry, true)
  }

  let last = 0
  function isolated(view: View) {
    for (const other of views) if (other !== view && other.visible) return false
    return true
  }
  // A stationary thumb press and a checkbox press have no pending model
  // update. Draw the first spring sample before the regular clock takes over.
  function paintPress(v: View) {
    // Multiple controls share textures in tick. Do not interrupt their
    // batching or extend event dispatch to perform a separate GL pass.
    const kind = v.backdrop?.kind
    if (last || v.dirty || v.pressPainted || pointer.moved || reducedMotion.matches ||
        (kind !== 'slider' && kind !== 'checkbox') || !v.canvas.isConnected || !isolated(v)) return false
    const spec = v.spec()
    spec.step?.(1 / 60, false)
    pointerLight(v, spec, 1 / 60, false)
    render(v, spec, true)
    tracks.length = 0
    v.pressPainted = true
    return true
  }

  // A raw touch can arrive just before the browser runs its frame callbacks.
  // Don't submit a second spring sample within half a 60 Hz frame.
  function resumeDrag(now: number) {
    if (now - last < 8) raf = requestAnimationFrame(tick)
    else tick(now)
  }

  function tick(now: number, early = false) {
    raf = 0
    if (linking && views.size) {
      const complete = linking()
      if (complete === false) return wake()
      linking = null
      alive = !!complete
      if (!alive) showFallback()
    }
    if (!alive) return
    // A compositor frame timestamp can precede a just-delivered input.
    if (last && now <= last) return wake()
    const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60
    last = now
    const mixTarget = pointer.active ? 1 : 0
    const mixBefore = pointer.mix
    pointer.mix = reducedMotion.matches ? mixTarget : pointer.mix + (mixTarget - pointer.mix) * Math.min(1, dt * 6)
    if (Math.abs(pointer.mix - mixTarget) < 0.002) pointer.mix = mixTarget
    const relight = pointer.moved || pointer.mix !== mixBefore
    pointer.moved = false
    let running = pointer.mix !== mixTarget
    tracks.length = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    // A captured drag gets the first draw, even when the active thumb
    // is the last member of a linked group. Keep Set order for the rest.
    const first = dragOrigin?.view
    for (let pass = first ? 0 : 1; pass < 2; pass++) for (const v of views) {
      if (pass === 0 ? v !== first : v === first) continue
      if (v.pressPainted) {
        v.pressPainted = false
        // This frame's first step was already copied by paintPress.
        // A move, cancellation, resize or theme change must still draw.
        if (!v.dirty && !relight && v.dpr === dpr && !reducedMotion.matches) {
          running = true
          continue
        }
      }
      const spec = v.spec()
      const moving = spec.step?.(dt, reducedMotion.matches) ?? false
      if (moving) running = true
      if (!v.visible) continue
      const lit = pointerLight(v, spec, dt, reducedMotion.matches)
      if (lit.moving) running = true
      if (moving || v.dirty || spec.alwaysRender || v.dpr !== dpr) {
        const refresh = v.dirty
        v.dirty = false
        render(v, spec, refresh)
        // A naive view asks for another frame always.
        if (spec.alwaysRender) running = true
      } else if (v.devW > 0) {
        // A captured drag already has its measured position. Submit
        // moving views before measuring static neighbours for the cursor
        // highlight. All highlights still land in this animation frame.
        if (dragOrigin && relight && spec.cursorLight && !lit.changed) highlights.push(v)
        else if ((relight && spec.cursorLight && aimLight(v, spec)) || lit.changed) relightView(v, spec)
      }
    }
    for (const v of highlights) {
      const spec = v.spec()
      if (aimLight(v, spec)) relightView(v, spec)
    }
    if (queued.length) flushBatch()
    if (grid) {
      if (running && gridUsed) retire.cancel(null)
      else retire.defer(null)
      gridUsed = false
    }
    highlights.length = 0
    dragOrigin = undefined
    tracks.length = 0
    // Finish all computed-style reads before revealing the first canvases.
    for (const v of revealed) v.onGone(false)
    revealed.length = 0
    remaining = pixelBudget
    // Repeated backing-store replacement is expensive when many lenses
    // need distinct draws. Use direct copies until the group settles.
    busy = running && draws > maxTransfers
    draws = 0
    if (running) raf = requestAnimationFrame(early ? resumeDrag : tick)
    else last = 0
  }
  wake()

  return {
    createView(canvas: HTMLCanvasElement, spec: () => GlassViewSpec, onGone: (gone: boolean) => void): GlassViewHandle {
      const view: View = {
        canvas,
        ctx: canvas.getContext('2d', { willReadFrequently: false })!,
        spec,
        onGone,
        painted: false,
        bgTex: null,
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
      views.add(view)
      onGone(true)
      io.observe(canvas)
      resizeLayers(view, spec())
      wake()
      return {
        invalidate: (event) => {
          if (event && alive && view.visible && view.painted && event.target === canvas.parentElement) {
            if (event.type === 'pointerdown' && paintPress(view)) {
              wake()
              return
            }
            if (event.type === 'pointerrawupdate' || event.type === 'pointermove') {
              dragOrigin = { view, canvas, rect: canvas.getBoundingClientRect() }
            }
          }
          view.dirty = true
          wake()
        },
        // Vue has committed the raw touch sample. Replace the pending frame
        // only for an isolated visible slider. Linked controls still batch.
        flushDrag: event => {
          if (dragOrigin?.view !== view || !view.visible || !alive || !raf || !last || reducedMotion.matches) return
          const now = performance.now()
          // A touch may arrive soon after the previous animation callback.
          // Allow it through after a quarter frame, then coalesce the next RAF.
          if (now - last < 4 || !isolated(view)) return
          pointer.x = event.clientX
          pointer.y = event.clientY
          pointer.active = pointer.moved = true
          cancelAnimationFrame(raf)
          tick(now, true)
        },
        stats: () => ({ renders: view.renders, ms: view.renderMs }),
        dispose: () => {
          if (dragOrigin?.canvas === canvas) dragOrigin = undefined
          views.delete(view)
          if (!views.size) {
            retire.clear()
            releaseGrid()
          }
          io.unobserve(canvas)
          offscreen.cancel(view)
          releaseBackdrop(view)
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
