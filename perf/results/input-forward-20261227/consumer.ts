import { GlassInput } from '../../../dist-lib/index.js'
type Input = InstanceType<typeof GlassInput>['$props']
const props: Input = {
  modelValue: 'hello', autocomplete: 'email', inputmode: 'email', maxlength: 64, type: 'url', size: 'sm',
  readonly: true, 'data-extra': 1, 'aria-label': 'Field',
  onInput(e) { const ev: InputEvent = e },
  onFocus(e) { const ev: FocusEvent = e },
  onKeydown(e) { const ev: KeyboardEvent = e },
  'onUpdate:modelValue'(value) { const v: string = value }
}
// @ts-expect-error size is the glass size, not the native character count
const wrong: Input = {modelValue:'', size: 6}
// @ts-expect-error modelValue is required
const missing: Input = {name:'user'}
