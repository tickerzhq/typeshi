const changes=cases.filter(r=>r.win!==r.laterWin)
put('flipTitle',changes.length+' months changed verdict.')
put('flipText','The total number of wins moved by only '+Math.abs(cases.reduce((s,r)=>s+Number(r.win)-Number(r.laterWin),0))+'. That hides how often a revision reversed an individual decision.')
for(const [name,key] of [['Months scored',null],['Original wins','win'],['Third estimate wins','thirdWin'],['Snapshot wins','laterWin']]){
  const div=document.createElement('div'),b=document.createElement('b'),span=document.createElement('span')
  b.textContent=key?cases.filter(x=>x[key]).length:cases.length;span.textContent=name;div.append(b,span);el('revisionStats').append(div)
}
function showMonth(r){
  el('months').value=r.month;put('period',r.month)
  for(const btn of el('matrix').querySelectorAll('button'))btn.setAttribute('aria-pressed',String(btn.value===r.month))
  const box=el('numbers');box.replaceChildren()
  for(const [name,key,outcome] of [['Previous month','recent'],['Three-month average','selected'],['Twelve-month average','fixed'],['Original release','original','win'],['Third estimate','third','thirdWin'],['December snapshot','later','laterWin']]){
    const div=document.createElement('div'),val=document.createElement('b')
    div.className='row';div.style.marginBottom='7px'
    div.textContent=name;val.textContent=fmt(r[key])+(outcome?(r[outcome]?' · Win':' · Loss'):'')
    div.append(val);box.append(div)
  }
  const {lo,hi,empty}=r.bounds
  put('bound',empty?'No strict win':lo===null?'≤ '+fmt(hi):hi===null?'≥ '+fmt(lo):fmt(lo)+' to '+fmt(hi))
  el('actual').value=r.later
  el('actual').oninput=()=>{
    const y=el('actual').valueAsNumber
    if(!Number.isSafeInteger(y)||Math.abs(y)>1e12)return put('whatif','Enter whole jobs up to one trillion in magnitude.')
    const win=!empty&&(lo===null||y>=lo)&&(hi===null||y<=hi)
    put('whatif',(win?'Win':'Loss')+' · '+(win===r.win?'Same result as the original release.':'Reverses the original result.'))
  }
  el('actual').oninput()
}
for(const r of cases){
  el('months').add(new Option(r.month,r.month))
  if(r.month.endsWith('-01')){const yr=document.createElement('span');yr.textContent=r.month.slice(0,4);el('matrix').append(yr)}
  const btn=document.createElement('button')
  btn.title=r.month+(r.win===r.laterWin?' · unchanged':r.win?' · lost':' · gained')
  btn.setAttribute('aria-label',btn.title);btn.value=r.month;btn.className=r.win===r.laterWin?'':r.win?'lost':'gain'
  btn.onclick=()=>{showMonth(r);if(innerWidth<=840)el('period').scrollIntoView({block:'center'})}
  el('matrix').append(btn)
}
el('months').onchange=e=>showMonth(cases.find(r=>r.month===e.target.value))
showMonth(changes.at(-1));el('matrix').scrollTop=el('matrix').scrollHeight
el('theorem').onclick=()=>download('Payroll.lean',stabilityLean)
el('exportCases').onclick=()=>download('cases.json',JSON.stringify(cases,null,2))
for(const id of ['rev','check','external'])el(id+'Tab').onclick=()=>{
 for(const name of ['rev','check','external']){
  el(name).hidden=id!==name
  el(name+'Tab').setAttribute('aria-pressed',String(name===id))
 }
}
