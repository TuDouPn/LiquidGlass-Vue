import type { InjectionKey, Ref } from 'vue'

export const toastReaching: InjectionKey<Ref<boolean>> = Symbol('GlassToastReaching')
