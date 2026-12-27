import * as T from 'three'
export function exportScene(scene,plan,swatches){
 scene.updateMatrixWorld(true)
 const rgb=c=>new T.Color(c).toArray()
 const lights=plan.practicals.map(([x,y,z,i,r,c])=>[1,x,y,z,...rgb(c??plan.lighting.temperature).map(c=>c*i),r,2,0,0,0,0,0])
 lights.push([0,...new T.Vector3(...plan.sun.slice(0,3)).normalize().toArray(),...rgb(plan.sun[3]).map(c=>c*plan.sun[4]),0,0,0,0,0,0,0])
 let len=lights.length*14,triangles=0
 scene.traverse(o=>{if(o.isMesh)triangles+=(o.geometry.index||o.geometry.attributes.position).count/3})
 const a=new Float32Array(len+18*triangles)
 a.set(lights.flat())
 const v=new T.Vector3(),mirror=u=>Math.min(15,Math.floor(Math.abs(u-2*Math.floor((u+1)/2))*16))
 scene.traverse(o=>{
 if(!o.isMesh)return
 const m=o.material,g=o.geometry,{position:p,uv}=g.attributes,idx=g.index
 const tint=m.color.toArray(),em=m.emissive.toArray().map(x=>x*m.emissiveIntensity)
 const sw=swatches[m.name]
 const corners=new Float64Array(6)
 const code=x=>Math.round(Math.sqrt(Math.min(1,Math.max(0,x)))*255)
 const sample=(u,v)=>3*(mirror(u)+16*mirror(1-v))
 for(let j=0;j<(idx||p).count;j+=3){
 let u=0,b=0
 for(let t=0;t<3;t++){
 const r=idx?idx.getX(j+t):j+t
 v.fromBufferAttribute(p,r).applyMatrix4(o.matrixWorld).toArray(a,len);len+=3
 if(sw){u+=(corners[t*2]=uv.getX(r));b+=(corners[t*2+1]=uv.getY(r))}
 }
 u/=3;b/=3
 const off=sample(u,b)
 // Keep centroid RGB in its original location and extend the unused normal slots.
 // Offset each tap inward to avoid unrelated colors at UV boundaries.
 if(sw&&!m.transparent){
 for(let t=0;t<3;t++){
 const j=sample(.80*corners[t*2]+.20*u,.80*corners[t*2+1]+.20*b)
 a[len++]=code(tint[0]*sw[j])+256*code(tint[1]*sw[j+1])+65536*code(tint[2]*sw[j+2])
 }
 }else{if(m.transparent)a[len]=-1;len+=3}
 for(let i=0;i<3;i++)a[len++]=tint[i]*(sw?sw[off+i]:1-m.metalness)
 a.set(em,len);len+=3
 }
 })
 if(a.some(v=>!Number.isFinite(v))||len!==a.length)throw Error('invalid native geometry')
 return new Uint8Array(a.buffer)
}
