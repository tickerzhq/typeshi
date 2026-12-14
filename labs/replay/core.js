const fields=['ticker','n','base','transfer','alwaysBlend']
function parse(raw){
  const lines=raw.trim().split(/\r?\n/)
  if(lines.shift()!==fields.join(',')||!lines.length||lines.length>500)throw Error('Use the sample CSV header and 1 to 500 rows.')
  const seen=new Set()
  return lines.map((line,i)=>{
    const [ticker,...nums]=line.split(',')
    if(!/^[A-Z][A-Z0-9_.-]{0,30}$/.test(ticker)||seen.has(ticker)||nums.length!==4||
       nums.some(n=>! /^(0|[1-9][0-9]{0,11})$/.test(n))||!Number(nums[0]))
      throw Error('Invalid or duplicate series on line '+(i+2)+'. Check the input format.')
    seen.add(ticker)
    return [ticker,...nums.map(Number)]
  })
}
function pixels(n,m){
  const x=n*64, q=Math.floor(x/m), r=x%m
  return q+Number(2*r>m||2*r===m&&q%2===1)
}
function infer(bars){
  const [a,b,c,d,e,f]=weights
  const linear=(x,w,bias)=>bias.map((z,j)=>x.reduce((s,v,i)=>s+v*w[i][j],z))
  const bits=bars.flatMap(n=>Array.from({length:64},(_,i)=>Number(i<n)))
  const hidden=linear(bits,a,b).map(x=>Math.max(0,x))
  const message=linear(hidden,c,d)
  return {hidden,message,prediction:linear(message,e,f)[0]>0}
}
function inspect([ticker,n,base,transfer,alwaysBlend]){
  const m=Math.max(1,base,transfer),bars=[pixels(base,m),pixels(transfer,m)]
  const lookup=bars[0]===bars[1]
  const wins=transfer<base
  return {ticker,n,base,transfer,alwaysBlend,bars,lookup,wins,
    pass:accept(base,transfer,alwaysBlend,true)}
}
async function sha(s){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))
  return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
}
async function audit(raw){
  const results=parse(raw).map(inspect)
  return {schema:'tickerz/comparison/1',rule:'strict-loss-v1',source:await sha(raw),results}
}
function equal(a,b){
  if(a===b)return true
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
  const keys=Object.keys(a)
  return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]))
}
function lean(rows){
  return gateLean+'\n'+rows.map((r,i)=>
    '-- '+r.ticker+'\ntheorem row'+i+' : accept '+r.base+' '+r.transfer+' '+r.alwaysBlend+' true = '+r.pass+' := by decide'
  ).join('\n')+'\n'
}
