// Conservative, rotation-independent horizontal sweep for rooted geometry.
// Include explicit branches, packed Gaussians and the maximum wind tilt.
export function envelope(geometries,packed,sigma=.023){
 let radius=0,height=0
 const visit=(x,y,z,r=0)=>{
  radius=Math.max(radius,Math.hypot(x,z)+r)
  height=Math.max(height,Math.abs(y)+r)
 }
 for(const g of geometries){
  const p=g.attributes.position
  for(let i=0;i<p.count;i++)visit(p.getX(i),p.getY(i),p.getZ(i))
 }
 if(packed){
  const {origin,span,data,cells,stride}=packed
  const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
  if(stride!==10||bytes.length!==cells*stride||!(sigma>0))throw RangeError('packed envelope')
  for(let i=0;i<bytes.length;i+=stride){
   const coord=j=>(bytes[i+j]/255-.5)*span+origin[j]
   visit(coord(0),coord(1),coord(2),sigma*bytes[i+3]/255*2.65)
  }
 }
 if(!(radius>0&&height>0&&Number.isFinite(radius+height)))throw RangeError('geometry')
 return {radius,height}
}
export function sweep(shape,p,tilt=.006){
 const r=shape.radius*p.size+shape.height*p.h*tilt
 if(!(r>0&&p.size>0&&p.h>0&&tilt>=0&&Number.isFinite(r)))throw RangeError('sweep')
 return r
}
export function separation(shape,p,walls,grade,tilt=.006){
 if(!Number.isFinite(grade)||![p.x,p.y,p.z].every(Number.isFinite)||p.y>grade||p.y+shape.height*p.h<=grade)throw RangeError('unrooted '+p.id)
 const r=sweep(shape,p,tilt)
 let gap=Infinity
 for(const w of walls){
  if(w.r||w.tilt||w.roll||!(w.w>0&&w.d>0&&Number.isFinite(w.x+w.z+w.w+w.d)))throw RangeError('axis-aligned barriers only')
  gap=Math.min(gap,Math.hypot(Math.max(0,Math.abs(p.x-w.x)-w.w/2),Math.max(0,Math.abs(p.z-w.z)-w.d/2))-r)
 }
 if(!(gap>=0))throw RangeError('barrier intersects '+p.id)
 return gap
}
