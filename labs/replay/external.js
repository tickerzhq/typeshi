function showSeries(){
 const key=el('series').value, data=externalStudy[key].cases, cpi=key==='cpi'
 const changed=data.filter(([,a,b])=>a!==b)
 put('externalTitle',changed.length+' of '+data.length+' verdicts changed')
 put('summary','Wins moved from '+data.filter(r=>r[1]).length+' to '+data.filter(r=>r[2]).length+'. '+changed.filter(r=>r[1]).length+' wins disappeared and '+changed.filter(r=>r[2]).length+' appeared.')
 put('spec',key==='ipt'?'Total industrial production. Use monthly vintages and compute the monthly change within each vintage. Round to the nearest basis point, with half steps away from zero.':cpi?'Seasonally adjusted CPI-U. Compute monthly percentage changes within each vintage and round to the nearest basis point, with half steps away from zero. October and November 2025 lack comparable changes.':'Seasonally adjusted civilian unemployment rate in tenths of a percentage point. October 2025 lacks a comparable reading.')
 el('reversals').replaceChildren()
 for(const [month,first,last] of changed){
   const row=el('reversals').insertRow()
   for(const v of [month,first?'Win':'Loss',last?'Win':'Loss'])row.insertCell().textContent=v
 }
}
el('series').onchange=showSeries
el('rangeProof').onclick=()=>download('Stability.lean',ruleProof)
showSeries()
