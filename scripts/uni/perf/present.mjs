// Optional Android presentation measurements. Read just the app surface. No
// reset of global frame statistics or device refresh-rate overrides.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
const exec = promisify(execFile)

export async function presentation(send) {
  const serial = process.env.ANDROID_SERIAL
  if (!serial) return null
  const adb = async (...args) => (await exec('adb', ['-s',serial,'shell','dumpsys','SurfaceFlinger',...args],
    { windowsHide:true,timeout:4000 })).stdout
  const layers = (await adb('--list')).split(/\r?\n/)
    .filter(s=>/^io\.dcloud\.HBuilder\/io\.dcloud\.PandoraEntryActivity#\d+$/.test(s))
  if (layers.length !== 1) throw Error('Expected one HBuilder standard base surface')
  await send('Performance.enable')
  const {metrics} = await send('Performance.getMetrics')
  const origin = metrics.find(m=>m.name==='NavigationStart').value * 1000
  const sample = async () => {
    const lines = (await adb('--latency',layers[0])).trim().split(/\r?\n/)
    const period = Number(lines[0])
    if (!period || !lines.includes(layers[0])) throw Error('Surface unavailable')
    // AOSP FrameTracker::dumpStats: desiredPresent, actualPresent, frameReady.
    const times = lines.filter(l=>/^\d+\s+\d+\s+\d+/.test(l)).map(l=>Number(l.split(/\s+/)[1]))
      .filter(t=>t>0 && t<Number.MAX_SAFE_INTEGER).map(t=>t/1e6-origin)
    return {period,times}
  }
  return () => {
    // The ring is only 128 frames deep. Keep overlapping reads on 120 Hz panels.
    const polls = []
    const read = () => polls.push(sample().catch(error=>({error})))
    const timer = setInterval(read,400).unref()
    return async (start,ms=800) => {
      clearInterval(timer)
      read()
      const samples = await Promise.all(polls)
      for (const s of samples) if (s.error) throw s.error
      const all = [...new Set(samples.flatMap(s=>s.times))].sort((a,b)=>a-b)
      if (!start || !all.length || all[0]>start || all.at(-1)<start-100) throw Error('Surface and input clocks do not overlap')
      const frames = all.filter(t=>t>=start && t<start+ms).map(t=>Math.round((t-start)*10)/10)
      const gaps = frames.slice(1).map((t,i)=>t-frames[i])
      const hz = [...new Set(samples.map(s=>Math.round(1e9/s.period)))]
      return {hz,ms,frames,fps:frames.length*1000/ms,gap:Math.round(Math.max(0,...gaps))}
    }
  }
}
