// Adapted from NegarHoldings/vue-liquid-glass 35432195b8, engine.ts (SIMPLE).
// https://github.com/NegarHoldings/vue-liquid-glass/blob/35432195b8/src/components/liquid-glass/engine.ts
// Copyright (c) 2026 Bilal Abdullah Gürşen. MIT, see LICENSE.upstream.
// No mirror mixer or extra frost pass. BLOB enables compound shapes, TAB
// enables the traveling lens. The back texture can be a shared viewport.
export const LIGHT_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uSize, uCenter, uHalf, uLightDir, uRoom, uBlobShape, uBlobNeck, uBlobFade, uFaceMade, uFrameOn, uRadial;
uniform float uUnit, uDevicePx, uBevel, uBodyX, uBand, uDropCount, uRim, uCaustic, uInner, uTopRefl, uTopBase, uRimWidth;
uniform float uShadow, uShadowSoft, uShadowOffset, uShadowFlush, uLightMix, uEdgeClear, uBorderWidth, uBorderAlpha, uOutlineWidth;
uniform float uTextured, uRefract, uMag, uDisp, uBlurCenter, uBlurEdge, uBlurShift, uFrost, uFrostBlur, uFrostMix, uSaturation, uBendCurve, uEdgeBand;
uniform float uBezelShine, uFaceAim, uGlowBlob, uBackSkip, uCssPx, uNearCount;
uniform vec4 uBackRect, uCorners, uFieldCorners, uDrops[4], uBlob, uBlobLine, uBlobMat, uBlobLook, uOutline, uBezel, uTab, uFace, uFaceBend, uFaceLight, uFaceCast, uFaceTint, uFrame, uGlow, uLight;
uniform vec4 uNear[4], uNearShape[4];
uniform vec2 uNearPair[4];
uniform vec3 uDrop, uSurface, uColor, uBorder, uFaceMore;
uniform sampler2D uBack, uFront;
out vec4 outColor;
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
vec2 toUv(vec2 d) {
  vec2 q = d * uUnit / uSize;
  return clamp(vec2(q.x, 1.0 - q.y), 0.0005, 0.9995);
}
vec3 backdrop(vec2 d, float lod) {
  vec4 c = textureLod(uBack, toUv(d) * uBackRect.zw + uBackRect.xy, max(lod - uBackSkip, 0.0));
  return c.rgb + (1.0 - c.a) * uSurface;
}
float roundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float melt(float a, float b, float k) {
  k = max(k, 1e-3);
  float h = clamp(0.5 + 0.5 * (a - b) / k, 0.0, 1.0);
  return mix(a, b, h) - k * h * (1.0 - h);
}
float body(vec2 p, vec4 r) {
  p.x -= uBodyX;
  return roundRect(p, uHalf, p.x < 0.0 ? (p.y < 0.0 ? r.x : r.w) : (p.y < 0.0 ? r.y : r.z));
}
vec3 whole(vec2 p) {
  vec2 s = vec2(body(p, uCorners), body(p, uFieldCorners));
#ifdef BLOB
  if (uDrop.y > 0.0) s.x = melt(length(p - vec2(uDrop.x, 0.0)) - uDrop.y, s.x, uDrop.z);
  for (int i = 0; i < 4; i++) if (float(i) < uDropCount) s.x = melt(length(p - uDrops[i].xy) - uDrops[i].z, s.x, uDrops[i].w);
  if (uBlobShape.y > 0.0) {
    float k = uBlobShape.y;
    float n = (p.x - uBlobNeck.x) / max(uBlobNeck.y, 1e-3);
    if (uBlobNeck.y > 0.0) k *= exp(0.2 - sqrt(n * n + 0.04));
    k *= mix(1.0, smoothstep(-uHalf.y, -uHalf.y + 2.0 * uHalf.y * max(uBlobFade.y, 0.01), p.y * sign(uBlob.y)), uBlobFade.x);
    float b = roundRect(p - uBlob.xy, uBlob.zw, uBlobShape.x);
    s = vec2(melt(b, s.x, k), melt(b, s.y, k));
  }
  float mine = s.x;
  for (int i = 0; i < 4; i++) if (float(i) < uNearCount) {
    float b = roundRect(p - uNear[i].xy, uNear[i].zw, uNearShape[i].x);
    s = vec2(melt(b, s.x, uNearShape[i].z), melt(b, s.y, uNearShape[i].z));
  }
  return vec3(s, mine);
#else
  return s.xyx;
#endif
}
float bulge(float within, float band) {
  float t = clamp(within / max(band, 1e-4), 0.0, 1.0);
  return 1.0 - sqrt(t * (2.0 - t));
}
float line(float d, float width, float px) {
  return smoothstep(-px, px, d) * (1.0 - smoothstep(0.0, width + px, d));
}
void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 local = vec2(fc.x, uSize.y - fc.y) / uUnit - uCenter;
  vec3 shape = whole(local);
  float dist = shape.x;
  float turn = shape.y;
  vec2 slope = vec2(dFdx(turn), -dFdy(turn));
  vec2 n = slope / max(length(slope), 1e-6);
  float aa = uDevicePx;
  float mask = 1.0 - smoothstep(-aa, aa, dist);
  float cover = 1.0;
  float share = 1.0;
#ifdef BLOB
  for (int i = 0; i < 4; i++) if (float(i) < uNearCount) {
    float s = shape.z - roundRect(local - uNear[i].xy, uNear[i].zw, uNearShape[i].x);
    float fade = 4.0 * uCssPx;
    cover *= uNearPair[i].x > 0.5 ? step(s, fade + 2.0 * uDevicePx) : smoothstep(fade, -fade, s);
    share *= clamp(0.5 - s / (4.0 * uDevicePx), 0.0, 1.0);
  }
#endif
  float apart = body(local, uCorners);
  float blobbed = uBlobShape.y > 0.0 ? smoothstep(-2.0, 8.0, apart) : 0.0;
  float own = blobbed * uBlobLine.z;
  float faced = uFaceBend.x > 0.0 ? uFaceMore.x * (uFaceMore.x < 1.0 && uBlobShape.y > 0.0 ? 1.0 - smoothstep(-2.0, uFaceMore.z, apart) : 1.0) : 0.0;
  float framed = uFrameOn.y > 0.0 ? max(uFrameOn.x, blobbed) : 0.0;
  float kit = uFaceAim < 0.0 ? 1.0 : 1.0 - faced;
  float css = dist / uCssPx;
  float px = uDevicePx / uCssPx;
  vec2 light = mix(uFaceLight.xy * faced * step(0.0, uFaceAim), uFrame.xy, framed);
  vec2 dark = mix(uFaceLight.zw * faced, uFrame.zw, framed);
  vec2 at = local / uHalf;
  vec2 room = min(fc - vec2(uRoom.x, 0.0), uSize - fc - uRoom);
  float edgeFade = smoothstep(0.0, 14.0, min(room.x, room.y));

  float drop = body(local - vec2(0.0, uShadowOffset * 1.3), uCorners);
  if (uBlobShape.y > 0.0 && uBlobLine.z < 0.5) drop = min(drop, roundRect(local - vec2(0.0, uShadowOffset * 1.3) - uBlob.xy, uBlob.zw, uBlobShape.x));
  float sh = (2.0 - smoothstep(-6.0, uShadowSoft, drop) - smoothstep(-10.0, uShadowSoft * 1.5, drop)) * uShadow * (1.0 - step(1.0, faced));
  sh = min(sh * (smoothstep(-0.1, 0.9, at.y) * 0.92 + 0.08) * mix(smoothstep(-4.0, 14.0, dist), 1.0, uShadowFlush), 0.85) * edgeFade;
  float shade = 1.0 - pow(1.0 - sh, 0.4545);
  if (faced > 0.0) {
    float thrown = body(local - vec2(0.0, uFaceCast.x * uCssPx), uCorners) / (uFaceCast.y * uCssPx);
    shade = mix(shade, uFaceCast.z * (1.0 - smoothstep(-2.0, 2.0, thrown)), faced);
  }
  shade += (1.0 - shade) * min(0.8 * line(css, 0.85, px) * dark.x * mix(1.0, dark.y, abs(n.y)) / max(dot(uSurface, LUMA), 0.35), 0.9);
  shade *= share;
  float glow = uGlow.w * exp(-dot(local - uGlow.xy, local - uGlow.xy) / max(uGlow.z * uGlow.z, 1.0));
  vec4 outside = vec4(0.0, 0.0, 0.0, shade);
  if (mask <= 0.0) {
    outColor = outside;
    return;
  }

  float within = max(-dist, 0.0);
  float halfMin = min(uHalf.x, uHalf.y);
  float t = pow(clamp(within / uBevel, 0.0, 1.0), 0.714);
  float h = sqrt(t * (2.0 - t));
  float edge = 1.0 - smoothstep(0.0, uBevel * mix(uEdgeBand, uBlobMat.w, own), within);
  vec2 from = local;
  vec2 bend;
  float split = uDisp * 0.35;
  float sigma = mix(uFrostBlur, uBlobMat.y, own);
  float lod = max(mix(uBlurCenter, uBlurEdge, edge) + uBlurShift, 0.0);
  if (uBezel.x > 0.0) {
    from = vec2(uBodyX, 0.0) + (local - vec2(uBodyX, 0.0)) / uBezel.z;
    bend = -n * uBezel.y * bulge(within, uBezel.x);
    split = -uBezel.w * 0.6;
    lod = 0.0;
  } else if (uRadial.x > 0.0) {
    vec2 c = local - vec2(uBodyX, 0.0);
    bend = -c / max(length(c), 1e-4) * uRadial * pow(clamp(1.0 - within / (halfMin * uEdgeBand / 0.35), 0.0, 1.0), uBendCurve);
    lod = max(uBlurShift, 0.0);
  } else {
    float deep = uBand > 0.0 ? 1.0 - smoothstep(0.0, uBand, -turn) : edge;
    from = local / (uMag * h + 1.0);
    bend = -n * uRefract * pow(deep, mix(uBendCurve, uBlobMat.z, own));
  }
  if (faced > 0.0) {
    float pull = bulge(within, clamp(uFaceBend.x * uCssPx, uCssPx, halfMin));
    from = mix(from, local, faced);
    bend = mix(bend, -n * halfMin * uFaceBend.y * pull, faced);
    split = mix(split, uFaceMade.x, faced);
    sigma = mix(sigma, uFaceMore.y, faced);
    lod *= 1.0 - faced;
  }
  vec3 glass = mix(uSurface, uColor, 1.0 - edge * uEdgeClear);
  if (uTextured > 0.5) {
    from += uCenter;
#ifdef TAB
    if (uTab.x > 0.0) {
      float size = 2.0 * halfMin;
      float far = 0.15 * size * uTab.x * bulge(within, 0.1 * size);
      float curl = 0.2 * size * uTab.x * bulge(within, 0.16 * size) + 0.5 * size * 0.3 * uTab.x * bulge(within, 0.2 * size);
      vec2 middle = uCenter + vec2(uBodyX, 0.0);
      vec2 p = local - vec2(uBodyX, 0.0);
      glass = backdrop(middle + p - n * far, 0.0);
      vec4 label = texture(uFront, toUv(middle + (p - n * curl) / max(uTab.z, 1e-3)));
      glass = min(label.rgb + label.a * uTab.w * 0.62 * max(glass - 0.06, 0.0), label.a) + glass * (1.0 - label.a);
    } else
#endif
    {
      if (sigma <= 0.0 || uFrostMix < 1.0) glass = vec3(backdrop(from + bend * (1.0 + split), lod).r, backdrop(from + bend, lod).g, backdrop(from + bend * (1.0 - split), lod).b);
      if (sigma > 0.0) {
        vec3 sum = vec3(0.0);
        float total = 0.0;
        for (int i = 0; i < 12; i++) {
          float f = float(i) + 0.5;
          float r2 = f / 12.0 * 5.0;
          float w = exp(-0.5 * r2);
          sum += w * backdrop(from + bend + sqrt(r2) * sigma * vec2(cos(f * 2.39996), sin(f * 2.39996)), max(log2(sigma * uUnit), 0.0));
          total += w;
        }
        glass = mix(glass, sum / total, uFrostMix);
      }
    }
    float l = dot(glass, LUMA);
    glass = max(mix(vec3(l), glass, mix(uSaturation, uBlobLook.w, own)), 0.0);
    if (faced > 0.0 && uTab.x <= 0.0) {
      vec3 tone = glass * (1.0 - uFaceBend.z);
      l = dot(tone, LUMA);
      if (uFace.x > 0.0) tone = clamp(uFace.x + l * (uFace.y - uFace.z * l) + (tone - l) * uFace.w * (1.0 - 0.38 * smoothstep(0.12, 0.72, max(max(tone.r, tone.g), tone.b) - min(min(tone.r, tone.g), tone.b))), 0.0, 1.0);
      tone = mix(tone, clamp(uFaceTint.rgb * (0.75 + 0.5 * dot(tone, LUMA)), 0.0, 1.0), uFaceTint.a);
      glass = mix(glass, tone, faced);
    }
  }
  float lit = (1.0 - blobbed) * kit;
  glass *= pow(1.0 - vec3(1.0, 1.0, 0.72) * ((1.0 - smoothstep(-0.05, 0.75, at.y)) * uTopRefl * 0.6 + uTopBase) * lit, vec3(0.4545));
  glass = mix(glass, mix(uColor, uBlobLook.rgb, own), mix(uFrost, uBlobMat.x, own) * uTextured * (1.0 - faced));
  vec4 sides = max(vec4(-n.y, n.x, n.y, -n.x), 0.0);
  float shadeIn = smoothstep(uBevel * -0.19, 0.0, dist) * dot(sides, vec4(1.0, 0.3, 0.15, 0.6)) * 2.2 + smoothstep(uBevel * -0.73, uBevel * -0.13, dist) * sides.w * 2.0;
  glass *= 1.0 - 0.4545 * min(shadeIn * uInner * lit, 1.0);
  float wide = max(uDevicePx * 1.1, 1.0) * uRimWidth;
  float aim = dot(n, uLightDir);
  float studio = sides.y * sides.y * exp(-local.y * local.y / 900.0) * 0.9 + sides.z * sides.z * 0.2 + sides.w * sides.w * 0.55;
  glass += (1.0 - smoothstep(0.0, wide * 1.6, abs(dist + wide * 1.8))) * mix(studio, aim * aim * (aim > 0.0 ? 0.9 : 0.55), uLightMix * 0.4) * uRim * lit;
  glass += vec3(1.0, 0.92, 0.86) * smoothstep(0.72, 0.98, 1.0 - h) * sides.z * uCaustic * lit;
  float glassL = max(dot(glass, LUMA), 1e-4);
  glass *= pow(glassL, 1.0 / (1.0 + glow * mix(1.0, uGlowBlob, blobbed)) - 1.0);
  glass = mix(glass, vec3(1.0), clamp(uLight.w * (1.0 - length(local - uLight.xy) / max(uLight.z, 1e-3)), 0.0, 1.0));
  float top = abs(n.y * n.y * n.y);
  glass += (1.0 - glass) * min(top * (light.y * max(1.0 + css / 6.0, 0.0) + 0.6 * light.x * line(-css, 1.02, px)), 1.0);
  glass = mix(glass, uBorder, smoothstep(-uBorderWidth - aa, -uBorderWidth + aa, dist) * step(1e-4, uBorderWidth) * uBorderAlpha);
  glass = mix(glass, uOutline.rgb, smoothstep(-uOutlineWidth - aa, -uOutlineWidth + aa, dist) * uOutline.a);
  glass = mix(glass, vec3(uBlobLine.w), smoothstep(-uBlobLine.x - aa, -uBlobLine.x + aa, dist) * uBlobLine.y * own);
  float slant = min(abs(n.x + n.y), 1.0);
  glass = mix(glass, vec3(1.0), uBezelShine * slant * max(1.0 + css / 1.4, 0.0));
  mask *= cover;
  vec4 fg = uTab.x > 0.0 ? vec4(0.0) : texture(uFront, fc / uSize) * mask * uFrost * uTextured;
  outColor = fg + mix(outside, vec4(clamp(glass, 0.0, 1.0), 1.0), mask) * (1.0 - fg.a);
}
`
