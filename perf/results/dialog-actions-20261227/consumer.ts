import { GlassDialog, GlassDialogFooter, GlassDialogClose, type GlassDialogAction } from '../../../dist-lib/index.js'

const save: GlassDialogAction = async (event, details) => {
  const source: string = details.source
  const trigger: Event | undefined = event
}
const dialog: InstanceType<typeof GlassDialog>['$props'] = {
  modelValue: true, title: 'Save', confirmAction: save, confirmVariant: 'destructive',
  errorLabel: 'Try again', pendingLabel: 'Saving', onActionError(error: unknown) {},
}
const footer: InstanceType<typeof GlassDialogFooter>['$props'] = { stack: false }
const close: InstanceType<typeof GlassDialogClose>['$props'] = { variant: 'solid', action: save, value: 'ok' }
// @ts-expect-error Only the three documented variants are valid.
const invalid: InstanceType<typeof GlassDialogClose>['$props'] = { variant: 'unknown' }
