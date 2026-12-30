// The pages the kit's measurements visit, and each one's main motion as a finger does it.
//
// Adapted from the React kit: routes are the Vue site's paths, and the motion stays inside
// the component page's main preview (`.docs-primary .demo-stage`). Labels are the English copy.
// Open the English component URL so the interaction labels match on a fresh visit.
//
// A step is one of:
//   ['tap', target]                         a touch down and up on the target's centre
//   ['drag', target, from, to, steps, ms]   a touch dragged across the target; `from` and `to` are
//                                           [x, y] as fractions of its box (may lie outside 0..1)
//   ['focus', target]                       focus a keyboard input without touch coordinates
//   ['type', 'text']                        typed into what has focus, a key at a time
//   ['key', 'Escape']                       one key
//   ['fling', dy]                           the page scrolled by a flick of `dy` CSS px
//   ['wait', ms]
// `frameSteps` (with ['focus', target] and ['scroll', dy] besides) take their place in frames.mjs,
// where the clock stands still: a finger's timed drag is not taken whole there, so a slide is
// ended with the End key, and a flick's momentum, which the browser runs in real time, is a jump.
// A target is { sel, text?, nth?, page? }: the nth element matching `sel` inside the page's main
// preview, or anywhere in the document with `page: true` (what a popup portals out), whose label
// or text starts with `text`.

import { setTimeout as sleep } from 'node:timers/promises'
import { flingOnCatalogEntry, watchCatalogEntry } from './catalog-entry.mjs'

const tap = (sel, extra = {}) => ['tap', { sel, ...extra }]
const preview = (slug, extra) => ({
  slug,
  path: `/en/components/${slug}`,
  settle: 2800,
  after: 1800,
  ...extra,
})

export const PAGES = [
  {
    slug: 'home',
    path: '/',
    settle: 5200,
    after: 2200,
    steps: [['drag', { sel: '[role=slider]', page: true }, [0.12, 0.5], [0.72, 0.5], 24, 22]],
    frameSteps: [['focus', { sel: '[role=slider]', page: true }], ['key', 'End']],
  },
  { slug: 'components', path: '/components', settle: 2800, after: 2000, steps: [['fling', 600]] },
  preview('button', { steps: [tap('button')] }),
  preview('action-button', { steps: [tap('button')], after: 3500 }),
  preview('tabs', { steps: [tap('[role=radio]', { text: 'Month' }), ['wait', 900], tap('[role=radio]', { text: 'Day' })] }),
  preview('badge', { steps: [['wait', 1500]] }),
  preview('slide-to-confirm', {
    steps: [['drag', { sel: '[role=slider]' }, [0.15, 0.5], [1.02, 0.5], 28, 22]],
    after: 2500,
    frameSteps: [['focus', { sel: '[role=slider]' }], ['key', 'End']],
  }),
  preview('card', { steps: [['wait', 1500]] }),
  preview('carousel', {
    steps: [['drag', { sel: '[role=region]' }, [0.75, 0.4], [0.2, 0.4], 14, 16]],
    after: 2500,
    frameSteps: [['tap', { sel: '[role=tab]', nth: 2 }]],
  }),
  preview('slider', { steps: [['drag', { sel: '[role=group]' }, [0.42, 0.5], [0.85, 0.5], 24, 22]] }),
  preview('switch', { steps: [tap('[role=switch]'), ['wait', 900], tap('[role=switch]')] }),
  preview('checkbox', { steps: [tap('[role=checkbox]'), ['wait', 900], tap('[role=checkbox]')] }),
  preview('radio', {
    steps: [tap('[role=radio]'), ['wait', 900], tap('[role=radio]', { nth: 2 })],
    verify: stage => {
      const items = [...stage.querySelectorAll('[role=radio]')]
      const checked = items.map(item => item.getAttribute('aria-checked') === 'true')
      const ready = items.every(item => item.querySelector('canvas') && !item.querySelector('span[aria-hidden]'))
      return { ok: ready && checked.join() === 'false,false,true', checked, ready }
    },
  }),
  preview('select', { steps: [tap('[role=combobox]'), ['wait', 1200], tap('[role=option]', { page: true, nth: 1 })] }),
  preview('button-group', { steps: [tap('button', { text: 'Archive' }), ['wait', 700], tap('button', { text: 'Report' })] }),
  preview('dropdown-menu', { steps: [tap('button'), ['wait', 1200], tap('[role=menuitem]', { page: true })] }),
  preview('popover', { steps: [tap('button'), ['wait', 1400], ['key', 'Escape']] }),
  preview('menu', { steps: [tap('button'), ['wait', 1400], ['key', 'Escape']] }),
  preview('search', {
    steps: [['focus', { sel: 'input[role="combobox"]' }], ['type', 'cal']],
    after: 2500,
    verify: (stage) => {
      const field = stage?.querySelector('input[role="combobox"]')
      const calendar = [...(stage?.querySelectorAll('[role="option"]') ?? [])].find(option =>
        option.getClientRects().length && (option.getAttribute('aria-label') || option.textContent).includes('Calendar'),
      )
      const query = field?.value ?? null
      const expanded = field?.getAttribute('aria-expanded') === 'true'
      return { ok: query === 'cal' && expanded && !!calendar, query, expanded, calendar: !!calendar }
    },
  }),
  preview('input', { steps: [tap('input'), ['wait', 400], ['type', 'me@']] }),
  preview('dialog', { steps: [tap('button'), ['wait', 1600], ['key', 'Escape']] }),
  preview('accordion', {
    steps: [
      tap('[role=listitem] button', { text: 'How long' }),
      ['wait', 1400],
      tap('[role=listitem] button', { text: 'Can I' }),
    ],
  }),
  preview('toast', { steps: [tap('button', { text: 'Show notification' }), ['wait', 900], tap('button', { text: 'Show notification' })], after: 2500 }),
  preview('date-reel', {
    steps: [['drag', { sel: '[data-reel]', nth: 1 }, [0.5, 0.72], [0.5, 0.18], 16, 18]],
    after: 2500,
  }),
  preview('sweep', { steps: [tap('button')], after: 4500 }),
]

// Time each phase separately. Recordings also include the initial open.
async function openSheet(tab) {
  await perform(tab, { slug: 'sheet', steps: [tap('.album')] })
  await tab.waitFor(`document.querySelector('.glass-sheet[data-open] .glass-sheet-surface[data-glass-ready]') &&
    !document.querySelector('.glass-sheet').getAnimations().length`, 15000)
}

function verifySheet(stage) {
  const sheet = document.querySelector('.glass-sheet[data-open]')
  const snap = Number(sheet?.dataset.snapPoint)
  const height = document.querySelector('.glass-sheet-frame')?.getBoundingClientRect().height
  const ready = !!sheet?.querySelector('.glass-sheet-surface[data-glass-ready]')
  const open = stage?.querySelector('.album')?.getAttribute('aria-expanded') === 'true'
  const settled = ready && !sheet.getAnimations().length
  return { ok: open && settled && Math.abs(height - innerHeight * snap) < 1, open, ready, settled, snap, height }
}

const sheetOpen = preview('sheet-open', {
  path: '/en/components/sheet',
  steps: [tap('.album')],
  after: 2400, frameAfter: 900,
  verify: verifySheet, expectedSnap: 0.6,
})
const raiseSheet = ['drag', { sel: '.glass-sheet-handle', page: true }, [0.5, 0.5], [0.5, -7.2], 18, 16]
const sheetDrag = preview('sheet-drag', {
  path: '/en/components/sheet', prepare: openSheet,
  steps: [raiseSheet],
  frameSteps: [tap('.album'), ['wait', 850], raiseSheet],
  frameInputClock: true,
  after: 1300, frameAfter: 900,
  verify: verifySheet, expectedSnap: 0.9,
})
const sheetClose = preview('sheet-close', {
  path: '/en/components/sheet', prepare: openSheet,
  steps: [tap('.glass-sheet-close', { page: true })],
  frameSteps: [tap('.album'), ['wait', 850], tap('.glass-sheet-close', { page: true })],
  after: 900,
  verify: stage => {
    const closed = stage?.querySelector('.album')?.getAttribute('aria-expanded') === 'false'
    return { ok: closed && !document.querySelector('.glass-sheet'), closed }
  },
})

// Scroll through release notes without adding a documentation page to the component budget.
const changelog = {
  slug: 'changelog', path: '/guide/changelog', settle: 2400, after: 1200,
  steps: [['fling', 600], ['wait', 300], ['fling', 600]],
  prepare: tab => tab.evaluate('window.scrollTo(0, 0)'),
  verify: stage => {
    const releases = stage.querySelectorAll('.timeline .release-changes')
    return { ok: releases.length > 0 && scrollY > 900, releases: releases.length, scrollY,
      canvases: stage.querySelectorAll('.timeline canvas').length,
      documentCanvases: document.querySelectorAll('canvas').length }
  },
}

export const pageOf = (slug, pages = PAGES) => {
  const page = pages.find((item) => item.slug === slug)
  if (!page) throw new Error(`no page "${slug}" (one of: ${pages.map((item) => item.slug).join(', ')})`)
  return page
}

// Additional catalog interactions, kept separate from the historical 25 budgets.
const extraPreviews = [
  preview('tab-bar', {
    steps: [tap('nav.glass-tab-bar [data-glass-option]', { nth: 1 })],
    verify: stage => {
      const selected = stage.querySelector('nav.glass-tab-bar [aria-current=page]')?.getAttribute('aria-label')
      const songs = stage.querySelectorAll('.songs .song').length
      return { ok: selected === 'Recent' && songs === 5, selected, songs }
    },
  }),
  preview('thinking-orbs', {
    steps: [tap('.orb-options button', { nth: 1 })],
    verify: stage => {
      const options = [...stage.querySelectorAll('.orb-options button')]
      const selected = options.findIndex(el => el.getAttribute('aria-pressed') === 'true')
      return { ok: selected === 1, selected }
    },
  }),
  preview('swipe-list', {
    frameInputClock: true,
    steps: [['drag', { sel: '.glass-swipe-row' }, [0.72, 0.5], [0.1, 0.5], 14, 16]],
    verify: stage => {
      const items = stage.querySelectorAll('.glass-swipe-row')
      const row = items[0]
      const open = row?.hasAttribute('data-open') && !!row.querySelector('[aria-expanded=true]')
      const actions = row?.querySelector('.glass-swipe-actions')
      return { ok: !!(open && actions && !actions.inert), open, rows: items.length }
    },
  }),
]

/** `--pages a,b` (or `all`) as pages. */
export function pagesOf(list, extra = []) {
  if (!list || list === 'all') return PAGES
  const pages = [...PAGES, sheetOpen, sheetDrag, sheetClose, changelog, ...extra, ...extraPreviews]
  return list.split(',').map((slug) => pageOf(slug, pages))
}

/** The main preview on a component page. Home uses the hero control; the catalog uses the page. */
export const HERO = `(document.querySelector('.docs-primary .demo-stage') ?? document.querySelector('.hero-entrance') ?? document.querySelector('main'))`

/** The hero demo in the middle of the screen (at once: a smooth scroll is a motion of its own). */
export const centre = (tab) => tab.evaluate(`(() => { const st = ${HERO}; if (st) st.scrollIntoView({ block: 'center', behavior: 'instant' }); return scrollY })()`)

const boxOf = (tab, target, focus = false) =>
  tab.evaluate(`(() => {
    const root = ${target.page ? 'document' : `(${HERO} ?? document)`}
    let els = [...root.querySelectorAll(${JSON.stringify(target.sel)})]
    const text = ${JSON.stringify(target.text ?? null)}
    if (text) els = els.filter((e) => (e.getAttribute('aria-label') || e.textContent || '').trim().startsWith(text))
    els = els.filter((e) => e.getClientRects().length)
    const el = els[${target.nth ?? 0}]
    if (!el) return null
    if (${focus}) {
      el.focus({ preventScroll: true })
      return document.activeElement === el
    }
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height }
  })()`)

const KEYS = { Escape: 27, Enter: 13, End: 35, Tab: 9, ArrowRight: 39, ArrowDown: 40 }

/** Does the page's steps with a finger. Throws when a target is not on the page. */
export async function perform(tab, page) {
  for (const [kind, a, b, c, d, e] of page.steps) {
    if (kind === 'wait') await sleep(a)
    else if (kind === 'focus') {
      if (!await boxOf(tab, a, true)) throw new Error(`${page.slug}: could not focus ${JSON.stringify(a)}`)
    } else if (kind === 'tap') {
      const box = await boxOf(tab, a)
      if (!box) throw new Error(`${page.slug}: nothing to tap for ${JSON.stringify(a)}`)
      await tab.touch('touchStart', box.x + box.w / 2, box.y + box.h / 2)
      await sleep(50)
      await tab.touch('touchEnd')
    } else if (kind === 'drag') {
      const box = await boxOf(tab, a)
      if (!box) throw new Error(`${page.slug}: nothing to drag for ${JSON.stringify(a)}`)
      const at = (fraction) => [box.x + box.w * fraction[0], box.y + box.h * fraction[1]]
      const [x0, y0] = at(b)
      const [x1, y1] = at(c)
      await tab.touch('touchStart', x0, y0)
      for (let i = 1; i <= d; i++) {
        await sleep(e)
        const k = i / d
        const ease = 1 - (1 - k) * (1 - k)
        await tab.touch('touchMove', x0 + (x1 - x0) * ease, y0 + (y1 - y0) * ease)
      }
      await sleep(e)
      await tab.touch('touchEnd')
    } else if (kind === 'type') {
      for (const ch of a) {
        await tab.send('Input.dispatchKeyEvent', { type: 'keyDown', text: ch, key: ch, unmodifiedText: ch })
        await tab.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ch })
        await sleep(120)
      }
    } else if (kind === 'key') {
      const code = KEYS[a]
      await tab.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: a, code: a, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code })
      await tab.send('Input.dispatchKeyEvent', { type: 'keyUp', key: a, code: a, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code })
    } else if (kind === 'fling') {
      // Chrome can acknowledge a synthetic gesture without moving the page.
      // Use the margin to avoid dragging an interactive example in the catalog.
      const start = await tab.evaluate('scrollY')
      const y = 670
      await tab.touch('touchStart', 10, y)
      for (let i = 1; i <= 12; i++) {
        await sleep(20)
        await tab.touch('touchMove', 10, y - i * a / 12)
      }
      await tab.touch('touchEnd')
      await tab.waitFor('scrollY > ' + (start + 200), 4000)
    } else if (kind === 'watch-catalog') {
      await tab.evaluate(`(${watchCatalogEntry})()`)
    } else if (kind === 'fling-catalog') {
      await flingOnCatalogEntry(tab, sleep)
    } else throw new Error(`${page.slug}: unknown step "${kind}"`)
  }
}

export async function verifyPage(tab, page) {
  if (!page.verify) return null
  const result = await tab.evaluate(`(${page.verify})(${HERO})`)
  if (page.expectedSnap !== undefined && result.snap !== page.expectedSnap) result.ok = false
  if (!result.ok) throw new Error(`${page.slug}: action verification failed ${JSON.stringify(result)}`)
  return result
}
