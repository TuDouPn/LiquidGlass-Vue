// One rehearsal per scenario, excluded from the timed comparison.
import {runOnce} from '../../../kit/measure.mjs'
import {pagesOf} from '../../../kit/pages.mjs'
import {endStateExpression} from '../../../kit/outcomes.mjs'
import {catalogEntry} from '../../../kit/catalog-entry.mjs'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const [out,scope='components,changelog,tab-bar,thinking-orbs,swipe-list,sheet-open,sheet-drag,sheet-close,home-to-catalog',sides='ab']=process.argv.slice(2)
const rows=[]
for(const page of pagesOf(scope,[catalogEntry])){
  for(const side of sides){
    const url='http://127.0.0.1:'+(side==='a'?5221:5222)
    const row={slug:page.slug,side}
    rows.push(row)
    let before
    try{
      const run=await runOnce({url,page:{...page,prepare:async tab=>{
        await page.prepare?.(tab)
        before=await tab.evaluate('scrollY')
      }}, extra:'({scroll:scrollY,canvases:document.querySelectorAll("canvas").length,path:location.pathname,outcome:'+
        (endStateExpression(page) ?? 'null')+'})'})
      const {dump,log,errors,verification,extra}=run
      Object.assign(row,{viewport:dump.viewport,log,errors,verification,extra,before,
        state:dump.contexts.map(c=>c.state),frames:dump.wins.find(w=>w.name==='motion').frames.length,
        inputs:dump.wins.find(w=>w.name==='motion').inputs.map(i=>i.type)})
      assert.ok(!log.length&&!errors.length&&!dump.hidden&&row.frames>0)
      if(page.verify)assert.ok(verification.ok)
      else assert.ok(extra.outcome?.ok,JSON.stringify(extra.outcome))
      if(page.slug==='components'||page.slug==='changelog')assert.ok(extra.scroll-before>200,'No scroll')
      row.ok=true
    }catch(e){
      row.error=String(e).slice(0,220)
      row.ok=false
      process.exitCode=1
    }
    console.log(row.slug,side,row.ok,row.state??[],row.extra?.canvases,row.before,row.extra?.scroll,row.error??'')
    writeFileSync(join(out,'summary.json'),JSON.stringify(rows,null,2)+'\n')
  }
}
