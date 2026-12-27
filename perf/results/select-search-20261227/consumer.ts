import { GlassSelect } from '../../../dist-lib/index.js'

const options = [{value:'person', label:'Lin', keywords:['lin'], role:'Editor'}] as const
type Select = typeof GlassSelect<typeof options[number]>
type Props = Parameters<Select>[0]
const uncontrolled: Props = {
  label:'Owner', options, defaultValue:'person', search:'Find',
  'onUpdate:modelValue'(choice) { const value: string | null = choice },
}
const controlled: Props = { label:'Owner', options, modelValue:null }
type Slots = NonNullable<Parameters<Select>[1]>['slots']
const slots: Slots = {
  option({option,selected,index,query}) {
    const detail: string = option.role
    const state: [boolean,number,string] = [selected,index,query]
    return []
  },
}
// @ts-expect-error The initial option must be a string or null.
const invalid: Props = {label:'Owner', options, defaultValue: 123}
