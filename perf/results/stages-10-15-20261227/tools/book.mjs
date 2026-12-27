// Render the local report chapters as a portable, printable reading view.
// This minimal formatter is only for the controlled syntax in these reports.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {resolve,relative,dirname} from 'node:path'
const root=resolve(import.meta.dirname,'..')
const draft=process.argv.includes('--draft')
const output=resolve(root,draft?'../../out/night/book-preview.html':'report.html')
const docs=[
  ['overview','结论与建议','README.md'],
  ['phase9','三方整体对比','../overall-vue-090-react-404-20261226/README.md'],
  ['phase10','交互延迟','10/README.md'],
  ['phase11','背景与磨砂','11/README.md'],
  ['phase12','GPU 与多实例','12/README.md'],
  ['phase13','深色面板','13/README.md'],
  ['phase14','网络与稳定性','14/README.md'],
  ['phase15','发布前验收','15/README.md'],
  ['method','测试方法','METHOD.md'],
]
const available=docs.filter(d=>existsSync(resolve(root,d[2])))
if(!draft)assert.equal(available.length,docs.length)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const plain=file=>readFileSync(resolve(root,file),'utf8').replace(/^\uFEFF/,'').replaceAll('\r','')
const link=(file,ref)=>{
  if(/^https?:\/\//i.test(ref))return ref
  assert.ok(!/^[a-z]*:/i.test(ref))
  const [path,fragment]=ref.split('#')
  const absolute=resolve(dirname(resolve(root,file)),path)
  const chapter=available.find(d=>resolve(root,d[2])===absolute)
  if(chapter&&!fragment)return '#'+chapter[0]
  if(!draft)assert.ok(existsSync(absolute),file+' '+ref)
  return relative(dirname(output),absolute).replaceAll('\\','/')+(fragment?'#'+fragment:'')
}
const inline=(file,line)=>line.split(/(\x60[^\x60]+\x60|\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*)/).map(token=>{
  if(token.startsWith('\x60')&&token.endsWith('\x60'))return '<code>'+esc(token.slice(1,-1))+'</code>'
  const m=token.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
  if(m)return '<a href="'+esc(link(file,m[2]))+'">'+inline(file,m[1])+'</a>'
  if(token.startsWith('**')&&token.endsWith('**'))return '<strong>'+inline(file,token.slice(2,-2))+'</strong>'
  return esc(token)
}).join('')
function render([id,title,file]){
  const rows=plain(file).trim().split('\n')
  const lines=[]
  const text=line=>inline(file,line)
  const parts=row=>row.trim().replace(/^\||\|$/g,'').split('|').map(c=>c.trim())
  for(let i=0;i<rows.length;){
    const line=rows[i++].trimEnd()
    if(!line.trim()||line.startsWith('[返回总报告]'))continue
    if(/^#{1,4} /.test(line)){
      const [,level,title]=line.match(/^(#+) (.*)/)
      const n=level.length
      lines.push('<h'+n+'>'+text(title)+'</h'+n+'>')
    }else if(line.startsWith('|')){
      const names=parts(line)
      const format=parts(rows[i++])
      assert.ok(names.length===format.length&&format.every(c=>/^:?-+:?$/.test(c)),file+' line '+i)
      const cells=(values,tag)=>values.map((s,k)=>'<'+tag+(format[k].endsWith(':')?' class="num"':'')+'>'+text(s)+'</'+tag+'>').join('')
      const body=[]
      while(rows[i]?.startsWith('|')){
        const values=parts(rows[i++])
        assert.equal(values.length,names.length,file+' table line '+i)
        body.push('<tr>'+cells(values,'td')+'</tr>')
      }
      lines.push('<div class="wrap" tabindex="0" role="region" aria-label="'+esc(names[0])+'"><table><thead><tr>'+cells(names,'th')+'</tr></thead><tbody>'+body.join('')+'</tbody></table></div>')
    }else if(/^(?:- |\d+\. )/.test(line)){
      const ordered=!line.startsWith('-')
      const tag=ordered?'ol':'ul'
      const pattern=ordered?/^\d+\. /:/^- /
      const items=[line]
      while(pattern.test(rows[i]||''))items.push(rows[i++])
      lines.push('<'+tag+'>'+items.map(t=>'<li>'+text(t.replace(pattern,''))+'</li>').join('')+'</'+tag+'>')
    }else if(/^\x60{3}/.test(line)){
      const code=[]
      while(i<rows.length&&!/^\x60{3}/.test(rows[i]))code.push(rows[i++])
      i++
      lines.push('<pre>'+esc(code.join('\n'))+'</pre>')
    }else if(line.startsWith('> '))lines.push('<aside>'+text(line.slice(2))+'</aside>')
    else lines.push('<p>'+text(line)+'</p>')
  }
  const n=id.startsWith('phase')?'阶段 '+id.slice(5):title
  return '<article id="'+id+'"><div class="cap"><span>'+n+'</span><a href="'+esc(relative(dirname(output),resolve(root,file)).replaceAll('\\','/'))+'">Markdown ↗</a></div>'+lines.join('\n')+'</article>'
}
const nav=available.map(([id,label])=>'<a href="#'+id+'"><span>'+(id.startsWith('phase')?id.slice(5).padStart(2,'0'):id==='method'?'M':'↗')+'</span>'+label+'</a>').join('\n')
const shortcuts=[['指标看板','index.html'],['逐帧对照','15/visual.html'],['深色面板','13/compare.html'],['三方截图','../overall-vue-090-react-404-20261226/visual/gallery.html']]
  .filter(([,file])=>existsSync(resolve(root,file))).map(([title,file])=>'<a href="'+esc(link('README.md',file))+'">'+title+' ↗</a>').join('')
const html=plain('tools/book.html').replace('<!--TOC-->',()=>nav).replace('<!--EXTRA-->',()=>shortcuts)
  .replace('<!--CHAPTERS-->',()=>available.map(render).join('\n'))
writeFileSync(output,html)
console.log(available.length,'chapters,',html.length,'characters')
