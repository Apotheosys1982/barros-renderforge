import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const {PI,sin,cos,abs,sqrt,hypot,pow}=Math,TAU=PI*2,V=T.Vector3,C=T.Color

export function planting(beds,mat,trees,plants,grade){
 const block=()=>{},up=new V(0,1,0),temp=new T.Object3D()
 let seed=9408
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const R=(l,h)=>l+(h-l)*rand(),radial=(a,r,y)=>new V(r*cos(a),y,r*sin(a)),point=(x,z,y=0)=>new V(x,y+grade,z)
 function mesh(parent,g,m,name,shadows=true){
   let o=new T.Mesh(g,m)
   o.castShadow=shadows;o.receiveShadow=true;o.name=name;parent.add(o)
   return o
 }
 // Plants use a small set of hand-shaped, indexed forms and a deterministic palette.
 function instances(parent,g,m,name,list,shadow=true){
   if(!list.length)return
   let o=new T.InstancedMesh(g,m,list.length)
   list.forEach(([p,angle,scale,color],i)=>{
     temp.position.copy(p)
     typeof angle==='number'?temp.rotation.set(0,angle,0):temp.quaternion.copy(angle)
     typeof scale==='number'?temp.scale.setScalar(scale):temp.scale.copy(scale)
     temp.updateMatrix()
     o.setMatrixAt(i,temp.matrix)
     if(color)o.setColorAt(i,color)
   })
   o.castShadow=shadow;o.receiveShadow=true;o.name=name;parent.add(o)
   return o
 }
 function skin(k,c=0xffffff){let m=mat(k,c).clone();m.vertexColors=true;return m}
 function build(){
   const pos=[],uv=[],color=[],index=[]
   return {
     add(p,c,u=0,v=0){pos.push(p.x,p.y,p.z);uv.push(u,v);color.push(c.r,c.g,c.b);return pos.length/3-1},
     tri(...a){index.push(...a)},
     quad(a,b,c,d){index.push(a,b,d,b,c,d)},
     done(){let g=new T.BufferGeometry()
       for(const [k,v,i] of [['position',pos,3],['uv',uv,2],['color',color,3]])g.setAttribute(k,new T.Float32BufferAttribute(v,i))
       g.setIndex(index);g.computeVertexNormals();return g}
   }
 }
 const ease=(v,a,b)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t)}
 const growth=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.8})
 growth.name='Sun reed • cuticles'
 const bark=skin('bark'),tree=build()
 function limb(base,end,bend,r,q,n=8,L=6){
   const curve=new T.QuadraticBezierCurve3(base,base.clone().lerp(end,.42).add(bend),end)
   const B=curve.computeFrenetFrames(L,false)
   for(let i=0;i<=L;i++){
     const t=i/L,o=curve.getPointAt(t),c=new C().setScalar(.83+.24*t)
     for(let j=0;j<=n;j++){
       const a=j*TAU/n,s=(r*(1-t)+q*t)*(1+.16*sin(3*a+t*2)+.08*sin(7*a+t))
       const v=o.clone().addScaledVector(B.normals[i],s*cos(a)).addScaledVector(B.binormals[i],s*sin(a))
       const k=tree.add(v,c,a*r/1.2,t*curve.getLength()/1.2)
       if(i&&j)tree.quad(k-n-2,k-n-1,k,k-1)
     }
   }
 }
 const herb=build()
 // One split shoot of Olea with alternating pairs of lance-shaped folded leaves
 for(let i=0;i<4;i++){
   const a=2.4*i,r=R(.13,.248),p=radial(a,r,R(.076,.28)),c=new C(0x75694e)
   const s=radial(a+PI/2,.004,0),j=herb.add(s,c);herb.add(s.clone().negate(),c,1);herb.add(p,c,.5,1);herb.tri(j,j+1,j+2)
   for(let k=0;k<11;k++){
     const b=a+k*2.9,o=p.clone().multiplyScalar(.2+.078*k),u=radial(b,.025,0),v=radial(b+PI/2,R(.09,.155),R(.035,.105))
     const m=new C(0x48612c).lerp(new C(0xacc487),rand()).multiplyScalar(R(.59,1.24))
     // Two stations follow a hanging olive blade. The far pair tapers and twists.
     const l=herb.add(o,m.clone().multiplyScalar(.65),.5,0)
     const color=m.clone().lerp(new C(0x99a073),.18)
     for(let h=0;h<2;h++){
      const t=h?.71:.30,s=.65+.08*sin(17*b)
      const mid=o.clone().addScaledVector(v,t)
      mid.y+=.012*sin(PI*t)-.055*t*t
      const edge=radial(b+.49*t,s*(h?.021:.023),s*.011*sin(3*b+4*t))
      herb.add(mid.clone().add(edge),color,1,t)
      herb.add(mid.sub(edge),color.clone().multiplyScalar(.8),0,t)
     }
     const tip=o.clone().add(v);tip.y-=.055
     herb.add(tip,m,.5,1)
     herb.tri(l,l+1,l+2);herb.quad(l+2,l+1,l+3,l+4);herb.tri(l+4,l+3,l+5)
   }
 }
 const spray=herb.done()

 for(const [x,z,s,mass] of trees){
   const origin=point(x,z,-.08),p=(a,r,h)=>origin.clone().addScaledVector(radial(a,r,h),s)
   const sprays=[],neck=p(.23,.16,.86)
   block(x,z,s*.59,s*.56)
   limb(origin,neck,new V(-.2,0,-.13),.255*s,.14*s,13)
   for(let i=0;i<5;i++){
     const a=2.399*i+R(-.33,.33)
     limb(p(a,.35,.01),p(.23,.09,.51),radial(a,-.2,-.15),.107*s,.066*s,7,4)
     const elbow=p(a,R(.49,.99),R(1.65,2.44))
     limb(neck,elbow,radial(a+.64,R(.1,.55),-.16),s*.109,s*.05,9)
     for(let j=0;j<5;j++){
       const b=a+j*1.24,tip=elbow.clone().addScaledVector(radial(b,R(.54,1.08),R(.28,1.28)),s)
       limb(elbow,tip,radial(b-.8,.28,-.19),s*.052,s*.012,6,4)
       for(let h=0;h<mass;h++){
         const dest=tip.clone().addScaledVector(radial(rand()*TAU,sqrt(rand())*.73,R(-.48,.66)),s)
         limb(tip,dest,radial(b,.073,.023),.011,.003,3,1)
         sprays.push([dest,new T.Quaternion().setFromEuler(new T.Euler(R(-1,1),R(-3,3),R(-1,1))),s*R(.86,1.47),new C().setScalar(R(.87,1.18)*(.65+.54*ease(dest.y,1.2,3.45)))])
       }
     }
   }
   instances(beds,spray,growth,'Olea • shoots',sprays)
 }
 mesh(beds,tree.done(),bark,'Olea • forks')
 // Blue agaves. Blades follow a central channel and twist upward to a marginal thorn.
 // Keep roots fixed and share the silhouette within each growth habit.
 const forms=[[28,.82,1,0x428078,0xadbfaa],[35,.62,1.23,0x566932,0xbdce73],
  [22,.91,.74,0x495b34,0xbcb667],[43,.74,.95,0x355e52,0x94a68b]]
 const batches=forms.map(()=>[])
 for(const [x,y,z,s] of plants){
   if(![x,y,z,s].every(Number.isFinite)||s<=0)throw Error('Invalid root')
   const type=Math.floor(rand()*forms.length)
   batches[type].push([new V(x,y-.012,z),rand()*TAU,new V(s*(.72+.26*rand()),s*(.75+.3*rand()),s*(.72+.26*rand()))])
 }
 for(const [index,[n,radius,height,base,tip]] of forms.entries()){
 if(!batches[index].length)continue
 const rosette=build()
 for(let k=0;k<n;k++){
   const a=2.39996*k+.22*sin(7*k),f=k/n,h=height*(.33+f*.8)*(1+.16*cos(k*16)),r=radius*(1-f)+.05,blue=new C(base).lerp(new C(tip),rand())
   for(let i=0;i<=7;i++){
     const t=i/7,w=(.025+.115*sin(pow(t,.72)*PI))*(1-f*.47)*(1-.95*t**9),phi=a+.13*t
     let p=radial(phi,r*(1.55*t-.55*t*t),h*t-.087*sin(PI*t)+.109*t**7)
     for(let j=-1;j<=1;j++){
       const c=blue.clone().lerp(new C(0xc8bf6b),j?.13*t:0).multiplyScalar((.15+t*1.03)*(j?1:.72))
       const l=rosette.add(p.clone().add(radial(phi+PI/2,w*j,w*.45*abs(j))),c,(j+1)/2,t)
       if(i&&j>-1)rosette.quad(l-4,l-3,l,l-1)
     }
   }
 }

 instances(beds,rosette.done(),growth,'Agave • folded blades '+index,batches[index])
 }
}
