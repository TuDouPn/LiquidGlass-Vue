// Validate every selection and locally stored representative.
import {fileURLToPath,pathToFileURL} from 'node:url'
import {join,resolve} from 'node:path'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {PHONE,DESKTOP,launch,openTab} from '../../../lib/cdp.mjs'
const root=join(import.meta.dirname,'../15')
const draft=process.argv.includes('--draft')
const output=draft?resolve('perf/out/night/atlas-preview'):join(root,'atlas-check')
const target=join(root,draft?'atlas-preview.html':'visual.html')
assert.ok(existsSync(target))
mkdirSync(output,{recursive:true})
async function inspect(){
  const get=k=>document.getElementById(k)
  const links=new Set()
  const rows=()=>[...get('scenes').querySelectorAll('button')]
  const select=(id,value)=>{get(id).value=value;get(id).dispatchEvent(new Event('change'))}
  const files=new Set()
  let scenes=0,sets=0,largest=0,checked=0
  for(const opt of get('selection').options){
    sets++
    select('selection',opt.value)
    let n=Infinity
    for(const mode of ['all','changes','repeat']){
      select('filter',mode)
      const page=rows()
      if(page.length>n||get('focus').hidden!==(page.length===0))throw Error('Filter issue')
      if(mode==='all')scenes+=page.length
      n=page.length
      for(const btn of page){
        btn.click()
        if(btn.getAttribute('aria-pressed')!=='true'||btn.firstChild.textContent!==get('title').textContent)throw Error('Selection mismatch')
        if(!btn.querySelector('canvas').width||/NaN|undefined/.test(get('facts').textContent))throw Error('Data issue')
        for(const img of document.images){
          await img.decode()
          if(img.naturalWidth!==786||img.naturalHeight!==1560)throw Error('Image dimensions '+img.naturalWidth+'x'+img.naturalHeight)
          files.add(img.src)
        }
        for(const a of document.links)links.add(a.href)
        largest=Math.max(largest,document.documentElement.scrollWidth)
        checked++
      }
    }
  }
  select('selection',0)
  select('filter','all')
  scrollTo(0,0)
  return {scenes,sets,checked,images:files.size,largest,width:innerWidth,links:[...links]}
}
const browser=await launch()
const report=[]
try{
  for(const [id,phone] of Object.entries({desktop:{...DESKTOP,width:1366,height:900,dpr:1},mobile:{...PHONE,width:393,height:780,dpr:2}})){
    const tab=await openTab(browser,{phone})
    const row={id,errors:[]}
    tab.on('Runtime.exceptionThrown',e=>row.errors.push(e.exceptionDetails.text))
    try{
      await tab.send('Network.setBlockedURLs',{urls:['http://*','https://*']})
      await tab.goto(pathToFileURL(target).href)
      const {links,...data}=await tab.evaluate('('+inspect+')()')
      Object.assign(row,data,{links:links.length})
      assert.equal(data.width,phone.width)
      assert.ok(data.largest<=data.width+1)
      assert.equal(data.scenes,draft?2:74)
      if(!draft)assert.deepEqual(links.filter(l=>!existsSync(fileURLToPath(l))),[])
      assert.deepEqual(row.errors,[])
      row.ok=true
    }catch(e){row.failure=e.message.slice(0,190);row.ok=false;process.exitCode=1}
    finally{
      const shot=await tab.send('Page.captureScreenshot',{format:'png'})
      writeFileSync(join(output,id+'.png'),Buffer.from(shot.data,'base64'))
      report.push(row)
      await tab.close()
      console.log(row)
      writeFileSync(join(output,'result.json'),JSON.stringify(report,null,2)+'\n')
    }
  }
}finally{await browser.close()}
