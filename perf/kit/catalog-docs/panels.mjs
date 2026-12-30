// Signatures refer only to rendered example content, never site toolbar text.
// [selector, minimum, maximum, optional Chinese and English text or accessible labels]
export const signatures = {
  accordion:['[data-accordion-root]',1,1],
  'accordion-variants':['[data-accordion-root]',2,2],
  'action-button':['button',1,null,['部署到生产环境','Deploy to production']],
  'action-button-variants':['button',1,null,['发布更新','Publish update']],
  badge:['strong',1,null,['十二月更新','December update']],
  'badge-variants':['[data-glass-host]',6,null,['新功能','New feature']],
  button:['button[aria-pressed]',1],
  'button-variants':['dl dt',2],
  'button-group':['[role=toolbar]',2,null,['邮件操作','Email actions']],
  'button-group-variants':['[role=toolbar]',1,null,['纵向邮件操作','Vertical email actions']],
  card:['.card-scene',1],
  'card-variants':['.finish-card',2],
  carousel:['.carousel-sample',1],
  'carousel-variants':['.reel-sample',1],
  checkbox:['[role=checkbox],input[type=checkbox]',1,null,['记住此设备','Remember this device']],
  'checkbox-variants':['[role=checkbox],input[type=checkbox]',2,null,['接收产品更新','Receive product updates']],
  'date-reel':[':scope > .max-w-sm',1],
  'date-reel-variants':['button',1,null,['一小时后','In one hour']],
  dialog:['button',1,null,['春季发布','Spring release']],
  'dialog-variants':['button',2,null,['填写发布说明','Write release notes']],
  'dropdown-menu':['button',1,null,['选项','Options']],
  'dropdown-menu-variants':['button',2,null,['拉伸展开','Stretch to open']],
  'input-variants':['form input',1,null,['用户名','Username']],
  input:['form input[type=email]',1],
  menu:['button',1,null,['更多操作','More actions']],
  'menu-variants':['button',1,null,['视图','View']],
  'menu-sides':['button',4,null,['向上展开','Open above']],
  'menu-toolbar':['[role=toolbar]',1,null,['归档','Archive']],
  popover:['button',1,null,['提醒我','Remind me']],
  'popover-variants':['button',1,null,['标记颜色','Marker color']],
  radio:['[role=radiogroup]',1,null,['播放音质','Audio quality']],
  'radio-variants':['[role=radiogroup]',1,null,['循环播放','Repeat']],
  search:['input',1,null,['搜索应用和文件','Search apps and files']],
  'search-variants':['input',1,null,['分层检索','Search by category']],
  select:['[role=combobox]',1,null,['配送方式','Delivery method']],
  'select-uncontrolled':['[role=combobox]',1,null,['摘要频率','Digest frequency']],
  'select-variants':['[role=combobox]',1,null,['主题选项','Theme options']],
  sheet:['.album',1],
  'sheet-variants':['.sheet-settings',1],
  'slide-to-confirm':['[data-glass-value]',1,1],
  'slide-to-confirm-variants':['[data-glass-value]',2,2],
  slider:['[role=slider]',1,1],
  'slider-variants':['[role=slider]',2],
  'slider-counter':['.glass-counter',1,null,['切换距离','Switch distance']],
  sweep:['button',1,null,['周五 20:00','Friday 20:00']],
  'sweep-variants':['select option',2,null,['波浪起点','Wave origin']],
  'swipe-list':['.swipe-list-scene',1],
  'swipe-list-variants':['.exit-preview',1],
  switch:['[role=switch]',1,1],
  'switch-variants':['[role=switch]',2,2],
  'tab-bar':['.music .songs',1],
  'tab-bar-variants':['.glass-tab-bar',1,null,['主导航','Main navigation']],
  tabs:['[role=radio]',2,null,['距离统计周期','Distance period']],
  'tabs-variants':['[role=radio]',2,null,['编辑工具','Editing tools']],
  'thinking-orbs':['.orb-demo .glass-thinking-orbs',1],
  'thinking-orbs-variants':['.glass-thinking-orbs',3,3],
  toast:['button',1,null,['显示通知','Show notification']],
  'toast-variants':['button',2,null,['异步保存','Save asynchronously']],
}

export function instrument() {
  try {
    localStorage.setItem('liquidglass-vue-theme','light')
    performance.setResourceTimingBufferSize(3000)
  } catch {}
  const writes=[]
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
    writeText:async value=>{ writes.push(value) },
  }})
  const contexts = new Set()
  const context=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(type,...args){
    const ctx=context.call(this,type,...args)
    if(ctx&&/webgl/i.test(type))contexts.add(ctx)
    return ctx
  }
  const all=(root,sel)=>Array.from(root.querySelectorAll(sel))
  const panels=()=>all(document,'.docs-body .example-panel')
  const visible=e=>!!e?.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'
  const clean=s=>s?.replace(/\s+/g,' ').trim()
  const text=(root,sel)=>clean(root.querySelector(sel)?.textContent)
  const code=e=>e.querySelector('.example-code pre code')
  const samples=()=>panels().map(p=>p.querySelector('.demo-content'))
  const tab=(p,name)=>p.querySelector('.example-tabs [id$="-tab-'+name+'"]')
  const selected=(p,name)=>tab(p,name)?.getAttribute('aria-selected')==='true'
  const tag=(p,name)=>p.querySelector('[id$="-panel-'+name+'"]')
  const paired=(p,name)=>tab(p,name)?.getAttribute('aria-controls')===tag(p,name)?.id&&
    tag(p,name)?.getAttribute('aria-labelledby')===tab(p,name)?.id
  const lang=()=>document.documentElement.lang
  const tr=(zh,en)=>lang()==='en'?en:zh
  window.__docs={
    writes,
    state(){
      const root=document.documentElement
      return {
        url:location.pathname+location.hash,lang:root.lang,theme:root.classList.contains('dark')?'dark':'light',
        themeSaved:localStorage.getItem('liquidglass-vue-theme'),
        contextCount:contexts.size,
        title:document.title,heading:text(document,'h1'),component:text(document,'.page-head .component-name'),
      }
    },
    errors(){
      return [...contexts].flatMap((gl,index)=>{
        const errors=[]
        for(let n=0;n<12;n++){ const v=gl.getError();if(!v)break;errors.push(v) }
        return errors.length||gl.isContextLost()?[{index,errors,lost:gl.isContextLost()}]:[]
      })
    },
    assets(){
      return [...new Set(performance.getEntriesByType('resource').map(r=>new URL(r.name).pathname.split('/').at(-1)).filter(n=>n.endsWith('.js')))]
    },
    ready(n){return samples().length===n&&samples().every(e=>e?.childElementCount>0)},
    setTab(name){
      panels().forEach(p=>{if(!selected(p,name))tab(p,name).click()})
    },
    codeReady(n){
      return panels().length===n&&panels().every(p=>selected(p,'code')&&visible(tag(p,'code'))&&code(p)?.textContent.length>0)
    },
    previewReady(n){
      return panels().length===n&&panels().every(p=>selected(p,'preview')&&visible(tag(p,'preview'))&&p.querySelector('.demo-content')?.childElementCount)
    },
    previews(signatures){
      const ids=panels().flatMap(p=>['preview','code'].flatMap(name=>[tag(p,name)?.id,tab(p,name)?.id]))
      return panels().map((p,i)=>{
        const stage=tag(p,'preview')
        const content=stage.querySelector('.demo-content')
        const [selector,min,max,labels]=signatures[i]
        const targets=all(content,selector)
        const attributes=all(content,'[aria-label],[placeholder],[title]').map(el=>
          ['aria-label','placeholder','title'].map(key=>el.getAttribute(key)).join(' ')).join(' ')
        const visibleText=clean(content.textContent+' '+attributes)
        const label=labels?tr(...labels):null
        const matched=targets.length>=min&&(!max||targets.length<=max)&&(!label||visibleText.includes(label))
        const tabsOK=paired(p,'preview')&&paired(p,'code')&&ids.every(Boolean)&&new Set(ids).size===ids.length&&
          selected(p,'preview')&&!selected(p,'code')&&visible(stage)&&!visible(tag(p,'code'))&&
          clean(tab(p,'preview').textContent)===tr('预览','Preview')&&clean(tab(p,'code').textContent)===tr('代码','Code')
        const surface=all(p,'.example-surface [role=radio]')
        const quick=p.querySelector('.example-quick-switch [role=switch]')
        return {
          stage:stage.dataset.stage,primary:!!p.closest('.docs-primary'),
          heading:i?text(p.closest('.docs-example'),'h3')||null:p.closest('section').getAttribute('aria-label'),
          label:p.querySelector('.example-tabs').getAttribute('aria-label'),match:matched,selector,count:targets.length,
          translated:label,content:matched?undefined:visibleText.slice(0,440),tabsOK,
          surface:surface.length,active:clean(surface.find(e=>e.getAttribute('aria-checked')==='true')?.textContent),
          toggle:quick?.getAttribute('aria-checked')??null,
        }
      })
    },
    async copy(indices) {
      const result=[]
      for(const i of indices){
        const p=panels()[i]
        const box=tag(p,'code')
        const head=box.querySelector('.code-head button')
        const before=writes.length
        const displayed=code(p)?.textContent
        head?.click()
        await Promise.resolve()
        await Promise.resolve()
        result.push({index:i,displayed,copy:writes[before],count:writes.length-before,
          status:text(box,'.code-head [role=status]'),label:head?.getAttribute('aria-label'),
          correctTab:visible(box)&&!visible(tag(p,'preview'))&&paired(p,'code')&&selected(p,'code')&&visible(head),
          highlighted:!!box.querySelector('.code-token'),dependency:!!box.querySelector('.example-dependency')})
      }
      return result
    },
    controls(indices){
      for(const i of indices){
        const p=panels()[i]
        const radio=all(p,'.example-surface [role=radio]').find(e=>clean(e.textContent)===tr('液态','Liquid'))
        radio?.click()
        p.querySelector('.example-quick-switch [role=switch]')?.click()
      }
    },
    detail(){
      const block=document.querySelector('#changelog')
      const toc=document.querySelector('.docs-toc a[href$="#changelog"]')
      return {
        exists:!!block,heading:block&&text(block,'h2'),toc:toc?.getAttribute('href')??null,
        more:block?.querySelector('a.text-link')?.getAttribute('href')??null,
        entries:block?all(block,'.component-updates > li').map(row=>({
          date:row.querySelector('time')?.dateTime,title:text(row,'h3'),description:text(row,'p'),visible:visible(row),
        })):[],
      }
    },
    expand(){
      for(const node of all(document,'.release-changes details:not([open])'))node.querySelector('summary').click()
    },
    guide(){
      return {
        heading:text(document,'.changelog-title h1'),version:text(document,'.changelog-title .version'),
        closed:all(document,'.release-changes details:not([open])').length,
        expanded:all(document,'.release-changes details[open]').length,
        entries:all(document,'.timeline-entry .timeline-item').map(node=>({
          date:node.closest('.timeline-entry').querySelector('time')?.dateTime,
          title:text(node,'h2'),description:text(node,':scope > p')??null,
          links:all(node,':scope > a.text-link').map(link=>({path:link.getAttribute('href'),label:clean(link.textContent)})),
          groups:all(node,'.release-changes > *').map(group=>all(group,'ul > li').map(row=>({
            path:row.querySelector('a.component-link')?.getAttribute('href'),label:text(row,'.component-link'),
            title:text(row,'h3'),description:text(row,'p'),visible:visible(row),
          }))),
        })),
      }
    },
  }
}
