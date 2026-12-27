import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// A ventilated stone finish for an existing structural wall. Local +Z faces the observer.
export function ashlar({length,height,thickness,mat,seed=1,span=.205,joint=.007,finish='travertine'}){
 if(![length,height,thickness,span,joint].every(Number.isFinite)||Math.min(length,height)<.4||thickness<=0||joint<=0||span<.1||span>1||joint>span*.1||length*height>250)throw RangeError('wall finish')
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const group=new T.Group(),slabs=[],stone=mat(finish).clone()
 stone.vertexColors=true;stone.roughness=.95;stone.normalScale.setScalar(1.7)
 const attach=(geometry,material)=>{
  const mesh=new T.Mesh(geometry,material)
  mesh.castShadow=mesh.receiveShadow=true
  group.add(mesh);return mesh
 }
 const backing=attach(new T.BoxGeometry(length,height,.015),new T.MeshStandardMaterial({color:0x665546,roughness:1}))
 backing.position.set(0,height/2,thickness/2+.006)
 const n=Math.max(2,Math.round(height/span))
 const weights=Array.from({length:n},(_,i)=>[1.1,.78,1.31,.84,1.15,.64,1.2][i%7])
 const unit=height/weights.reduce((a,b)=>a+b)
 let y=0
 for(let row=0;row<n;row++){
  const h=weights[row]*unit
  let x=0
  while(x<length-.001){
   let width=.38+.57*random()
   if(length-x-width<.28)width=length-x
   const d=.046+.023*random(),w=width-joint,H=h-joint
   const g=new RoundedBoxGeometry(w,H,d,1,.004+random()*.004)
   const {position:p,normal:N,uv}=g.attributes
   const tone=new T.Color(0xd9b590).lerp(new T.Color(0xfff7df),random()).multiplyScalar(.70+.35*random())
   const tint=[],u0=9*random(),v0=7*random()
   const pitch=(random()-.5)*.02
   for(let i=0;i<p.count;i++){
    const u=p.getX(i),v=p.getY(i),z=p.getZ(i)
    const front=Math.max(0,N.getZ(i))
    const lip=Math.min(w/2-Math.abs(u),H/2-Math.abs(v))
    const shade=(.58+.42*front)*(.68+.32*T.MathUtils.smoothstep(lip,.0005,.006))*(.48+.52*T.MathUtils.smoothstep(y+v+h*.5,0,.48))
    tint.push(tone.r*shade,tone.g*shade,tone.b*shade)
    uv.setXY(i,u0+(u+z*.14)*1.12,v0+(v+pitch*u+z*.25)*2.25)
    p.setZ(i,z+pitch*u)
   }
   g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
   slabs.push(g.translate(x+width/2-length/2,y+h/2,thickness/2+d/2+.002))
   x+=width
  }
  y+=h
 }
 attach(mergeGeometries(slabs),stone)
 const caps=[],count=Math.ceil(length/1.18)
 for(let i=0;i<count;i++){
  const w=length/count
  caps.push(new RoundedBoxGeometry(w-.004,.065,thickness+.19,1,.006).translate(-length/2+w*(i+.5),height+.032,.015))
 }
 attach(mergeGeometries(caps),mat('travertine',0xd8c8b5))
 group.name='Coursed stone'
 return group
}
