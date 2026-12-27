import {highlightSpread} from "./photographic.js"
import * as T from 'three'
const clamp=T.MathUtils.clamp
export function observer(){
 let fast=0,slow=0,focus=.25,balance=0
 return (dt,ev,dioptres,chroma=0)=>{
  if(![dt,ev,dioptres,chroma].every(Number.isFinite)||dt<0||dioptres<0)throw RangeError('invalid observation')
  const adapt=(v,target,tau)=>v+(target-v)*(-Math.expm1(-dt/tau))
  const desired=clamp((Math.log2(.29)-ev)*.44,-1.25,.90)
  fast=adapt(fast,desired,desired<fast?.17:.43)
  slow=adapt(slow,desired,desired<slow?1.6:3.5)
  focus=adapt(focus,clamp(dioptres,.02,4),.22)
  balance=adapt(balance,clamp(chroma,-1,1)*.06,3)
  return {gain:2**(.67*fast+.33*slow),fast,slow,pupil:clamp(4+2*fast,2,6),focus,balance}
 }
}
// Seed immediately. During motion, keep the last complete measurement
// until the GPU fence resolves. Never build a queue of obsolete samples.
export function exposureReader(gl,tiny,receive){
 let pending=false, generation=0, seed=true, sync=!gl.readRenderTargetPixelsAsync
 return {
  ready:()=>!pending,
  reset(){generation++;seed=true;pending=false},
  read(){
   if(pending)return
   const bytes=new Uint8Array(4), token=generation
   if(seed||sync){
    gl.readRenderTargetPixels(tiny,0,0,1,1,bytes)
    seed=false;receive(bytes);return
   }
   pending=true
   gl.readRenderTargetPixelsAsync(tiny,0,0,1,1,bytes).then(()=>{
    if(token===generation)receive(bytes)
   },()=>{if(token===generation)sync=true}).finally(()=>{
    if(token===generation)pending=false
   })
  }
 }
}
// Lazy target isolates the legacy MSAA resolve and display path.
export function createVision(gl,display,ortho,source,samples){
 if(typeof source!=='string'||!source.includes('vec3 perceive('))throw TypeError('optical shader required')
 const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples,depthTexture:new T.DepthTexture(1,1)})
 const tiny=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
 const {vertexShader,fragmentShader}=display
 const uniforms={hdr:{value:target.texture},depthMap:{value:target.depthTexture},clipInv:{value:new T.Vector2()},texel:{value:new T.Vector2()},pupil:{value:4},focus:{value:.25},balance:{value:0}}
 const plane=new T.PlaneGeometry(2,2)
 const pass=fragmentShader=>new T.Mesh(plane,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,depthTest:false,depthWrite:false}))
 const meter=pass(`uniform sampler2D hdr,depthMap;uniform vec2 clipInv;
 void main(){
 float ev=0.,tint=0.;
 for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){
 vec3 c=texture2D(hdr,vec2(.5)+vec2(x,y)*.16).rgb;
 ev+=log2(max(.0001,dot(c,vec3(.2126,.7152,.0722))));
 tint+=(c.r-c.b)/(.02+c.r+c.b);
 }
 float d=mix(clipInv.x,clipInv.y,texture2D(depthMap,vec2(.5)).x);
 gl_FragColor=vec4((ev/25.+12.)/20.,sqrt(max(0.,d)*.25),.5+tint/50.,1.);
 }`)
 const lens=pass(fragmentShader.replace(highlightSpread,'').replace('void main()',source+'\nvoid main()').replace('texture2D(hdr,st).rgb','perceive(st)'))
 let age=1,adapt=observer(),ev=0,d=0,chroma=0
 const meterRead=exposureReader(gl,tiny,pixel=>{
   ev=pixel[0]*20/255-12;d=4*(pixel[1]/255)**2;chroma=pixel[2]*2/255-1
 })
 return {
  reset(){meterRead.reset();age=1;adapt=observer()},
  render(scene,camera,w,h,dt,exposure){
   if(!camera.isPerspectiveCamera)throw TypeError('perspective required')
   target.setSize(w,h)
   uniforms.clipInv.value.set(1/camera.near,1/camera.far)
   uniforms.texel.value.set(1/w,1/h)
   gl.setRenderTarget(target);gl.render(scene,camera)
   age+=dt
   if(age>=.12&&meterRead.ready()){
    gl.setRenderTarget(tiny);gl.render(meter,ortho)
    meterRead.read();age=0
   }
   const result=adapt(dt,ev,d,chroma)
   for(const k of ['focus','pupil','balance'])uniforms[k].value=result[k]
   gl.toneMappingExposure=exposure*result.gain
   gl.setRenderTarget(null);gl.render(lens,ortho)
   return {...result,ev,d,chroma,exposure:gl.toneMappingExposure}
  },
  dispose(){meterRead.reset();target.dispose();tiny.dispose();meter.material.dispose();lens.material.dispose();plane.dispose()}
 }
}
