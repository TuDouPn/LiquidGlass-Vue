import './page.css'
export const kind=location.pathname.split('/').pop()
const root=document.querySelector('main')
root.className=kind
export const opts=['Day','Week','Month'].map(label=>({label,value:label}))
export const items=Array.from({length:kind.startsWith('select') ? Number(kind.slice(6)) : 0},(_,i)=>({label:'City '+(i+1),value:String(i+1)}))
window.record=[]
export const note=x=>{ window.record.push(x);return x }
export const start=kind==='input'?'':kind==='slider'?40:kind==='tabs'?'Week':kind==='bar'?'Day':kind.startsWith('select')?'1':true
export function effect(sweep,gather){
  const at={x:innerWidth/2,y:innerHeight/2}
  if(kind==='sweep'){
    const change=()=>{ document.body.style.backgroundColor='#fdc78b';note('changed') }
    window.started=sweep({at,from:'center',work:Promise.resolve(),change})
    if(!window.started)change()
  }else{
    const end=gather(at)
    window.started=!!end
    setTimeout(()=>{end?.();note('ended')},750)
  }
}
