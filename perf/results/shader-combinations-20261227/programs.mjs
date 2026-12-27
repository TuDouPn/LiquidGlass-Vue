import {launch,openTab,PHONE,sleep} from '../../lib/cdp.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {pageOf,perform,centre} from '../../kit/pages.mjs'
function probe(){
 const proto=WebGL2RenderingContext.prototype, set=proto.shaderSource, attach=proto.attachShader, link=proto.linkProgram, use=proto.useProgram, draw=proto.drawArrays
 const sources=new WeakMap(), programs=new WeakMap(), active=new WeakMap(), contexts=new Set()
 const rows=[]
 proto.shaderSource=function(sh,s){
   if(s.includes('uBlobShape'))sources.set(sh,(s.split('precision highp float;')[0].match(/#define \w+/g)||[]).map(x=>x.slice(8)).join('+')||'plain')
   return set.call(this,sh,s)
 }
 proto.attachShader=function(p,sh){
   if(sources.has(sh))programs.set(p,{parts:sources.get(sh),draws:0})
   return attach.call(this,p,sh)
 }
 proto.linkProgram=function(p){
   const row=programs.get(p)
   if(row){rows.push(row);contexts.add(this)}
   return link.call(this,p)
 }
 proto.useProgram=function(p){active.set(this,programs.get(p));return use.call(this,p)}
 proto.drawArrays=function(...args){
   const r=active.get(this)
   if(r)r.draws++
   return draw.apply(this,args)
 }
 window.report=()=>({rows,gl:[...contexts].map(gl=>gl.isContextLost()?-1:gl.getError())})
}
const [side,...pages]=process.argv.slice(2)
const result={}
for(const id of pages){
 const browser=await launch()
 try{
 const page=pageOf(id)
 const tab=await openTab(browser,{phone:{...PHONE,dpr:2},inject:['('+probe+')()']})
 const errors=[]
 tab.on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.text))
 tab.on('Runtime.consoleAPICalled',e=>{if(/warning|error/.test(e.type))errors.push(e.args.map(a=>a.value))})
 await tab.send('Network.setBlockedURLs',{urls:['*v.akalan.dev*','*api.github.com*','*api.open-meteo.com*']})
 await tab.goto('http://127.0.0.1:'+(side==='a'?5221:5222)+page.path)
 if(!['home','components'].includes(id))await centre(tab)
 await sleep(2500)
 const initial=await tab.evaluate('report()')
 await perform(tab,page)
 await sleep(1800)
 const end=await tab.evaluate('report()')
 console.log(id,initial.rows.map(r=>r.parts),end.rows)
 result[id]={initial,end,errors}
 writeFileSync(new URL('programs-'+side+'.json',import.meta.url),JSON.stringify(result,null,2)+'\n')
 assert.ok(end.gl.length && end.gl.every(v=>v===0))
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
