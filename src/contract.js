const tuple=(v,n=3)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite)
export function validateGrid(g){
 if(!g||!tuple(g.counts)||!tuple(g.lo)||!tuple(g.hi)||!g.counts.every((n,i)=>Number.isInteger(n)&&n>=2&&n<=[192,96,192][i]&&g.lo[i]<g.hi[i])||g.counts.reduce((a,b)=>a*b)>400000)throw RangeError('Invalid lattice')
 if(!g.cell&&(!Array.isArray(g.zones)||!g.zones.every(q=>tuple(q,4)&&q[0]<q[2]&&q[1]<q[3])))throw Error('Invalid regions')
}
export function validate(plan,profile){
 validateGrid(plan.grid)
 if(!tuple(plan.sun,5)||Math.hypot(...plan.sun.slice(0,3))<.001||!tuple(plan.lighting.sky)||!tuple(plan.lighting.horizon)||!plan.practicals.length||plan.practicals.length>126||!plan.practicals.every(p=>[5,6].includes(p.length)&&p.every(Number.isFinite)&&p[3]>=0&&p[4]>0))throw Error('Invalid light rig')
 if(!tuple(profile.exterior)||!profile.interiors.length||!profile.interiors.every(p=>tuple(p))||!Number.isFinite(profile.shadowSpan)||profile.shadowSpan<=0||!Number.isFinite(profile.shadowFar)||profile.shadowFar<=3||![512,1024,2048,4096].includes(profile.shadowSize)||typeof profile.classify!=='function')throw Error('Invalid optical profile')
}
// Clamp interpolation at the inner edge of each zone. Leave true open space unpartitioned.
export function zoneClip({zones,lo},step){
 return zones.map(([l,b,r,t])=>{
 const a=Math.ceil((l-lo[0])/step[0]),c=Math.floor((r-lo[0])/step[0])
 const j=Math.ceil((b-lo[2])/step[2]),k=Math.floor((t-lo[2])/step[2])
 if(a>c||j>k)throw Error('Empty probe region')
 return `if(worldPt.x>=float(${l})&&worldPt.x<float(${r})&&worldPt.z>=float(${b})&&worldPt.z<float(${t})) grid.xz=clamp(grid.xz,vec2(${a}.,${j}.),vec2(${c}.,${k}.));`
 }).join('\n')
}
