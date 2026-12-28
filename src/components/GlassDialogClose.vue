<script setup lang="ts">
// Liquid Glass UI, MIT. Dialog action styles from glass-dialog.tsx.
import { inject, type VNode } from 'vue'
import { DialogClose } from '@ui-sdk/vue/dialog'
import { AlertDialogClose } from '@ui-sdk/vue/alert-dialog'
import { dialogKey, type GlassDialogAction, type GlassDialogVariant } from './dialog-context'

/** The buttons inside the pane: capsules as tall as a finger needs. */
const ACTION =
  'inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full px-5 py-2 text-center text-[15px] font-semibold whitespace-normal [overflow-wrap:anywhere] transition-[background-color,scale] duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] active:scale-[0.97] motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-40 data-[pending]:opacity-60 [&_svg]:size-4 [&_svg]:shrink-0'
/**
 * Apple's system colours (iOS 26): the main action in systemBlue, white words on it, and a
 * destructive answer in systemRed words on the soft button. Each has its dark-mode value.
 */
const LOOK = {
  quiet: 'bg-current/10 hover:bg-current/15',
  solid: 'bg-[#0088ff] text-white hover:brightness-95 group-data-[glass-tone=dark]/glass:bg-[#0091ff] group-data-[glass-tone=dark]/glass:hover:brightness-110',
  // The soft button's grey under red words (`current` would be red here): the pane's ink at 10%.
  destructive:
    'bg-neutral-900/10 text-[#ff383c] hover:bg-neutral-900/15 group-data-[glass-tone=dark]/glass:bg-white/10 group-data-[glass-tone=dark]/glass:text-[#ff4245] group-data-[glass-tone=dark]/glass:hover:bg-white/15',
}

const props = withDefaults(defineProps<{
  value?: string
  variant?: GlassDialogVariant
  action?: GlassDialogAction
  onAction?: GlassDialogAction
  pendingLabel?: string
}>(), { variant: 'quiet' })
defineSlots<{ default?(props: { pending: boolean; error: unknown }): VNode[] }>()
const dialog = inject(dialogKey)
if (!dialog) throw new Error('GlassDialogClose requires a parent GlassDialog')
const perform: GlassDialogAction = (event, details) => {
  const action = props.action ?? props.onAction
  if (action) return dialog.run(action, event, details)
}
</script>

<template>
  <component :is="dialog.alert ? AlertDialogClose : DialogClose" :value="value"
    :action="action || onAction ? perform : undefined" data-glass-pick="" class="glass-native"
    :class="[ACTION, LOOK[variant]]" v-slot="{ state }">
    <template v-if="state.pending && pendingLabel">{{ pendingLabel }}</template>
    <slot v-else :pending="state.pending" :error="state.error" />
  </component>
</template>
