// Reuse a decoded linear assembly. Only nominated bays may be contracted.
// Local X is the run, origin is its left back corner. World dimensions in metres.
import * as T from 'three'
export function fitRun(source,{width,base,yaw=0,bays=[]}){
 if(!source?.isGroup||!source.children.length||source.parent?.isMesh||
    !Number.isFinite(width)||width<=0||!Array.isArray(base)||base.length!==3||
    ![...base,yaw].every(Number.isFinite))throw Error('Invalid assembly fit')
 const box=new T.Box3()
 for(const o of source.children){
   if(!o.isMesh||o.isInstancedMesh||o.children.length||o.position.lengthSq()||
      !o.scale.equals(new T.Vector3(1,1,1))||Math.abs(o.quaternion.w)!==1)
     throw Error('Expected static local geometry')
   box.union(new T.Box3().setFromBufferAttribute(o.geometry.attributes.position))
 }
 const length=box.max.x-box.min.x
 let end=0,trim=0
 for(const [a,b] of bays){
   if(![a,b].every(Number.isFinite)||a<end||b<=a||b>length)throw Error('Invalid bay interval')
   trim+=b-a;end=b
 }
 const scale=width/(length-trim)
 if(!(scale>=.8&&scale<=1.2))throw Error('Retained elements outside fit tolerance')
 const group=new T.Group()
 group.position.fromArray(base);group.rotation.y=yaw;group.name=source.name
 group.scale.x=scale
 const shift=x=>bays.reduce((v,[a,b])=>v-Math.min(b-a,Math.max(0,x-a)),x)
 for(const child of source.children){
   const g=child.geometry.clone(),p=g.attributes.position
   for(let i=0;i<p.count;i++)p.setXYZ(i,shift(p.getX(i)-box.min.x),p.getY(i)-box.min.y,p.getZ(i)-box.min.z)
   if(bays.length){
     const keep=[],at=i=>g.index?g.index.getX(i):i
     const seams=bays.map(([a])=>shift(a))
     for(let i=0;i<(g.index||p).count;i+=3){
       const t=[at(i),at(i+1),at(i+2)]
       if(!seams.some(s=>t.every(j=>Math.abs(p.getX(j)-s)<1e-5)))keep.push(...t)
     }
     if(!keep.length)continue
     g.setIndex(keep)
   }
   g.computeBoundingBox();g.computeBoundingSphere()
   const o=child.clone();o.geometry=g;group.add(o)
 }
 if(!group.children.length)throw Error('Empty run')
 return group
}
