import * as T from 'three'
import {allocate} from './perceptual.js'
const vertexShader=`
attribute vec4 centerWidth;
attribute vec3 pigment;
attribute vec3 encodedNormal;
uniform vec3 sunAxis,sunEnergy,skyEnergy,origin;uniform float span,sigma;
varying vec2 q;
varying vec3 radiance;
void main(){
  vec3 local=(centerWidth.xyz-.5)*span+origin;
  vec4 mv=modelViewMatrix*vec4(local,1.);
  // Rows of the perspective Jacobian in the camera tangent plane.
  // Transform the 3D ellipsoid, then factor its projected 2x2 covariance.
  mat3 B=mat3(modelViewMatrix)*mat3(1.,0.,0.,0.,.60,0.,0.,0.,1.)*(sigma*centerWidth.w);
  vec3 u=vec3(1.,0.,mv.x/max(.01,-mv.z))*B;
  vec3 v=vec3(0.,1.,mv.y/max(.01,-mv.z))*B;
  float a=sqrt(max(1e-8,dot(u,u))), b=dot(u,v)/a;
  float c=sqrt(max(1e-8,dot(v,v)-b*b));
  q=position.xy*2.65;
  mv.xy+=vec2(a*q.x,b*q.x+c*q.y);
  gl_Position=projectionMatrix*mv;
  vec3 N=normalize(transpose(inverse(mat3(modelMatrix)))*(encodedNormal*2.-1.));
  vec3 energy=skyEnergy+sunEnergy*(.09+.81*max(0.,dot(N,sunAxis)));
  radiance=pigment*pigment*energy*leafTint;
}`
const fragmentShader=`
varying vec2 q;
varying vec3 radiance;
void main(){
 float a=.84*exp(-.5*dot(q,q));
 if(a<.029)discard;
 gl_FragColor=vec4(radiance,a);
}`

// Eight ordering sectors relative to the centre of the lot. Reuse across trees,
// avoiding per-frame allocations and changes of ordering while walking.
function layer(raw,sector,packed){
 const angle=sector*Math.PI/4,dx=Math.sin(angle),dz=Math.cos(angle)
 const keys=Array.from({length:packed.cells},(_,i)=>i*10)
 const score=i=>dx*raw[i]+dz*raw[i+2]
 keys.sort((a,b)=>score(b)-score(a))
 const bytes=new Uint8Array(raw.length)
 keys.forEach((i,j)=>bytes.set(raw.subarray(i,i+10),j*10))
 const buf=new T.InstancedInterleavedBuffer(bytes,10)
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
 g.setIndex([0,1,2,0,2,3])
 for(let [key,n,o] of [['centerWidth',4,0],['pigment',3,4],['encodedNormal',3,7]]){
  g.setAttribute(key,new T.InterleavedBufferAttribute(buf,n,o,true))
 }
 g.boundingSphere=new T.Sphere(new T.Vector3(...packed.origin),packed.span*.9)
 g.instanceCount=packed.cells
 return g
}
// Host supplies a normalized anisotropic cloud and a registered solid/silhouette mesh pair.
export function hybridLayer({parent,packed,instances,geometry,budget,sun,sky,sigma}){
 if(packed.v!==1||packed.stride!==10||!Number.isSafeInteger(packed.cells)||packed.cells<1||packed.cells>200000||!(sigma>0&&packed.span>0)||!Array.isArray(packed.origin)||packed.origin.length!==3||!packed.origin.every(Number.isFinite))throw Error('Invalid Gaussian asset')
 const raw=Uint8Array.from(atob(packed.data),c=>c.charCodeAt(0))
 if(raw.length!==packed.cells*10)throw Error('Invalid cell count')
 const sectors=new Map(),solid=geometry(false),frame=geometry(true)
 const sunAxis=new T.Vector3(),sunEnergy=new T.Color(),skyEnergy=new T.Vector3()
 const output={frames:0,draws:0,mesh:0,gaussian:0,hybrid:0,used:0}
 const nodes=instances.map(p=>{
  const group=new T.Group()
  group.position.set(p.x,p.y,p.z);group.rotation.y=p.rotation;group.scale.set(p.size,p.h,p.size)
  parent.add(group)
  const mesh=new T.Mesh(solid,new T.MeshStandardMaterial({color:p.tint,side:T.DoubleSide,vertexColors:true,roughness:.91}))
  mesh.receiveShadow=true
  const mat=new T.ShaderMaterial({uniforms:{origin:{value:new T.Vector3(...packed.origin)},span:{value:packed.span},sigma:{value:sigma},sunAxis:{value:sunAxis},sunEnergy:{value:sunEnergy},leafTint:{value:new T.Color(p.tint)},skyEnergy:{value:skyEnergy}},vertexShader:'uniform vec3 leafTint;\n'+vertexShader,fragmentShader,transparent:true,depthWrite:false})
  const cloud=new T.Mesh(frame,mat)
  cloud.onAfterRender=()=>{output.draws++}
  group.add(mesh,cloud);group.updateWorldMatrix(true,false)
  const ball=solid.boundingSphere.clone().applyMatrix4(group.matrixWorld)
  return {group,p,mesh,cloud,ball}
 })
 function update(camera,height,seconds=0){
  camera.updateMatrixWorld()
  sunAxis.copy(sun.position).sub(sun.target.position).normalize()
  sunEnergy.copy(sun.color).multiplyScalar(sun.intensity/Math.PI)
  skyEnergy.copy(sky.material.uniforms.zenith.value).multiplyScalar(.58)
  const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const demand=nodes.map(({p,ball})=>({id:p.id,physical:p.physical,keepSilhouette:p.keepSilhouette,cost:packed.cells,diameter:frustum.intersectsSphere(ball)&&camera.isPerspectiveCamera?ball.radius*height*camera.projectionMatrix.elements[5]/Math.max(.1,ball.center.distanceTo(camera.position)):0}))
  const {plans,used}=allocate(demand,budget)
  Object.assign(output,{frames:output.frames+1,used,mesh:0,hybrid:0,gaussian:0})
  for(const {group,p,mesh,cloud,ball} of nodes){
   group.rotation.z=seconds===0?0:.006*Math.sin(seconds*1.8+p.x*.39+p.z*.18)*Math.sin(Math.min(1,seconds)*1.570796)

   const mode=plans.get(p.id)
   output[mode]++
   mesh.visible=mode!=='gaussian';mesh.geometry=mode==='mesh'?solid:frame
   cloud.visible=mode!=='mesh'
   if(cloud.visible){
    const offset=camera.position.clone().sub(ball.center)
    const index=(Math.round((Math.atan2(offset.x,offset.z)-p.rotation)*4/Math.PI)%8+8)%8
    if(!sectors.has(index))sectors.set(index,layer(raw,index,packed))
    cloud.geometry=sectors.get(index)
   }
  }
  output.sectorBytes=sectors.size*raw.length
 }
 function dispose(){for(const {group,mesh,cloud} of nodes){group.removeFromParent();mesh.material.dispose();cloud.material.dispose()}for(const g of [solid,frame,...sectors.values()])g.dispose();sectors.clear()}
 return {update,output,dispose}
}
