import { GlassInput, type GlassInputErrorMessages } from '../../../dist-lib/index.js'
type Props = InstanceType<typeof GlassInput>['$props']
const messages: GlassInputErrorMessages = {
  valueMissing: 'Missing', typeMismatch: 'Invalid', patternMismatch: 'Use letters only', customError: 'Blocked'
}
const props: Props = {
  modelValue: '', required: true, type: 'email', errorMessages: messages, errorHideAfter: 0, errorClass: 'warning',
  onErrorShownChange(shown) { const visible: boolean = shown },
  onInput(event) { const value: InputEvent = event },
}
const old: Props = { modelValue: 'a', error: 'Taken', shake: false }
// @ts-expect-error Only native error flags are allowed.
const unknown: GlassInputErrorMessages = { missing: 'Required' }
// @ts-expect-error Duration is in milliseconds.
const duration: Props = { modelValue:'', errorHideAfter: 'forever' }
// @ts-expect-error The event carries visibility, not a DOM event.
const change: Props = { modelValue:'', onErrorShownChange: (event: Event) => {} }
