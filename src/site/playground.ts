export const materials = [
  { zh: '清透', en: 'Clear', tint: 0.16, blur: 1, refraction: 2.2, dispersion: 0.38, zoom: 1.08, saturation: 1.24, rimShine: 0.9 },
  { zh: '磨砂', en: 'Frost', tint: 0.52, blur: 14, refraction: 1.6, dispersion: 0.18, zoom: 1, saturation: 1.34, rimShine: 0.54 },
  { zh: '冰晶', en: 'Ice', tint: 0.26, blur: 3, refraction: 3.5, dispersion: 0.88, zoom: 1.12, saturation: 1.64, rimShine: 1 },
  { zh: '水滴', en: 'Drop', tint: 0.06, blur: 0, refraction: 2.8, dispersion: 0.44, zoom: 1.6, saturation: 1.08, rimShine: 0.74 },
]

export const controls = [
  { key: 'tint', zh: '色罩强度', en: 'Tint', min: 0, max: 1, step: 0.01 },
  { key: 'blur', zh: '磨砂半径', en: 'Blur', min: 0, max: 24, step: 0.5 },
  { key: 'refraction', zh: '折射强度', en: 'Refraction', min: 0, max: 4, step: 0.05 },
  { key: 'dispersion', zh: '色散', en: 'Dispersion', min: 0, max: 1, step: 0.01 },
  { key: 'zoom', zh: '放大倍率', en: 'Zoom', min: 1, max: 2, step: 0.01 },
  { key: 'saturation', zh: '饱和度', en: 'Saturation', min: 0, max: 2, step: 0.02 },
  { key: 'rimShine', zh: '边缘高光', en: 'Rim light', min: 0, max: 1, step: 0.01 },
] as const

type Material = (typeof materials)[number]
export function opticsOf({ refraction, dispersion, zoom, saturation, rimShine }: Material) {
  return { refraction, dispersion, zoom, saturation, rimShine }
}
