// Production-site behaviour checks. Reuse the kit's touch/keyboard gestures, then
// inspect the visible sample, the accessibility state and any teleported content.
// Example: node perf/kit/check-catalog.mjs --url http://127.0.0.1:5222 --pages all --out perf/out/catalog-check/light
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { PHONE, launch, openTab, needWebSocket, sleep } from '../lib/cdp.mjs'
import { PAGES, pagesOf, perform, centre, verifyPage } from './pages.mjs'
import { PROBE } from './measure.mjs'

const { values } = parseArgs({ options: {
  url: { type: 'string', default: 'http://127.0.0.1:5222' },
  pages: { type: 'string', default: 'all' },
  out: { type: 'string' }, theme: { type: 'string', default: 'light' }
} })
const { theme } = values
if (!['light', 'dark'].includes(theme)) throw new Error('Expected --theme light or dark')
const url = values.url.replace(/\/+$/, '')
if (!/^https?:$/.test(new URL(url).protocol)) throw new Error('Expected --url http(s)://host:port')
const out = resolve(values.out ?? 'perf/out/catalog-check/' + theme)
const sheets = ['sheet-open', 'sheet-drag', 'sheet-close']
const all = [...PAGES.filter(p => p.path.startsWith('/en/components/')).map(p => p.slug), 'tab-bar', 'swipe-list', 'thinking-orbs', ...sheets]
const requested = values.pages.split(',').map(s => s.trim()).flatMap(s => s === 'all' ? all : s === 'sheet' ? sheets : [s])
if (requested.some(slug => !all.includes(slug))) throw new Error('Choose --pages all, sheet or a comma-separated subset of ' + all.join(','))
const pages = pagesOf([...new Set(requested)].join(','))
const phone = { ...PHONE, width: 393, height: 780, cpu: 6, dpr: 2 }
const blocked = ['*v.akalan.dev*', '*api.github.com*', '*api.open-meteo.com*']
const limitations = {
  '*': 'Checks DOM outcomes, accessibility attributes, visible geometry and GL errors. It cannot prove exact colour, optical effects, easing, frame pacing or screen-reader speech. Use separate frame comparisons.',
  badge: 'Static example. Check the accessible text and the animated canvas signal. Individual marquee glyphs require a visual comparison.',
  card: 'Static example. The external forecast is blocked intentionally to check the offline state. Live weather is outside this check.',
  'thinking-orbs': 'Sample the changing 2D canvas and selected label, without prescribing particle coordinates.',
  toast: 'Check stack creation and automatic expiry. Gather optics need a visual comparison.',
  sweep: 'Observe the simulated transaction and visible order state. A successful effect and its fallback both end there.',
  sheet: 'The play queue is inspected without audio playback.'
}

// Installed in each fresh tab only after the main example has mounted.
function install(slug) {
  const host = document.querySelector('.docs-primary .demo-stage')
  if (!host) throw new Error('Main example missing')
  const one = (sel, root = host) => root?.querySelector(sel)
  const many = (sel, root = host) => Array.from(root?.querySelectorAll(sel) ?? [])
  const attr = (el, name) => el?.getAttribute(name) ?? null
  const txt = el => (el?.textContent ?? '').replace(/\s+/g, ' ').trim()
  const shown = el => {
    if (!el?.getClientRects().length || el.closest('[hidden]')) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth
      && el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  }
  const current = sel => many(sel, document).find(shown)
  const states = []
  const action = one('button[data-state]')
  if (action && (slug === 'action-button' || slug === 'sweep')) {
    const record = () => states.push({ phase: action.dataset.state, busy: attr(action, 'aria-busy'),
      disabled: attr(action, 'aria-disabled'), announcement: txt(one('[role=status]', action)), t: Math.round(performance.now()) })
    record()
    new MutationObserver(record).observe(action, { attributes: true, attributeFilter: ['data-state'] })
  }

  // A small checksum of already-initialised, visible 2D canvases. Never request
  // a context on placeholders or GL surfaces. No readbacks in timing runs.
  const scratch = document.createElement('canvas')
  const sample2D = canvas => {
    if (!shown(canvas) || !canvas.width || !canvas.height) return null
    const { width: w, height: h } = canvas
    scratch.width = w
    scratch.height = h
    const ctx = scratch.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(canvas, 0, 0)
    const { data } = ctx.getImageData(0, 0, w, h)
    let opaque = 0, code = 2166136261
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3]) opaque++
      code = Math.imul(code ^ (data[i] | data[i+1] << 8 | data[i+2] << 16 | data[i+3] << 24), 16777619)
    }
    return { w, h, opaque, checksum: code >>> 0 }
  }
  window.__checkCatalog = () => {
    const active = document.activeElement
    const trigger = one(slug === 'select' ? '[data-slot=select-trigger]' : slug.startsWith('sheet-') ? '.album' : 'button')
    const input = one('input:not([type=hidden])')
    const panel = current(slug.startsWith('sheet-') ? '.glass-sheet' : slug === 'dialog' ? '[role=dialog]' : '[data-glass-popup]')
    const pressed = el => attr(el, 'aria-pressed')
    const checked = el => attr(el, 'aria-checked')
    const expanded = el => attr(el, 'aria-expanded')
    const status = txt(one('[role=status]'))
    const rect = host.getBoundingClientRect()
    const state = {
      t: Math.round(performance.now()), path: location.pathname, documentVisible: !document.hidden,
      width: innerWidth, height: innerHeight, dpr: devicePixelRatio, lang: document.documentElement.lang,
      dark: document.documentElement.classList.contains('dark'), inView: shown(host),
      stage: [rect.x, rect.y, rect.width, rect.height].map(Math.round), y: scrollY,
      overflow: [document.documentElement.style.overflow, document.body.style.overflow],
      focus: { tag: active?.tagName, role: attr(active, 'role'), label: attr(active, 'aria-label'), slot: attr(active, 'data-slot'),
        trigger: active === trigger, field: active === input, inside: !!panel?.contains(active) },
      ready: many('[data-glass-ready]').length, canvases: many('canvas').filter(c => c.width && c.height && shown(c)).length,
    }
    const result = fields => Object.assign(state, fields)
    switch (slug) {
      case 'button': return result({ pressed: pressed(trigger), label: txt(trigger) })
      case 'action-button': case 'sweep': return result({
        phase: action.dataset.state, states: states.slice(), status, message: txt(one('strong[aria-live]'))
      })
      case 'tabs': case 'radio': {
        const radios = many('[role=radio]')
        return result({ checked: radios.map(checked), labels: radios.map(txt),
          counter: txt(one('.glass-counter .sr-only')), selected: radios.filter(r => checked(r) === 'true').map(txt) })
      }
      case 'badge': {
        const badge = one('[data-glass-marquee]')?.closest('[data-glass-host]')
        return result({ title: txt(one('strong')), newLabel: txt(one('.sr-only', badge)),
          painted: badge?.hasAttribute('data-glass-ready'), sample: sample2D(one('canvas', badge)) })
      }
      case 'card': {
        const cards = many('.sample-card')
        return result({ headings: cards.map(c => txt(one('strong', c))), cards: cards.map(shown),
          glass: cards.map(c => c.hasAttribute('data-glass-ready')), weather: txt(one('.weather [role=status]')),
          source: attr(one('.weather-source'), 'href'), schedule: many('.schedule li').map(txt) })
      }
      case 'slide-to-confirm': return result({
        value: attr(one('[role=slider]'), 'aria-valuenow'), message: txt(one('p[aria-live]')),
        phase: one('[data-glass-value]')?.dataset.state, label: attr(one('[role=slider]'), 'aria-valuetext')
      })
      case 'carousel': return result({ selected: many('[role=tab][aria-selected=true]').map(el => Number(el.dataset.carouselPage)),
        slides: many('.glass-carousel-item[data-active] .color-slide').map(txt),
        count: many('[role=tab]').length })
      case 'slider': {
        const range = one('[role=slider]')
        return result({ value: range?.value, spoken: attr(range, 'aria-valuetext'), counter: txt(one('.glass-counter .sr-only')),
          native: range?.type, min: range?.min, max: range?.max })
      }
      case 'switch': case 'checkbox': {
        const control = one('[role=' + slug + ']')
        return result({ checked: checked(control), enabled: !control?.disabled, label: txt(one('label')),
          fallback: !!one('span[aria-hidden]', control), canvas: shown(one('canvas', control)) })
      }
      case 'button-group': return result({ status })
      case 'select': case 'menu': case 'dropdown-menu': case 'popover': case 'dialog':
        return result({ open: !!panel, expanded: expanded(trigger), trigger: txt(trigger), status, panel: txt(panel).slice(0, 320),
          items: panel ? many('[role=option],[role=menuitem],button', panel).filter(shown).map(txt) : [],
          role: attr(panel, 'role'), hasCanvas: !!panel && many('canvas', panel).some(c => shown(c) && c.width && c.height) })
      case 'search': case 'input': {
        const field = one(slug === 'input' ? 'input[type=email]' : 'input[role=combobox]')
        return result({ value: field?.value, focused: field === active, valid: field?.validity.valid,
          expanded: expanded(field), options: many('[role=option]').filter(shown).map(el => attr(el, 'aria-label') || txt(el)), status })
      }
      case 'accordion': return result({
        expanded: many('[role=listitem] button[aria-expanded]').map(expanded),
        answers: many('[data-glass-accordion-panel]').filter(shown).map(txt)
      })
      case 'toast': {
        const stack = many('[data-glass-toast]:not([data-ending-style])', document)
        return result({ messages: stack.map(txt), visible: stack.filter(shown).length,
          total: many('[data-glass-toast]', document).length })
      }
      case 'date-reel': {
        const columns = many('[data-reel]')
        return result({ reels: columns.map(col => {
          const segment = one('[role=spinbutton]', col)
          return { type: col.dataset.reel, value: attr(segment,'aria-valuenow'), min: attr(segment,'aria-valuemin'),
            max: attr(segment,'aria-valuemax'), spoken: attr(segment,'aria-valuetext'), window: shown(one('[data-reel-window]', col)) }
        }) })
      }
      case 'tab-bar': {
        const nav = one('.glass-tab-bar')
        const list = one('.songs')
        return result({ selected: many('[aria-current=page]', nav).map(el => attr(el, 'aria-label')),
          heading: txt(one('.music h3')), songs: many('.song strong', list).map(txt), scrollTop: list.scrollTop,
          mode: nav?.dataset.mode, compact: nav?.hasAttribute('data-compact'), searching: pressed(one('.bar-search', nav)),
          search: one('.music input')?.value ?? null, searchFocus: active === one('.music input') })
      }
      case 'thinking-orbs': return result({
        selected: many('.orb-options [aria-pressed=true]').map(el =>
          [...el.childNodes].filter(n => n.nodeType === Node.TEXT_NODE).map(txt).join('').trim()),
        total: many('.orb-options button').length,
        label: txt(one('.glass-thinking-pill[role=status]')), sample: sample2D(one('.glass-thinking-pill .glass-thinking-particles'))
      })
      case 'swipe-list': return result({ status, rows: many('.glass-swipe-row').map(row => {
        const actions = one('.glass-swipe-actions', row)
        return { title: txt(one('strong', row)), expanded: expanded(one('.glass-swipe-toggle', row)),
          open: row.hasAttribute('data-open'), inert: actions?.inert, hidden: attr(actions, 'aria-hidden'),
          actions: many('.glass-swipe-action', row).filter(shown).map(txt) }
      }) })
      case 'sheet-open': case 'sheet-drag': case 'sheet-close': return result({
        open: !!panel, expanded: expanded(trigger), snap: Number(panel?.dataset.snapPoint) || null, role: attr(panel, 'role'),
        readyPanel: !!panel?.querySelector('.glass-sheet-surface[data-glass-ready]'),
        queue: panel?.querySelectorAll('.queue button').length ?? 0,
        current: txt(panel?.querySelector('.transport strong')),
        picked: txt(panel?.querySelector('.queue button[aria-pressed=true]')),
        heightPx: panel?.querySelector('.glass-sheet-frame')?.getBoundingClientRect().height ?? null
      })
      default: throw new Error('No state reader for ' + slug)
    }
  }
}

const is = (actual, expected) => JSON.stringify(actual) === JSON.stringify(expected)
const tap = (sel, other = {}) => ['tap', { sel, ...other }]
const pressedOnce = (s, label) => is(s.states.map(v => v.phase), ['idle', 'pending', 'success'])
  && s.states[1].busy === 'true' && s.states[1].disabled === 'true' && s.states[2].busy === 'false'
  && s.states[2].announcement === label

async function exercise(tab, page, report) {
  const { slug, steps } = page
  const run = async actions => {
    report.steps.push(...actions)
    await perform(tab, { slug, steps: actions })
  }
  const check = async (label, predicate, timeout = 4000) => {
    const stop = Date.now() + timeout
    let state
    for (;;) {
      state = await tab.evaluate('window.__checkCatalog()')
      if (predicate(state)) {
        report.checks.push({ label, ok: true, state })
        return state
      }
      if (Date.now() >= stop) break
      await sleep(120)
    }
    report.checks.push({ label, ok: false, state })
    throw new Error('Failed checkpoint: ' + label)
  }
  const initial = await check('Main preview mounted at the correct URL, locale, theme and viewport', s =>
    s.inView && s.path === page.path && s.lang === 'en' && s.dark === (theme === 'dark')
      && s.documentVisible && s.width === phone.width && s.height === phone.height && s.dpr === phone.dpr)
  const restored = s => is(s.overflow, initial.overflow) && Math.abs(s.y - initial.y) <= 2
  const done = async () => {
    await sleep(page.after)
    report.kit = await verifyPage(tab, page)
  }
  const entire = async () => { await run(steps); await done() }
  // Keep the original pause before observing the intermediate state. These are
  // separate from timing runs. No JS dispatch of synthetic component actions.
  const first = () => run(steps.slice(0, 2))
  const second = async () => { await run(steps.slice(2)); await done() }
  const radioChoice = (s, n, len) => s.checked.length === len && s.checked.every((v, i) => v === String(i === n))
  const tabChoice = (s, n, distance) => radioChoice(s, n, 4) && s.counter === distance

  switch (slug) {
    case 'button':
      await check('Play initially released', s => s.pressed === 'false' && s.label.includes('Play'))
      await entire()
      await check('Pause pressed', s => s.pressed === 'true' && s.label.includes('Pause'))
      await run(steps)
      await check('Second tap restores Play', s => s.pressed === 'false' && s.label.includes('Play'))
      break
    case 'action-button':
      await check('Initial idle state', s => s.phase === 'idle')
      await run(steps)
      await check('Exactly one pending and success transition with announcement', s => pressedOnce(s,'Deployed') && s.status === 'Deployed')
      await done()
      await check('Timer resets busy and disabled states', s => s.phase === 'idle' && s.states.at(-1).busy === 'false'
        && !s.states.at(-1).disabled && s.states.length === 4)
      break
    case 'sweep':
      await check('Ticket price before checkout', s => s.phase === 'idle' && s.message.includes('48.00'))
      await entire()
      await check('Checkout completes once and order is confirmed', s => pressedOnce(s,'Payment complete')
        && s.phase === 'success' && s.message === 'Order confirmed')
      break
    case 'tabs':
      await check('Week selected and distance 52.1', s => tabChoice(s, 1, '52.1'))
      await first()
      await check('Month selected and distance 218.3', s => tabChoice(s, 2, '218.3'))
      await second()
      await check('Day selected and distance 7.4', s => tabChoice(s, 0, '7.4'))
      break
    case 'badge': {
      const before = await check('New badge painted on December card', s => s.title === 'December update'
        && s.newLabel === 'New' && s.painted && s.sample?.opaque > 0)
      await entire()
      await check('Badge canvas continues updating', s => s.painted && s.sample?.opaque > 0 && s.sample.checksum !== before.sample.checksum)
      break
    }
    case 'card':
      await entire()
      await check('Two visible glass cards, offline weather and schedule', s => is(s.headings,['Luoyang','Schedule today'])
        && s.cards.every(Boolean) && s.glass.every(Boolean) && s.weather === 'Weather unavailable'
        && s.source === 'https://open-meteo.com/' && is(s.schedule,['10:00 Design review','14:30 Team meeting']))
      break
    case 'slide-to-confirm':
      await check('Alarm active, thumb at rest', s => s.message === 'Time to wake up' && s.value === '0' && s.phase === 'idle')
      await run(steps)
      await check('Drag confirms and announces success', s => s.message === 'Alarm stopped' && s.label === 'Stopped' && s.phase === 'success')
      await done()
      await check('Thumb resets, alarm stays stopped', s => s.message === 'Alarm stopped' && s.value === '0' && s.phase === 'idle')
      break
    case 'carousel':
      await check('Violet slide selected', s => s.count === 4 && is(s.selected, [2]) && s.slides.includes('Aurora violet'))
      await entire()
      await check('Swipe advances active slide and indicator', s => is(s.selected,[3]) && is(s.slides,['Sunset orange']))
      break
    case 'slider':
      await check('Native range and counter start at 40', s => s.native === 'range' && s.value === '40' && s.counter === '40')
      await entire()
      await check('Drag lands at 83 with matching value, accessible text and counter', s =>
        s.value === '83' && s.counter === s.value && s.spoken?.includes(s.value))
      break
    case 'switch': case 'checkbox': {
      const on = (s, value) => s.enabled && s.checked === String(value) && s.canvas && !s.fallback
      await check('Initially on, canvas mounted', s => on(s,true))
      await first()
      await check('First tap toggles off', s => on(s,false))
      await second()
      await check('Second tap toggles on', s => on(s,true))
      break
    }
    case 'radio':
      await check('High quality selected exclusively', s => radioChoice(s,1,3))
      await first()
      await check('Standard selected exclusively', s => radioChoice(s,0,3))
      await second()
      await check('Lossless selected exclusively', s => radioChoice(s,2,3))
      break
    case 'button-group':
      await check('No initial selection', s => !s.status)
      await first()
      await check('Archive selection announced', s => s.status === 'Selected Archive')
      await second()
      await check('Report selection announced', s => s.status === 'Selected Report')
      break
    case 'input':
      await check('Empty required email', s => s.value === '' && !s.valid)
      await first()
      await check('Email receives touch focus', s => s.focused)
      await second()
      await check('Partial email remains editable and invalid', s => s.focused && s.value === 'me@' && !s.valid && !s.status)
      await run([['type','x.test']])
      await check('Complete email becomes valid', s => s.focused && s.value === 'me@x.test' && s.valid)
      await run([tap('button[type=submit]')])
      await check('Demo form updates subscription status', s => s.status === 'Subscribed')
      break
    case 'search':
      await run([steps[0]])
      await check('Search input focused', s => s.focused && s.value === '')
      await run(steps.slice(1))
      await done()
      await check('Query exposes Calendar', s => s.focused && s.value === 'cal' && s.expanded === 'true'
        && s.options.some(opt => opt.includes('Calendar')))
      await run([tap('[role=option]')])
      await check('Choosing Calendar updates status and clears query', s => s.status === 'Selected Calendar'
        && s.value === '' && s.expanded !== 'true')
      break
    case 'select': case 'menu': case 'popover': case 'dropdown-menu': case 'dialog': {
      const hasExpanded = slug !== 'dialog'
      const content = {
        select: ['Standard delivery', 'Next-day delivery', 'Store pickup'],
        'dropdown-menu': ['Rename','Duplicate','Delete'], menu: ['Save to library','Move to','Delete'],
        popover: ['In one hour','Tomorrow morning'], dialog: ['Spring release','The preview of the new release starts soon.','Got it'],
      }[slug]
      await check('Initially closed', s => !s.open && (!hasExpanded || s.expanded === 'false')
        && (slug !== 'select' || s.trigger.includes('Choose delivery speed')))
      await first()
      await check('Visible panel has the expected choices or dialog copy', s => s.open && (!hasExpanded || s.expanded === 'true')
        && content.every(value => s.panel.includes(value))
        && (slug !== 'dialog' || (s.role === 'dialog' && s.focus.inside))
        && (slug !== 'select' || (s.items.length === 3 && s.items[1] === 'Next-day delivery')), 7500)
      await second()
      await check('Panel closed and page scroll lock released', s => !s.open && (!hasExpanded || s.expanded === 'false') && restored(s))
      if (slug === 'select') await check('Second option picked, focus returned to combobox', s =>
        s.trigger.includes('Next-day delivery') && s.focus.trigger)
      if (slug === 'dropdown-menu') await check('Rename selection announced', s => s.status === 'Selected Rename')
      if (slug === 'menu' || slug === 'popover') await check('Escape restores trigger focus without selecting', s => s.focus.trigger && !s.status)
      break
    }
    case 'accordion':
      await check('Both questions closed initially', s => is(s.expanded, ['false','false']))
      await first()
      await check('First answer visible', s => is(s.expanded,['true','false']) && s.answers.some(a => a.includes('three to five business days')))
      await second()
      await check('Opening the return answer collapses delivery', s => is(s.expanded,['false','true'])
        && s.answers.some(a => a.includes('Request a return or exchange')))
      break
    case 'toast': {
      const toast = (s,n) => s.messages.length === n && s.visible > 0 && s.messages.every(t =>
        t.includes('Archived') && t.includes('The message moved to the archive.'))
      await check('Empty toast stack', s => !s.total)
      await first()
      await check('First notification shown', s => toast(s,1))
      await run(steps.slice(2))
      await check('Second notification stacks with first', s => toast(s,2))
      await done()
      await check('Both notifications expire', s => !s.total, 10000)
      break
    }
    case 'date-reel': {
      const valid = s => s.reels.length === 5 && s.reels.every(r => r.window && r.value !== null
        && (r.min === null || +r.value >= +r.min) && (r.max === null || +r.value <= +r.max))
      const before = await check('Five visible date and time spinbuttons', valid)
      await entire()
      await check('Second reel value changed within bounds', s => valid(s) && s.reels[1].type === before.reels[1].type
        && s.reels[1].value !== before.reels[1].value && s.reels.find(r => r.type === 'minute')?.value % 5 === 0)
      break
    }
    case 'tab-bar': {
      await check('Library selected with eight songs', s => is(s.selected,['Library']) && s.heading === 'Library'
        && s.songs.length === 8 && !s.compact && s.mode === 'both')
      await run([['drag', { sel: '.songs' }, [0.4,0.62],[0.4,0.12],15,18]])
      await check('Inner list scroll compacts bar without scrolling page', s => s.scrollTop > 30 && s.compact
        && s.mode === 'icon' && Math.abs(s.y - initial.y) <= 2)
      await sleep(550)
      await entire()
      await check('Recent restores list to top in reverse order', s => is(s.selected,['Recent']) && s.heading === 'Recent'
        && is(s.songs,['Sunday','Silver Lining','Satellite','New Light','Palm Springs']) && !s.scrollTop && !s.compact)
      await run([tap('.bar-search')])
      await check('Search field takes focus', s => s.searching === 'true' && s.searchFocus && s.search === '')
      await run([['type','sun']])
      await check('Search narrows recent tracks', s => s.search === 'sun' && is(s.songs,['Sunday']))
      await run([['key','Escape']])
      await check('Escape clears search and restores recent tracks', s =>
        s.searching === 'false' && s.search === null && s.heading === 'Recent' && s.songs.length === 5)
      await run([['focus', { sel:'nav.glass-tab-bar [data-glass-option]', nth:1 }], ['key','ArrowRight']])
      await check('Right arrow focuses Liked without changing selection', s => s.focus.label === 'Liked' && is(s.selected,['Recent']))
      // Native buttons need the Enter keypress, not just a raw keydown.
      report.steps.push(['key','Enter'])
      const key = { key:'Enter', code:'Enter', windowsVirtualKeyCode:13, nativeVirtualKeyCode:13 }
      await tab.send('Input.dispatchKeyEvent',{ ...key, type:'keyDown', text:'\r', unmodifiedText:'\r' })
      await tab.send('Input.dispatchKeyEvent',{ ...key, type:'keyUp' })
      await check('Keyboard activates Liked', s => is(s.selected,['Liked']) && s.heading === 'Liked'
        && is(s.songs,['Blue Hour','Afterglow','Sunday']))
      break
    }
    case 'swipe-list':
      await check('Two closed rows, action lanes inert', s => s.rows.length === 2 && s.rows.every(r =>
        !r.open && r.inert && r.expanded === 'false' && r.hidden === 'true'))
      await entire()
      await check('Swipe reveals two actions on first row only', s => s.rows.length === 2 && s.rows[0].open
        && !s.rows[0].inert && s.rows[0].expanded === 'true' && s.rows[0].hidden !== 'true'
        && s.rows[0].actions.length === 2 && s.rows[0].actions[0].includes('Archive') && s.rows[0].actions[1].includes('Clear')
        && !s.rows[1].open && s.rows[1].inert)
      await run([tap('.glass-swipe-row[data-open] .glass-swipe-action')])
      await check('Archive removes first message and announces it', s => s.rows.length === 1
        && s.rows[0].title === 'New invitation' && !s.rows[0].open && s.rows[0].inert && s.status === 'Archived · Package delivered')
      break
    case 'thinking-orbs': {
      const before = await check('Thinking is the only selected phase', s => s.total === 9 && is(s.selected,['Thinking'])
        && s.label === 'Thinking…' && s.sample?.opaque > 0)
      await entire()
      const listening = await check('Listening selected and announced', s => is(s.selected,['Listening'])
        && s.label === 'Listening…' && s.sample?.opaque > 0 && s.sample.checksum !== before.sample.checksum)
      await sleep(210)
      await check('Particles still animate in Listening state', s => s.label === 'Listening…'
        && s.sample?.opaque > 0 && s.sample.checksum !== listening.sample.checksum)
      break
    }
    case 'sheet-open': case 'sheet-drag': case 'sheet-close': {
      const closed = s => !s.open && s.expanded === 'false' && restored(s)
      const at = (s, snap) => s.open && s.expanded === 'true' && s.snap === snap && s.readyPanel && s.queue === 7
        && s.current === 'Blue Hour' && s.picked.includes('Blue Hour') && Math.abs(s.heightPx - s.height * snap) < 1
      await check('Album closed before gesture', closed)
      if (page.prepare) {
        report.preparation = 'pages.mjs openSheet'
        await page.prepare(tab)
        await check('Queue open at 60% before next gesture', s => at(s,0.6))
      }
      await entire()
      if (slug === 'sheet-close') await check('Close removes sheet, restores scroll and collapses album', closed)
      else await check('Sheet settled with full queue at ' + page.expectedSnap * 100 + '%', s => at(s,page.expectedSnap))
      break
    }
    default: throw new Error('Missing assertions for ' + slug)
  }
}

async function runPage(browser, page) {
  const started = Date.now()
  const report = { slug: page.slug, url: url + page.path, theme, phone, blocked, startedAt: new Date(started).toISOString(),
    ok: false, steps: [], checks: [], console: [], gl: null, failures: [],
    scope: [limitations['*'], limitations[page.path.split('/').at(-1)]].filter(Boolean) }
  let tab
  const fail = error => report.failures.push(String(error?.message ?? error).slice(0,900))
  try {
    // This site reads its persisted theme before Vue starts. OS emulation alone
    // would still leave the application in light mode.
    const chooseTheme = 'try { localStorage.setItem("liquidglass-vue-theme",' + JSON.stringify(theme) + ') } catch {}'
    tab = await openTab(browser, { phone, theme, inject: [chooseTheme, PROBE] })
    tab.on('Log.entryAdded', ({ entry: e }) => {
      if (/warning|error/.test(e.level)) report.console.push({ level: e.level, source: e.source, text: e.text.slice(0,400), url: e.url })
    })
    tab.on('Runtime.consoleAPICalled', e => {
      if (/warning|error/.test(e.type)) report.console.push({ level: e.type, source: 'console',
        text: e.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0,400) })
    })
    tab.on('Runtime.exceptionThrown', ({ exceptionDetails: e }) =>
      report.console.push({ level: 'exception', source: 'runtime', text: (e.exception?.description ?? e.text).slice(0,900) }))
    await tab.send('Network.setBlockedURLs',{ urls: blocked })
    await tab.send('Log.enable')
    await tab.throttle(phone.cpu)
    let timer
    try {
      await Promise.race([tab.goto(report.url), new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Navigation timed out')), 40000)
      })])
    } finally { clearTimeout(timer) }
    await tab.waitFor('document.fonts.status === "loaded" && document.querySelector(".docs-primary .demo-stage")', 25000)
    await sleep(page.settle)
    await centre(tab)
    await sleep(900)
    await tab.evaluate('(' + install + ')(' + JSON.stringify(page.slug) + ')')
    await tab.evaluate('__kit.open("motion",true)')
    await exercise(tab, page, report)
  } catch (error) {
    fail(error)
    if (tab) report.last = await tab.evaluate('window.__checkCatalog?.()').catch(() => null)
  } finally {
    if (tab) {
      try {
        report.gl = await tab.evaluate('({ errors: __kit.glErrors(), contexts: __kit.live() })')
        if (report.gl.errors.length) fail('WebGL errors')
        if (report.gl.contexts.some(c => c.state === 'lost')) fail('WebGL context lost')
        if (!report.gl.contexts.some(c => c.state === 'live')) fail('No live WebGL context')
      } catch (error) { fail(error) }
      await tab.close().catch(fail)
    }
  }
  if (report.console.some(e => e.level !== 'warning')) fail('Console or runtime error')
  report.ok = !report.failures.length
  report.elapsedMs = Date.now() - started
  return report
}

needWebSocket()
mkdirSync(out, { recursive: true })
const save = (file, data) => writeFileSync(join(out,file), JSON.stringify(data,null,2) + '\n')
const browser = await launch()
try {
  const version = await browser.send('Browser.getVersion')
  const summary = { url, theme, phone, blocked, chrome: version.product, startedAt: new Date().toISOString(), limitations,
    requested: pages.map(p => p.slug), total: pages.length, components: new Set(pages.map(p => p.path)).size,
    passed: 0, failed: 0, warnings: 0, errors: 0, glErrors: 0, checkpoints: 0, complete: false, results: [] }
  for (const page of pages) {
    const report = await runPage(browser,page)
    const file = page.slug + '.json'
    save(file,report)
    const row = { slug: page.slug, file, ok: report.ok, failures: report.failures,
      passed: report.checks.filter(c => c.ok).length, checks: report.checks.length, elapsedMs: report.elapsedMs,
      errors: report.console.filter(e => e.level !== 'warning').length, warnings: report.console.filter(e => e.level === 'warning').length,
      glErrors: report.gl?.errors.length ?? null, lost: report.gl?.contexts.filter(c => c.state === 'lost').length ?? null }
    summary.results.push(row)
    summary[report.ok ? 'passed' : 'failed']++
    summary.checkpoints += row.passed
    summary.errors += row.errors
    summary.warnings += row.warnings
    summary.glErrors += row.glErrors ?? 0
    summary.complete = summary.results.length === summary.total
    save('summary.json',summary)
    console.log(report.ok ? 'PASS' : 'FAIL', page.slug, row.passed + '/' + row.checks,
      row.elapsedMs + 'ms', 'warnings=' + row.warnings, ...row.failures)
  }
  console.log('Passed', summary.passed + '/' + summary.total, 'scenarios across', summary.components,
    'components.', summary.checkpoints, 'checkpoints passed.', join(out,'summary.json'))
  if (summary.failed) process.exitCode = 1
} finally {
  await browser.close()
}
