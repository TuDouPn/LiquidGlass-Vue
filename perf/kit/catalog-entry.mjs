// Runs in the measured tab. Mark the real View Transition and the first scroll without changing the site.
export function watchCatalogEntry() {
  const times = {}
  const mark = (name) => {
    if (times[name] !== undefined) return
    times[name] = performance.mark(`kit:catalog-${name}`).startTime
  }
  const native = document.startViewTransition
  let ready
  window.__catalogEntry = {
    times,
    ready: new Promise((resolve) => { ready = resolve }),
    fling() {
      const fromScroll = window.scrollY
      this.fromScroll = fromScroll
      window.addEventListener('scroll', function scrolled() {
        if (window.scrollY <= fromScroll) return
        mark('first-scroll')
        window.removeEventListener('scroll', scrolled)
      }, { passive: true })
      mark('fling')
    },
  }
  window.addEventListener('pointerup', () => mark('release'), { once: true, capture: true, passive: true })
  if (!native) return void ready(false)

  document.startViewTransition = function (update) {
    document.startViewTransition = native
    mark('start')
    const transition = native.call(this, () => {
      mark('update-start')
      return update()
    })
    transition.updateCallbackDone.then(() => mark('updated'), () => {})
    transition.ready.then(() => {
      mark('ready')
      ready(true)
    }, () => ready(false))
    return transition
  }
}

export async function flingOnCatalogEntry(tab, sleep) {
  const viewport = await tab.evaluate(`(async () => {
    const entry = window.__catalogEntry
    const timeout = new Promise(resolve => setTimeout(() => resolve(false), 5000))
    if (!await Promise.race([entry.ready, timeout]) || !document.querySelector('.component-catalog')) {
      throw new Error('Catalog view transition did not start')
    }
    entry.fling()
    return { x: innerWidth * .02, bottom: innerHeight * .84, top: innerHeight * .22 }
  })()`)
  // Swipe along the page edge so the carousel does not take the gesture.
  await tab.touch('touchStart', viewport.x, viewport.bottom)
  const steps = 6
  for (let i = 1; i <= steps; i++) {
    await sleep(12)
    await tab.touch('touchMove', viewport.x, viewport.bottom + (viewport.top - viewport.bottom) * i / steps)
  }
  await tab.touch('touchEnd')
}

export const FIRST_SCROLL_WINDOW = 1500

export const catalogEntry = {
  slug: 'home-to-catalog',
  path: '/',
  settle: 5200,
  after: FIRST_SCROLL_WINDOW,
  steps: [
    ['watch-catalog'],
    ['drag', { sel: '.hero-entrance [role=slider]', page: true }, [0.12, 0.5], [0.92, 0.5], 24, 22],
    ['fling-catalog'],
  ],
  verify: () => {
    const { times, fromScroll } = window.__catalogEntry
    const scroll = Math.round(window.scrollY - fromScroll)
    const catalog = location.pathname === '/components' && !!document.querySelector('.component-catalog #catalog-title')
    const order = ['start', 'update-start', 'updated', 'ready', 'fling', 'first-scroll']
    // Reaching the end of the slider can start the transition before the finger lifts.
    const timed = times.release <= times.fling && order.every((name, i) => Number.isFinite(times[name]) && (!i || times[name] >= times[order[i - 1]]))
    return { ok: catalog && timed && scroll >= 300, catalog, scroll, times }
  },
}

export function catalogMeasures({ verification, dump }, lateThreshold) {
  const { times, scroll } = verification
  const frames = dump.wins.find((window) => window.name === 'motion').frames
  // A view transition can hold the screen from before release until the catalog is ready.
  // Count the portion of each gap inside the window, including gaps that cross its boundaries.
  const stats = (start, end) => {
    const gaps = frames.map((frame) => Math.min(end, frame.ts + frame.gap) - Math.max(start, frame.ts))
    return { max: Math.max(0, ...gaps), late: gaps.filter((gap) => gap > lateThreshold).length }
  }
  const beforeFling = stats(Math.min(times.release, times.start), times.fling)
  const afterFling = stats(times.fling, times.fling + FIRST_SCROLL_WINDOW)
  return {
    'catalog.releaseToReady': Math.max(0, times.ready - times.release),
    'catalog.transitionToReady': times.ready - times.start,
    'catalog.beforeUpdate': times['update-start'] - times.start,
    'catalog.updateWork': times.updated - times['update-start'],
    'catalog.readyToFling': times.fling - times.ready,
    'catalog.flingToScroll': times['first-scroll'] - times.fling,
    'catalog.beforeFlingGapMax': beforeFling.max,
    'catalog.beforeFlingLate': beforeFling.late,
    'catalog.afterFlingGapMax': afterFling.max,
    'catalog.afterFlingLate': afterFling.late,
    'catalog.scrollPx': scroll,
  }
}
