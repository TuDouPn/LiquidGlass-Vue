import { sweepPage, sweepFrom, warmSweep } from '../../../src/components/upstream/glass-sweep'
import { gatherPage } from '../../../src/components/upstream/glass-gather'

// The query override also lets perf:frames use /components/sweep for all three effects.
const scene = new URLSearchParams(location.search).get('scene') || location.pathname.split('/').pop()
const button = document.querySelector('button')
const stats = window.transitionStats = { calls: 0, changes: 0, accepted: 0 }
button.onclick = () => {
  stats.calls++
  const origin = sweepFrom(button, 'center')
  const change = () => {
    stats.changes++
    window.transitionProbe?.change()
    const alt = document.body.classList.toggle('alt')
    document.querySelector('h1').textContent = alt ? 'Confirmed' : 'Two tickets'
    button.textContent = alt ? 'Back' : 'Confirm'
  }
  window.transitionProbe?.start()
  const accepted = scene === 'gather'
    ? gatherPage(origin.at, { keep: button })
    : sweepPage({ ...origin, tune: { look: scene === 'band' ? 'band' : 'wave' }, work: Promise.resolve(), change })
  window.transitionProbe?.returned()
  if (accepted) stats.accepted++
  else if (scene !== 'gather') change()
}

if (scene === 'warm') {
  const stop = warmSweep(button, 'center')
  window.addEventListener('pagehide', stop, { once: true })
}
