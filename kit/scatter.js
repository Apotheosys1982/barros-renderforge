import * as T from 'three'

// Reuse the exact decoded source geometry, instance colours, authored scales and
// surface keys. Only attachment transforms belong to the receiving property.
export function transplant(parent,source,regions,seed=1){
 if(!source?.isInstancedMesh||!source.count)throw Error('Expected an instanced source')
 if(!Number.isInteger(seed))throw Error('Missing placement seed')
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const records=[]
 const box=source.geometry
 box.computeBoundingBox()
 const b=box.boundingBox,span=b.getSize(new T.Vector3())
 for(const {x,y,z,w,d,density,size,margin=0} of regions){
  if(![x,y,z,w,d,density,size,margin].every(Number.isFinite)||Math.min(w,d,size)<=0||density<0||margin<0)throw Error('Invalid planting region')
  const count=Math.floor(w*d*density+random())
  if(records.length+count>20000)throw Error('Instance budget exceeded')
  for(let j=0;j<count;j++){
   const id=Math.floor(random()*source.count),matrix=new T.Matrix4(),s=new T.Vector3(),q=new T.Quaternion(),p=new T.Vector3()
   source.getMatrixAt(id,matrix)
   matrix.decompose(p,q,s)
   s.multiplyScalar(size*(.82+.36*random()))
   const radius=.5*Math.hypot(span.x*s.x,span.z*s.z)+margin
   if(radius>=Math.min(w,d)/2)continue
   q.setFromAxisAngle(new T.Vector3(0,1,0),random()*Math.PI*2)
   const center=b.getCenter(new T.Vector3()).multiply(s).applyQuaternion(q)
   p.set(x+(random()-.5)*(w-2*radius)-center.x,y-b.min.y*s.y-.003,z+(random()-.5)*(d-2*radius)-center.z)
   records.push({id,matrix:matrix.compose(p,q,s)})
  }
 }
 if(!records.length)return 0
 const mesh=new T.InstancedMesh(source.geometry,source.material,records.length)
 mesh.name=source.name;mesh.castShadow=source.castShadow;mesh.receiveShadow=source.receiveShadow
 records.forEach(({id,matrix},i)=>{
   mesh.setMatrixAt(i,matrix)
   if(source.instanceColor){const c=new T.Color();source.getColorAt(id,c);mesh.setColorAt(i,c)}
 })
 parent.add(mesh)
 return records.length
}
