// End states of the standard website interactions. Only read DOM after the
// timing dump has been collected. Keep intermediate states in check-catalog.
import { HERO } from './pages.mjs'

function readOutcome(stage, slug) {
  const path = location.pathname
  const result = (ok, state) => ({ ok: !!ok, state, path, slug })
  const any = s => stage?.querySelector(s)
  const all = s => Array.from(stage?.querySelectorAll(s) ?? [])
  const text = s => any(s)?.textContent.trim()
  const attr = (s, name) => any(s)?.getAttribute(name)
  const status = text('[role=status]')
  if (slug === 'home') {
    const value = document.querySelector('[role=slider]')?.value
    return result((path === '/' && value === '0') || path === '/components', { value })
  }
  if (slug === 'components') return result(scrollY > 200, { scrollY })
  if (!stage) return result(false, { missing: true })
  const button = any('button')
  switch (slug) {
    case 'button': return result(button?.getAttribute('aria-pressed') === 'true', { label: text('button') })
    case 'action-button': {
      const phase = button?.dataset.state
      return result(['idle', 'success'].includes(phase), { phase, status })
    }
    case 'tabs': {
      const selected = text('[role=radio][aria-checked=true]')
      const counter = text('.glass-counter .sr-only')
      return result(selected?.includes('Day') && counter === '7.4', { selected, counter })
    }
    case 'badge': {
      const painted = any('[data-glass-marquee]')?.closest('[data-glass-host]')?.hasAttribute('data-glass-ready')
      return result(painted && text('strong') === 'December update', { painted })
    }
    case 'slide-to-confirm': {
      const message = text('p[aria-live]')
      return result(message === 'Alarm stopped', { message })
    }
    case 'card': {
      const cards = all('.sample-card').map(c => c.hasAttribute('data-glass-ready'))
      return result(cards.length === 2 && cards.every(Boolean), { cards })
    }
    case 'carousel': {
      const selected = attr('[role=tab][aria-selected=true]', 'data-carousel-page')
      return result(selected === '3', { selected })
    }
    case 'slider': {
      const value = any('[role=slider]')?.value
      const counter = text('.glass-counter .sr-only')
      return result(+value > 65 && value === counter, { value, counter })
    }
    case 'switch':
    case 'checkbox': {
      const checked = attr('[role=' + slug + ']', 'aria-checked')
      return result(checked === 'true', { checked })
    }
    case 'select': {
      const value = any('[name=delivery]')?.value
      const label = text('[role=combobox]')
      return result(value === 'express' && label?.includes('Next-day delivery'), { value, label })
    }
    case 'button-group': return result(status === 'Selected Report', { status })
    case 'dropdown-menu': return result(status === 'Selected Rename', { status })
    case 'dialog':
    case 'menu':
    case 'popover': {
      const expanded = button?.getAttribute('aria-expanded')
      const focus = document.activeElement === button
      const open = !!document.querySelector('[data-glass-popup]:not([hidden]), [role=dialog]:not([hidden])')
      return result(!open && expanded !== 'true' && focus, { expanded, open, focus })
    }
    case 'input': {
      const field = any('input[type=email]')
      return result(field?.value === 'me@', { value: field?.value })
    }
    case 'accordion': {
      const expanded = all('[role=listitem] button[aria-expanded]').map(el => el.getAttribute('aria-expanded'))
      return result(expanded.join() === 'false,true', { expanded })
    }
    case 'toast': {
      const toasts = Array.from(document.querySelectorAll('[data-glass-toast]'))
      return result(toasts.length > 0 && toasts.every(t => t.textContent.includes('Archived')), { count: toasts.length })
    }
    case 'date-reel': {
      const reels = all('[data-reel] [role=spinbutton]')
      const valid = reels.every(el => {
        const attr = s => el.getAttribute('aria-value' + s)
        return attr('now') != null && (!attr('min') || +attr('now') >= +attr('min')) && (!attr('max') || +attr('now') <= +attr('max'))
      })
      return result(reels.length === 5 && valid, { values: reels.map(e => e.getAttribute('aria-valuenow')) })
    }
    case 'sweep': {
      const message = text('strong[aria-live]')
      return result(message === 'Order confirmed', { message })
    }
    default: return result(false, { unknown: true })
  }
}

export const endStateExpression = page => page.verify ? null
  : '(' + readOutcome + ')(' + HERO + ',' + JSON.stringify(page.slug) + ')'
