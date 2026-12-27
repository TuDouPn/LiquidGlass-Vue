import type { ComputedRef, InjectionKey } from 'vue'

export const tabBarKey: InjectionKey<{
  selected: ComputedRef<string | null>
  indexOf: (value: string) => number
  tabId: (index: number) => string
  panelId: (index: number) => string
}> = Symbol('glass-tab-bar')
