// Compare the same three rich options, using a query supported by both builds.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { runOnce, measuresOf } from '../../kit/measure.mjs'
import { perform } from '../../kit/pages.mjs'
import { sleep } from '../../lib/cdp.mjs'
import { compare } from '../../kit/stats.mjs'

const out = process.argv[2]
mkdirSync(out, { recursive:true })
const page = {
  slug: 'select-rich', path: '/components/select', settle: 2200, after: 1200,
  async prepare(tab) {
    const trigger = '#examples [data-slot=select-trigger]'
    await tab.waitFor('document.querySelector("' + trigger + '")')
    await tab.evaluate('document.querySelector("' + trigger + '").scrollIntoView({block:"center",behavior:"instant"})')
    await sleep(450)
    await perform(tab, {steps:[['tap',{sel:trigger,page:true}]]})
    await tab.waitFor('document.querySelectorAll("[role=option]:not([hidden])").length===3')
    await sleep(1200)
    await tab.evaluate(`(() => {
      const field = document.querySelector('[data-glass-popup] input')
      field.focus()
      document.addEventListener('pointerdown', () => {
        window.result = [field.value,...Array.from(document.querySelectorAll('[role=option]:not([hidden])'), el => el.ariaLabel)]
      }, {once:true, capture:true})
    })()`)
  },
  steps: [['type','light'], ['wait',450], ['tap',{sel:'[role=option]:not([hidden])',page:true}]],
  verify: () => {
    const trigger = document.querySelector('#examples [data-slot=select-trigger]')
    const text = trigger.textContent.trim()
    return { ok: text==='Light' && trigger.ariaExpanded==='false' && window.result?.join()==='light,Light',
      text, result:window.result }
  },
}
const runs = { a:[], b:[] }
for (let round=0;round<4;round++) {
  for (const side of round%2 ? ['b','a'] : ['a','b']) {
    const run = await runOnce({url:'http://127.0.0.1:'+(side==='a'?5221:5222), page, dpr:2, cpu:6, idleMs:650})
    const metrics = measuresOf(run)
    const inputs = run.dump.wins.find(w => w.name==='motion').inputs
    assert.equal(inputs.filter(i=>i.type==='input').length,5)
    assert.deepEqual(run.dump.viewport.inner,[393,780])
    assert.ok(!run.dump.hidden && run.verification.ok)
    assert.deepEqual(run.errors,[])
    assert.deepEqual(run.log,[])
    runs[side].push(metrics)
    writeFileSync(join(out,side+round+'.json'), JSON.stringify({...run,measures:metrics}))
    console.log(round,side,run.verification,metrics['input.toFrame'])
  }
}
writeFileSync(join(out,'ab.json'),JSON.stringify(compare(runs.a,runs.b),null,2)+'\n')
