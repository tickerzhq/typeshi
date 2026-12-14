const el=id=>document.getElementById(id), put=(id,t)=>el(id).textContent=t
const fmt=n=>n.toLocaleString('en-US')
let receipt,raw,selected,shown=[],epoch=0
function note(t,bad=false){
  put('notice',t);el('notice').className=bad?'bad':''
  if(t)el('notice').scrollIntoView({block:'nearest'})
}
function download(name,content){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([content],{type:'application/octet-stream'}))
  a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
function pick(r){
  selected=r;el('pick').value=r.ticker
  for(const tr of el('rows').children)tr.className=tr.dataset.id===r.ticker?'on':''
  put('title',r.ticker);put('count',fmt(r.n)+' observations')
  r.bars.forEach((n,i)=>{put('b'+i,n+' / 64');el('a'+i).style.width=n/64*100+'%'})
  put('lookup',r.lookup?'The bars look identical. Use the exact losses below.':'The chart shows '+(r.wins?'a lower':'a higher')+' loss for the selected method.')
  const {message,prediction}=infer(r.bars),scale=Math.max(...message.map(Math.abs),1e-8)
  el('signal').replaceChildren(...message.map(v=>{
    const i=document.createElement('i');i.style.height=Math.max(2,38*Math.abs(v)/scale)+'px'
    i.title=v.toFixed(4);if(v<0)i.className='low';return i
  }))
  put('model','Model predicts '+(prediction?'a win':'no win')+' over recent. '+(prediction===r.wins?'Correct on this row.':'The exact losses contradict it.'))
  put('verdict',r.pass?'Pass both controls':'Hold the change')
  const why=(v,k)=>fmt(r.transfer)+(r.transfer===v?' ties ':r.transfer<v?' beats ':' loses to ')+k+' at '+fmt(v)+'.'
  put('reason',why(r.base,'recent')+' '+why(r.alwaysBlend,'fixed'))
}
function table(){
  const f=el('filter').value
  shown=receipt.results.filter(r=>f==='all'||(f==='diff'?infer(r.bars).prediction!==r.wins:r[f]))
  el('rows').replaceChildren();el('pick').replaceChildren()
  el('empty').hidden=!!shown.length;el('detail').hidden=!shown.length
  for(const r of shown){
    const tr=el('rows').insertRow();tr.dataset.id=r.ticker
    const button=document.createElement('button');button.textContent=r.ticker
    tr.insertCell().append(button)
    for(const v of [r.base,r.transfer,r.alwaysBlend])tr.insertCell().textContent=fmt(v)
    const status=tr.insertCell();status.textContent=r.pass?'Pass':'Hold';status.className=r.pass?'pos':'neg'
    tr.onclick=()=>{pick(r);if(innerWidth<=840)el('detail').scrollIntoView({block:'start'})}
    el('pick').add(new Option(r.ticker,r.ticker))
  }
  if(shown.length)pick(shown.includes(selected)?selected:shown[0])
}
async function openData(s){
  const key=++epoch,a=await audit(s)
  if(key!==epoch)return
  receipt=a;raw=s
  const rows=a.results,passes=rows.filter(r=>r.pass).length,won=rows.filter(r=>r.wins).length
  put('origin',s===sample?'Virgil transfer study  /  Sep–Nov 2026':'Local comparison  /  CSV')
  put('headline',passes?passes+' of '+rows.length+' beat both controls.':'No series beats both controls.')
  const ties=rows.filter(r=>r.transfer===r.alwaysBlend).length
  put('sub','The selected method beats recent counts in '+won+' of '+rows.length+' series and ties the fixed method in '+ties+'. Lower loss wins.')
  el('stats').replaceChildren()
  for(const [v,label] of [[fmt(rows.reduce((n,r)=>n+r.n,0)),'Observations'],[won,'Wins over recent'],[rows.filter(r=>r.lookup).length,'Chart ties'],[passes,'Passed both']]){
    const div=document.createElement('div'),b=document.createElement('b'),span=document.createElement('span')
    b.textContent=v;span.textContent=label;div.append(b,span);el('stats').append(div)
  }
  put('digest','CSV SHA-256 · '+a.source)
  el('filter').value='all';selected=null;table();note('')
}
el('pick').onchange=e=>pick(shown.find(r=>r.ticker===e.target.value))
el('filter').onchange=table
el('load').onclick=()=>el('csv').click()
el('verify').onclick=()=>el('json').click()
el('reset').onclick=()=>openData(sample).then(()=>note('Virgil data restored.'))
el('save').onclick=()=>download('receipt.json',JSON.stringify(receipt,null,2))
el('source').onclick=()=>download('scores.csv',raw)
el('proof').onclick=()=>download('Replay.lean',lean(receipt.results))
for(const id of ['csv','json'])el(id).onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return
  try{
    if(file.size>1000000)throw Error('Choose a file under 1 MB.')
    const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer())
    if(id==='csv'){
      if(text.startsWith('\uFEFF'))throw Error('Save CSV without a byte order mark.')
      await openData(text);note('CSV loaded. All series checked.')
    }else{
      const match=equal(await audit(raw),JSON.parse(text))
      note(match?'Replay matched. Every comparison agrees with this CSV.':'Mismatch. The receipt does not match the active CSV.',!match)
    }
  }catch(err){note((id==='csv'?'CSV rejected. Previous data retained. ':'Receipt rejected. ')+err.message,true)}
}
openData(sample).catch(e=>note(e.message,true))
