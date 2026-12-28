import type { ComponentPublicInstance } from 'vue'
import Select from './GlassSelect.vue'

// Generic SFCs expose a call signature. Keep the pre-0.10 template-ref
// type for InstanceType consumers without changing Vue's slot inference.
type SelectProps = Parameters<typeof Select>[0]
type SelectSlots = NonNullable<Parameters<typeof Select>[1]>['slots']
type SelectInstance = ComponentPublicInstance<SelectProps> & { $slots: SelectSlots }

export const GlassSelect = Select as typeof Select & (abstract new () => SelectInstance)
