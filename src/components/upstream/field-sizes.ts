// Liquid Glass UI, MIT. Adapted from bilalgursen/liquid-glass#193.
// Keep classes literal for Tailwind and use the same metrics for the search springs.
export type FieldSize = 'sm' | 'md' | 'lg'

export const selectSizes = {
  sm: {
    trigger: 'h-9 text-[13px]', pad: 'pl-4 pr-3', compact: 'gap-1 px-2', icon: 'size-3.5',
    panel: 'rounded-2xl p-1 text-[13px]', list: 'max-h-60 rounded-xl', row: 'rounded-xl px-3',
    item: 'h-8', rich: 'min-h-8 py-1', group: 'px-3 pt-1.5 pb-0.5 text-[11px]',
    filter: 'h-9 text-base sm:text-[13px]', empty: 'text-xs not-empty:px-3 not-empty:py-4',
  },
  md: {
    trigger: 'h-12 text-[15px]', pad: 'pl-5 pr-4', compact: 'gap-1.5 px-3', icon: 'size-4',
    panel: 'rounded-3xl p-1.5 text-[15px]', list: 'max-h-72 rounded-[18px]', row: 'rounded-2xl px-3.5',
    item: 'h-10', rich: 'min-h-10 py-2', group: 'px-3.5 pt-2 pb-1 text-xs',
    filter: 'h-10 text-base sm:text-[15px]', empty: 'text-sm not-empty:px-4 not-empty:py-6',
  },
  lg: {
    trigger: 'h-14 text-base', pad: 'pl-6 pr-5', compact: 'gap-2 px-4', icon: 'size-5',
    panel: 'rounded-3xl p-2 text-base', list: 'max-h-80 rounded-2xl', row: 'rounded-2xl px-4',
    item: 'h-11', rich: 'min-h-11 py-2', group: 'px-4 pt-2.5 pb-1 text-[13px]',
    filter: 'h-11 text-base', empty: 'text-[15px] not-empty:px-5 not-empty:py-7',
  },
}

export const searchSizes = {
  sm: {
    height: 36, gap: 6, minBody: 96, end: 10,
    field: 'h-9', host: 'rounded-[18px] text-base sm:text-[13px]', input: 'gap-2 pl-3', icon: 'size-4',
    chip: 'h-6 gap-1 pr-2 pl-1.5 text-[11px] [&_svg]:size-3', chips: 'gap-1 px-2 pt-2',
    row: 'min-h-9 gap-2 rounded-xl px-2 py-1', rowIcon: 'size-6 [&_svg]:size-4',
    title: 'text-[13px] leading-4', note: 'text-[11px]', result: 'size-5 [&_svg]:size-4',
    drop: 'size-9 [&_svg]:size-4', line: 'mx-3', list: 'p-1', empty: 'px-3 py-5 text-[13px]',
  },
  md: {
    height: 48, gap: 8, minBody: 120, end: 14,
    field: 'h-12', host: 'rounded-[24px] text-base', input: 'gap-2.5 pl-4', icon: 'size-[18px]',
    chip: 'h-7 gap-1.5 pr-2.5 pl-2 text-[13px] [&_svg]:size-3.5', chips: 'gap-1.5 px-3 pt-2.5',
    row: 'min-h-11 gap-3 rounded-2xl px-2.5 py-1.5', rowIcon: 'size-7 [&_svg]:size-5',
    title: 'text-[15px] leading-5', note: 'text-xs', result: 'size-6 [&_svg]:size-5',
    drop: 'size-12 [&_svg]:size-5', line: 'mx-4', list: 'p-1.5', empty: 'px-4 py-6 text-sm',
  },
  lg: {
    height: 56, gap: 10, minBody: 150, end: 16,
    field: 'h-14', host: 'rounded-[28px] text-base sm:text-[17px]', input: 'gap-3 pl-5', icon: 'size-5',
    chip: 'h-8 gap-1.5 pr-3 pl-2.5 text-[14px] [&_svg]:size-4', chips: 'gap-2 px-4 pt-3',
    row: 'min-h-12 gap-3 rounded-2xl px-3 py-2', rowIcon: 'size-8 [&_svg]:size-5',
    title: 'text-base leading-5', note: 'text-[13px]', result: 'size-7 [&_svg]:size-5',
    drop: 'size-14 [&_svg]:size-6', line: 'mx-5', list: 'p-2', empty: 'px-5 py-7 text-[15px]',
  },
}
