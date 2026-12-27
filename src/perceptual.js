// PerceptualForge v0.1.0. Never trades physical interaction or foreground geometry for a cheaper proxy.
export function allocate(items,{cells,nearPx=220,minPx=8}={}){
 if(!Number.isSafeInteger(cells)||cells<0||!(nearPx>minPx&&minPx>=0))throw RangeError('Invalid perceptual budget')
 const ids=new Set()
 let remaining=cells
 const plans=new Map()
 for(const p of items){
  if(!p.id||ids.has(p.id)||!Number.isFinite(p.diameter)||p.diameter<0||!Number.isSafeInteger(p.cost)||p.cost<=0)throw Error('Invalid representation candidate')
  ids.add(p.id)
 }
 for(const p of [...items].sort((a,b)=>b.diameter-a.diameter||a.id.localeCompare(b.id))){
  let choice='mesh'
  if(!p.physical&&p.diameter>=minPx&&p.cost<=remaining){
   choice=p.diameter>=nearPx||p.keepSilhouette?'hybrid':'gaussian'
   remaining-=p.cost
  }
  plans.set(p.id,choice)
 }
 return {plans,used:cells-remaining}
}
