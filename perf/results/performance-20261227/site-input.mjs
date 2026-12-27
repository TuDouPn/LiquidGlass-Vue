// Same production page and actions on both sides, including the localized messages.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { runOnce, measuresOf, nameOf } from '../../kit/measure.mjs'
import { compare } from '../../kit/stats.mjs'
const out=process.argv[2]
const urls={a:'http://127.0.0.1:5221',b:'http://127.0.0.1:5222'}
const press=['tap',{sel:'button[type=submit]'}]
const focus=['focus',{sel:'input[type=email]'}]
const page={
  slug:'input',path:'/components/input',settle:2800,after:2450,
  async prepare(tab) {
    await tab.evaluate(`(()=>{
      const field=document.querySelector('.docs-primary input[type=email]')
      const overlay=field.closest('.glass-input-field').lastElementChild
      const checks=window.checks={flags:[],messages:[],pills:[],submitted:0}
      // Avoid a native tooltip intercepting the next tap on the older build.
      field.addEventListener('invalid',e=>{
        e.preventDefault()
        checks.flags.push(field.validity.valueMissing?'missing':field.validity.typeMismatch?'mismatch':'other')
        checks.messages.push(field.validationMessage)
      })
      new MutationObserver(()=>{
        const text=overlay.querySelector('span:last-child')?.textContent
        if(text && text!==checks.pills.at(-1))checks.pills.push(text)
      }).observe(overlay,{subtree:true,childList:true,characterData:true})
      field.form.addEventListener('submit',()=>checks.submitted++)
    })()`)
  },
  steps:[press,['wait',600],focus,['type','me'],['wait',460],press,['wait',620],focus,['type','@a.co'],['wait',550],press],
}
const extra=`(()=>{
  const field=document.querySelector('.docs-primary input[type=email]')
  const ok=field.value==='me@a.co' && field.validity.valid && !!field.form.querySelector('[role=status]') &&
    checks.submitted===1 && checks.flags.join()==='missing,mismatch' &&
    checks.pills.includes('Enter your email') && checks.pills.includes('Check the email format') && !field.ariaInvalid &&
    !field.closest('.glass-input-field').lastElementChild.querySelector('span')
  return {ok,checks,path:location.pathname,state:{value:field.value}}
})()`
const runs={a:[],b:[]}
for(const side of ['a','b'])mkdirSync(join(out,side),{recursive:true})
for(let round=0;round<4;round++) for(const side of round%2?['b','a']:['a','b']){
  const row=await runOnce({url:urls[side],page,extra,dpr:2,cpu:6})
  const measures=measuresOf(row)
  writeFileSync(join(out,side,nameOf(page,2,round)+'.json'),JSON.stringify({...row,measures}))
  console.log(round,side,JSON.stringify(row.extra),row.errors,row.log)
  if(!row.extra.ok) throw new Error('Validation sequence failed')
  runs[side].push(measures)
}
const result={'input@2x':compare(runs.a,runs.b)}
writeFileSync(join(out,'ab.json'),JSON.stringify({urls,rounds:4,result},null,2)+'\n')

