import {GlassCarousel,GlassCarouselSlides,GlassCarouselItem,GlassCarouselControls} from './react/src/components/liquid-glass/glass-carousel'
import {GlassInput,GlassInputError} from './react/src/components/liquid-glass/glass-input'
import {Field,FieldLabel} from '@ui-sdk/react/field'
import {useState} from 'react'
import {createRoot} from 'react-dom/client'
import {kind,opts,items,note,start,effect} from './shared'
import {RangeSlider} from './react/src/components/liquid-glass/controls/RangeSlider'
import {Switch} from './react/src/components/liquid-glass/controls/Switch'
import {Checkbox} from './react/src/components/liquid-glass/controls/Checkbox'
import {GlassTabs} from './react/src/components/liquid-glass/glass-tabs'
import {GlassSelect} from './react/src/components/liquid-glass/glass-select'
import {GlassButton} from './react/src/components/liquid-glass/glass-button'
import {GlassCard} from './react/src/components/liquid-glass/glass-card'
import {GlassTabBar} from './react/src/components/liquid-glass/glass-tab-bar'
import {sweepPage} from './react/src/components/liquid-glass/glass-sweep'
import {gatherPage} from './react/src/components/liquid-glass/glass-gather'
const bar=opts.map(o=>({...o,icon:<svg viewBox="0 0 24 24" width="28" height="28"><circle cx="12" cy="12" r="8" fill="currentColor"/></svg>}))
function App(){
 const [v,set]=useState(start), update=x=>set(note(x))
 if(kind==='input')return <form onSubmit={e=>{e.preventDefault();note('success')}}><Field><FieldLabel>Email</FieldLabel><GlassInput type="email" surface="hybrid" required value={v} onValueChange={update} className="w-full"/><GlassInputError match="valueMissing">Required</GlassInputError><GlassInputError match="typeMismatch">Invalid</GlassInputError></Field><button type="submit">Save</button></form>
 if(kind==='carousel')return <GlassCarousel aria-label="Gallery" slideSize="252px" defaultPage={2} loop interval={4200}><GlassCarouselSlides bend fade>{['#125690','#602495','#a63103','#008163'].map((color,i)=><GlassCarouselItem key={i}><div className="tile" style={{backgroundColor:color}}>Slide {i+1}</div></GlassCarouselItem>)}</GlassCarouselSlides><GlassCarouselControls/></GlassCarousel>
 if(kind==='slider')return <RangeSlider value={v} onChange={update} label="Brightness" showValue={false}/>
 if(kind==='switch')return <Switch checked={v} onChange={update} label="Notifications"/>
 if(kind==='many')return Array.from({length:10},(_,i)=><Switch key={i} checked={v} onChange={update} label="Notifications"/>)
 if(kind==='checkbox')return <Checkbox checked={v} onChange={update} label="Remember"/>
 if(kind==='tabs')return <GlassTabs surface="hybrid" value={v} onValueChange={update} options={opts} aria-label="Period"/>
 if(kind==='bar')return <GlassTabBar surface="hybrid" value={v} onValueChange={update} items={bar} aria-label="Period" style={{width:350}}/>
 if(kind.startsWith('select'))return <GlassSelect surface="hybrid" value={v} onValueChange={update} options={items} label="City"/>
 if(kind==='button')return <GlassButton surface="hybrid" size="lg" onClick={()=>note('clicked')}>Open</GlassButton>
 if(kind==='cards')return Array.from({length:24},(_,i)=><GlassCard surface="hybrid" key={i}>Card {i+1}</GlassCard>)
 return <button onClick={()=>effect(sweepPage,gatherPage)}>Run</button>
}
createRoot(document.querySelector('main')).render(<App/>)
