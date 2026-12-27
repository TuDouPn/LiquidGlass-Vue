// The timing probe and the fixed-clock recorder use the same destinations.
function verify(stage) {
  const { value, changes } = window.tabStats
  const selected = stage.querySelectorAll('[aria-checked="true"], [aria-current="page"], [role="tab"][aria-selected="true"]')
  const year = selected.length === 1 && selected[0].textContent.trim() === 'Year'
  const settled = !stage.querySelector('[data-glass-moving], [data-glass-traveling], [data-glass-animating], [data-glass-preview]')
  const panels = [...stage.querySelectorAll('[data-page]')]
  const visible = panels.filter(el => el.getClientRects().length).map(el => el.dataset.page)
  const ok = value === 'year' && changes.join(',') === 'month,day,year' && year && settled
    && (!panels.length || (panels.length === 4 && visible.join() === 'year'))
  return { ok, value, changes, year, settled, visible }
}

export const tabScenarios = ['tabs', 'tab-bar', 'tabs-hybrid', 'tab-bar-hybrid', 'tabs-frosted'].map(slug => {
  const bar = slug.startsWith('tab-bar')
  const sel = bar ? '[data-glass-option]' : '[role=radio]'
  return {
    slug,
    path: '/components/' + slug,
    settle: 500,
    after: 1800,
    frameInputClock: true,
    steps: [
      ['tap', { sel, text: 'Month' }], ['wait', 900],
      ['tap', { sel, text: 'Day' }], ['wait', 900],
      ['drag', { sel: bar ? '[data-glass-tab-track]' : '[data-glass-host]' }, [0.12, 0.5], [0.88, 0.5], 24, 22],
    ],
    verify,
  }
})
