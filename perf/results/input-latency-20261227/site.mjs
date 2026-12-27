import assert from 'node:assert/strict'
import { launch, openTab, PHONE, DESKTOP, sleep } from '../../lib/cdp.mjs'
const url=process.argv[2]||'http://127.0.0.1:5173'
const browser=await launch()
try{
  for(const mobile of [false,true]){
    const errors=[]
    const tab=await openTab(browser,{
      phone:mobile?{...PHONE,dpr:2}:DESKTOP,
      inject:mobile?["localStorage.setItem('liquidglass-vue-language','zh-CN');localStorage.setItem('liquidglass-vue-theme','dark')"]:[],
    })
    const {send,on,evaluate}=tab
    on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.exception?.description??e.exceptionDetails.text))
    on('Runtime.consoleAPICalled',e=>{if(['error','warning'].includes(e.type))errors.push(e.args.map(a=>a.value??a.description))})
    async function wait(expr) {
      try{await tab.waitFor(expr,5500)}
      catch(e){
        console.log(errors,await evaluate(`[...document.querySelectorAll('form')].map(f=>[f.innerText,f.querySelector('input')?.outerHTML])`))
        throw e
      }
    }
    await send('Network.setBlockedURLs',{urls:['*v.akalan.dev*','*api.github.com*']})
    await tab.goto(url+'/components/input')
    await wait('document.querySelector(".docs-primary input[type=email]") && document.querySelector("#examples .demo-stage")')
    await wait('document.querySelector("#installation .code-token") && document.querySelector("#usage .code-token")')
    if(mobile)assert.equal(await evaluate('!!document.querySelector("#examples input[name=username]")'),false)
    if(process.argv.includes('--record')){
      assert.ok(await evaluate(`!performance.getEntriesByType('resource').some(r=>/syntax-highlight-|shellscript-|typescript-/.test(r.name))`))
    }
    await evaluate(`window.email=document.querySelector('.docs-primary input[type=email]')
      window.pill=f=>f.closest('.glass-input-field').lastElementChild.querySelector('span:last-child')
      window.description=f=>f.getAttribute('aria-describedby')?.split(' ').map(id=>document.getElementById(id)?.textContent).join('')
      window.ok=f=>f.form.querySelector('[role=status]')
      email.form.scrollIntoView({block:'center',behavior:'instant'})`)
    await sleep(600)
    assert.equal(await evaluate('document.documentElement.lang'),mobile?'zh-CN':'en')
    assert.equal(await evaluate('document.documentElement.classList.contains("dark")'),mobile)
    async function click(selector){
      const [x,y]=await evaluate(`(()=>{let b=document.querySelector('${selector}').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`)
      if(mobile){await tab.touch('touchStart',x,y);await sleep(50);await tab.touch('touchEnd')}
      else for(const type of ['mouseMoved','mousePressed','mouseReleased']) await send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1})
    }
    async function submit(field){
      if(mobile)await click((field==='email'?'.docs-primary':'#examples')+' button[type=submit]')
      else{
        await evaluate(field+'.focus()')
        for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:type==='keyDown'?'\r':''})
      }
    }
    const text=value=>send('Input.insertText',{text:value})
    const missing=mobile?'请输入邮箱':'Enter your email', mismatch=mobile?'邮箱格式有误':'Check the email format'
    await submit('email')
    await wait('pill(email)?.textContent==="'+missing+'" && document.activeElement===email')
    await text('me')
    await wait('pill(email)?.textContent==="'+mismatch+'" && description(email)==="'+mismatch+'"')
    await sleep(2450)
    await wait('!pill(email) && email.ariaInvalid==="true"')
    assert.equal(await evaluate('description(email)'),mismatch)
    await submit('email')
    await wait('pill(email)?.textContent==="'+mismatch+'"')
    await text('@example.com')
    await wait('!email.ariaInvalid && !pill(email)')
    await submit('email')
    await wait('ok(email)')
    if(mobile)await evaluate('document.querySelector("#examples .demo-stage").scrollIntoView({block:"center",behavior:"instant"})')
    else await evaluate('document.querySelector("#examples [role=tab]").focus()')
    await wait('document.querySelector("#examples input[name=username]")')
    await evaluate('window.user=document.querySelector("#examples input[name=username]");user.form.scrollIntoView({block:"center",behavior:"instant"})')
    await sleep(650)
    await submit('user')
    await wait('pill(user) && user.validity.valueMissing && document.activeElement===user')
    await text('al')
    await wait('user.validity.patternMismatch && pill(user)?.textContent.includes("16")')
    await text('ex')
    await wait('!pill(user) && user.value==="alex"')
    await submit('user')
    const taken=mobile?'该用户名已被占用':'That username is taken'
    await wait('description(user)==="'+taken+'" && pill(user)?.textContent==="'+taken+'"')
    await sleep(2350)
    assert.equal(await evaluate('pill(user)?.textContent'),taken)
    assert.ok(await evaluate(`(()=>{const r=pill(user).getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<user.form.querySelector('[type=submit]').getBoundingClientRect().top})()`))
    if(!mobile){
      const color=await evaluate('getComputedStyle(pill(user)).color')
      await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
      await click('button[aria-label="Switch to dark mode"]')
      await wait('document.documentElement.classList.contains("dark") && !document.documentElement.hasAttribute("data-sweep")')
      await wait('getComputedStyle(pill(user)).color!=='+JSON.stringify(color))
      assert.equal(await evaluate('getComputedStyle(pill(user)).color'),'rgb(255, 163, 172)')
      assert.equal(await evaluate('description(user)'),taken)
      await click('button[aria-label="Switch to light mode"]')
      await wait('!document.documentElement.classList.contains("dark") && !document.documentElement.hasAttribute("data-sweep")')
      await wait('getComputedStyle(pill(user)).color==='+JSON.stringify(color))
      await send('Emulation.setEmulatedMedia',{features:[]})
    }
    await evaluate('window.scrollTo({top:0,behavior:"instant"})')
    await sleep(200)
    assert.ok(await evaluate('user.isConnected && user.value==="alex"'))
    if(!mobile){
      await click('.header-language')
      await wait('document.querySelector(\'.language-menu [lang="zh-CN"]\')')
      await click('.language-menu [lang="zh-CN"]')
      await wait('description(user)==="该用户名已被占用" && pill(user)?.textContent==="该用户名已被占用" && user.value==="alex"')
    }
    await evaluate('user.form.scrollIntoView({block:"center",behavior:"instant"});user.focus();user.setSelectionRange(4,4)')
    await text('5')
    await wait('!pill(user) && user.value==="alex5" && !user.ariaInvalid')
    await submit('user')
    await wait('ok(user)')
    await evaluate(`document.querySelector('#examples [id$="-tab-code"]').click()`)
    await wait('document.querySelector("#examples code")?.textContent.includes("error-hide-after")')
    await wait('document.querySelector("#examples code .code-token")')
    assert.ok(await evaluate(`!document.querySelector('#examples code').textContent.includes('../locale') &&
      document.querySelector('#api').innerText.includes('errorMessages') &&
      document.querySelector('#changelog').innerText.includes('必填')`))
    await evaluate(`document.querySelector('#installation button[aria-pressed=false]').click()`)
    await wait('document.querySelector("#installation code")?.textContent.includes("pnpm add") && document.querySelector("#installation .code-token")')
    await tab.goto(url+'/components/input?direct=1#examples')
    await wait('document.querySelector("#examples input[name=username]") && window.scrollY>300')
    const loaded=new Promise(resolve=>{const off=on('Page.loadEventFired',()=>{off();resolve()})})
    await send('Page.reload',{ignoreCache:true})
    await loaded
    await wait('document.querySelector("#examples input[name=username]") && window.scrollY>300')
    assert.deepEqual(errors,[])
    console.log(mobile?'ZH dark touch':'EN desktop keyboard, live language change','validation, auto-hide, persistent errors, submit and docs OK')
    await tab.close()
  }
}finally{await browser.close()}
