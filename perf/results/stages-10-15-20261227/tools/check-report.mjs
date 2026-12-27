import assert from 'node:assert/strict'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {join,resolve} from 'node:path'
import {launch,openTab,PHONE,DESKTOP} from '../../../lib/cdp.mjs'

const root=join(import.meta.dirname,'..')
const [out=join(root,'15/report-check'),dashboard='index.html',panels='13/compare.html',...opts]=process.argv.slice(2)
const demo=opts.includes('--pilot')
const pages={performance:dashboard,gallery:'../overall-vue-090-react-404-20261226/visual/gallery.html',panels}
const results=[]
mkdirSync(out,{recursive:true})
const browser=await launch()
async function checkGallery(){
  const q=k=>document.querySelector(k)
  const seen=new Set()
  const add=async ()=>{
    for(const img of document.images){await img.decode();if(!img.naturalWidth)throw Error('Missing '+img.src);seen.add(img.src)}
  }
  const divider=q('input[type=range]')
  if(q('#surface')){
    for(const b of q('#component').querySelectorAll('button')){
      b.click()
      for(const p of q('#path').querySelectorAll('button')){
        p.click()
        for(const t of q('#surface').querySelectorAll('button')){
          if(t.hidden)continue
          t.click()
          if(q('#difference').textContent===''||q('#name').textContent!==b.textContent)throw Error('Bad scenario')
          await add()
        }
      }
    }
    q('#component [data-value=select]').click()
    q('#path [data-value=gl]').click()
    q('#surface [data-value=hybrid]').click()
    q('#left').click()
    if(divider.value!=='100')throw Error('Bad original view')
    q('#right').click()
    if(divider.value!=='0')throw Error('Bad candidate view')
    q('#both').click()
  }else{
    for(const b of document.querySelectorAll('nav button')){
      b.click()
      if(!q('#desc').textContent)throw Error('Missing description')
      await add()
    }
  }
  divider.value=38
  divider.dispatchEvent(new Event('input'))
  if(!document.querySelector('[style*="38%"]'))throw Error('Slider did not update')
  await add()
  return {images:seen.size}
}
function checkPerformance(){
  const $=id=>document.getElementById(id)
  const change=(id,val)=>{$(id).value=val;$(id).dispatchEvent(new Event('change'))}
  let tables=0,pairs=0
  const files=new Set()
  for(const s of $('series').options) {
    change('series',s.value)
    for(const f of $('metric').options){
      change('metric',f.value)
      change('judge','all')
      const count=$('list').rows.length
      tables++
      let found=0
      for(const k of ['gain','loss','same']){
        change('judge',k)
        for(const row of $('list').rows) {
          if(row.lastElementChild.textContent!==$('judge').selectedOptions[0].textContent) throw Error('Wrong verdict')
          found++
        }
      }
      if(found>count) throw Error('Duplicate page')
      change('judge','all')
      for(const row of $('list').rows){
        row.querySelector('button').click()
        if(!$('info').querySelector('h3').textContent.startsWith(row.dataset.page+' · '))throw Error('No selection')
        if($('info').querySelectorAll('tbody tr').length!==4)throw Error('Missing runs')
        if(/NaN|undefined/.test($('info').textContent))throw Error('Missing statistic')
        pairs+=4
      }
      for(const a of document.links)files.add(a.href)
    }
  }
  change('series',0);change('metric','load.firstGlass');change('judge','all')
  document.querySelector('[data-page=select] button')?.click()
  scrollTo(0,0)
  return {tables,pairs,files:[...files]}
}
try {
  for(const [name,relative] of Object.entries(pages))for(const [id,phone] of Object.entries({
    desktop:{...DESKTOP,width:1366,height:900,dpr:1},phone:{...PHONE,width:393,height:780,dpr:2}
  })){
    if(relative==='-')continue
    const file=resolve(root,relative)
    assert.ok(existsSync(file),file)
    const tab=await openTab(browser,{phone})
    const errors=[]
    tab.on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.text))
    tab.on('Runtime.consoleAPICalled',e=>{if(e.type==='error')errors.push(e.args.map(a=>a.value).join(' '))})
    const row={name,id,errors}
    try{
      await tab.send('Network.setBlockedURLs',{urls:['http://*','https://*']})
      await tab.goto(pathToFileURL(file).href)
      const script=name==='performance'?checkPerformance:checkGallery
      const {files,...detail}=await tab.evaluate('('+script+')()')
      if(name==='performance'){
        assert.ok(detail.tables>=30&&detail.pairs>=8)
        if(!demo)assert.ok(files.every(h=>h.startsWith('file:')&&existsSync(fileURLToPath(h))),files.join('\n'))
      }else if(name==='panels')assert.equal(detail.images,120)
      else assert.ok(detail.images>=14)
      const box=await tab.evaluate('({width:innerWidth,body:document.documentElement.scrollWidth})')
      Object.assign(row,detail,box)
      assert.equal(box.width,phone.width)
      assert.ok(box.body<=box.width+1)
      assert.deepEqual(errors,[])
      row.ok=true
    }catch(e){row.failure=String(e.message).slice(0,380);row.ok=false;process.exitCode=1}
    finally{
      const shot=await tab.send('Page.captureScreenshot',{format:'png'})
      writeFileSync(join(out,name+'-'+id+'.png'),Buffer.from(shot.data,'base64'))
      await tab.close()
      results.push(row)
      console.log(row)
      writeFileSync(join(out,'result.json'),JSON.stringify(results,null,2)+'\n')
    }
  }
}finally{await browser.close()}
