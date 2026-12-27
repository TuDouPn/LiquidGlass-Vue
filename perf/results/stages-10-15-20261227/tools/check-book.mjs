// Offline reader verification on light, dark, wide and narrow layouts.
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'
import {launch,openTab,PHONE,DESKTOP} from '../../../lib/cdp.mjs'

const root=resolve(import.meta.dirname,'..')
const pilot=process.argv.includes('--draft')
const file=resolve(root,pilot?'../../out/night/book-preview.html':'report.html')
const out=resolve(root,pilot?'../../out/night/book-preview':'15/book-check')
assert.ok(existsSync(file))
mkdirSync(out,{recursive:true})
const results=[]
const browser=await launch()
async function exercise(){
  const q=s=>document.querySelector(s)
  const rows=s=>[...document.querySelectorAll(s)]
  const settle=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  const articles=rows('article')
  const anchors=rows('nav a')
  const errors=[]
  let tables=0,scrollable=0
  if(articles.length!==anchors.length)errors.push('Navigation missing')
  for(const a of anchors){
    a.click()
    await settle()
    const section=q(a.hash)
    const top=section.getBoundingClientRect().top
    if(location.hash!==a.hash||top<q('header').getBoundingClientRect().bottom-3||top>145||!a.matches('[aria-current]'))errors.push(a.hash+' '+top)
    if(!section.querySelector('h1')||section.innerText.length<200)errors.push('Empty '+a.hash)
    for(const table of section.querySelectorAll('table')){
      tables++
      const wrapper=table.parentElement
      if(wrapper.scrollWidth>wrapper.clientWidth+1){
        wrapper.scrollLeft=wrapper.scrollWidth
        if(wrapper.scrollLeft===0)errors.push('Table cannot scroll')
        wrapper.scrollLeft=0
        scrollable++
      }
    }
  }
  const broken=rows('a[href^="#"]').filter(a=>!document.getElementById(a.hash.slice(1)))
  if(broken.length)errors.push('Missing anchor')
  q('footer a').click()
  await settle()
  if(scrollY>2)errors.push('Return failed')
  const links=[...new Set(rows('a').filter(a=>a.protocol==='file:').map(a=>a.href))]
  return {width:innerWidth,body:document.documentElement.scrollWidth,tables,scrollable,chapters:articles.length,
    theme:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light',links,errors}
}
try{
  for(const [id,width,height,theme] of [['desktop',1366,900,'light'],['mobile',393,780,'dark'],['compact',320,660,'light'],['tablet',900,768,'dark']]){
    const phone=width<=500?{...PHONE,width,height,dpr:2}:{...DESKTOP,width,height,dpr:1}
    const tab=await openTab(browser,{phone})
    const row={id}
    const exceptions=[]
    tab.on('Runtime.exceptionThrown',e=>exceptions.push(e.exceptionDetails.text))
    try{
      await tab.send('Network.setBlockedURLs',{urls:['http://*','https://*']})
      await tab.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:theme}]})
      await tab.goto(pathToFileURL(file).href)
      const {links,...data}=await tab.evaluate('('+exercise+')()')
      Object.assign(row,data,{files:links.length,exceptions})
      assert.equal(data.width,width)
      assert.equal(data.theme,theme)
      assert.ok(data.body<=width+1)
      assert.ok(data.tables>=8)
      assert.ok(data.chapters>=(pilot?7:9))
      assert.deepEqual(exceptions,[])
      assert.deepEqual(data.errors,[])
      if(!pilot)assert.deepEqual(links.filter(url=>!existsSync(fileURLToPath(url))),[])
      row.ok=true
    }catch(e){
      row.failure=e.message.slice(0,280).replaceAll(root,'<root>')
      row.ok=false
      process.exitCode=1
    }finally{
      if(id==='desktop'||id==='mobile'){
        const shot=await tab.send('Page.captureScreenshot',{format:'png'})
        writeFileSync(join(out,id+'.png'),Buffer.from(shot.data,'base64'))
      }
      await tab.close()
      console.log(row.id,row.ok,row.failure||'')
      results.push(row)
      writeFileSync(join(out,'result.json'),JSON.stringify(results,null,2)+'\n')
    }
  }
}finally{await browser.close()}
