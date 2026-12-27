import type { DialogCloseProps } from '@ui-sdk/vue/dialog'
import type { InjectionKey } from 'vue'

export type GlassDialogAction = NonNullable<DialogCloseProps['action']>
export type GlassDialogVariant = 'quiet' | 'solid' | 'destructive'

export const dialogKey: InjectionKey<{
  readonly alert: boolean
  run: (action: GlassDialogAction, ...args: Parameters<GlassDialogAction>) => unknown
}> = Symbol('glass-dialog')
