import { toast } from '@ui-sdk/vue/toast'
export { createToaster, toast } from '@ui-sdk/vue/toast'

export function dismissToast(id: Parameters<typeof toast.dismiss>[0]) {
  return toast.dismiss(id)
}
