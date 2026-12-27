import {
  GlassAccordion, GlassToaster, type GlassAccordionLabels, type GlassToastLabels,
} from '../../../dist-lib/index.js'

const navigation: GlassAccordionLabels = { previous:'Previous', next:'Next', close:'Close' }
const notifications: GlassToastLabels = { region:'Inbox', close:'Dismiss', less:'Collapse', clear:'Clear' }
const accordion: InstanceType<typeof GlassAccordion>['$props'] = { items: [], labels:navigation }
const toaster: InstanceType<typeof GlassToaster>['$props'] = {
  labels:notifications, ariaLabel:'Latest messages', shortcut:null, pendingAnnouncement:'Working',
}
// @ts-expect-error Only text can label an icon button.
const invalid: GlassToastLabels = { close: false }
