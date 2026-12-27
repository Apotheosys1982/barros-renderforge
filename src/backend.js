import {photographicResponse,highlightSpread} from './photographic.js'
import {createVision} from './vision.js'
import * as T from 'three'
// Keep native exact. Balanced uses the same pixel budget in both orientations.
export function renderScale(profile,w,h,dpr){
 if(![w,h,dpr].every(n=>Number.isFinite(n)&&n>0))throw RangeError('Display dimensions')
 return profile==='balanced'?Math.min(dpr,Math.sqrt(1280*720/(w*h))):dpr
}
export function backend(scene,camera,canvas,optics,{photographic=typeof __RF_STUDY__!=='undefined' && __RF_STUDY__}={}){
 const gl=new T.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:true})
 if(!canvas)document.body.prepend(gl.domElement)
 gl.toneMapping=T.ACESFilmicToneMapping
 gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFShadowMap
 const ctx=gl.getContext()
 const supported=Array.from(ctx.getInternalformatParameter(ctx.RENDERBUFFER,ctx.RGBA16F,ctx.SAMPLES))
 if(!ctx.getExtension('EXT_color_buffer_float'))throw Error('WebGL2 float target unavailable')
 const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:Math.max(0,...supported.filter(i=>i<=4))})
 const pass=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 uniforms:{hdr:{value:target.texture}},depthTest:false,depthWrite:false,
 vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`uniform sampler2D hdr;varying vec2 st;
 void main(){gl_FragColor=vec4(texture2D(hdr,st).rgb*vec3(.96,1.,1.035),1.);
 ${photographic?highlightSpread+photographicResponse:''}
 // Retain hue near the upper shoulder before the single display transform.
 float peak=max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b));
 if(peak>1.5)gl_FragColor.rgb*=(1.5+2.35*(1.-exp((1.5-peak)/2.35)))/peak;
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}))
 pass.add(quad)
 let vision
 let profile='native'
 function size(){
 const scale=renderScale(profile,Math.max(1,innerWidth),Math.max(1,innerHeight),devicePixelRatio)
 const w=Math.round(innerWidth*scale),h=Math.round(innerHeight*scale)
 gl.setSize(w,h,false);target.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()
 }
 size();onresize=size
 return {gl,size,use(cam,w,h){camera=cam;gl.setSize(w,h,false);target.setSize(w,h)},setProfile(name){profile=name;size()},target,supported,resetVision(){vision?.dispose();vision=null},render({exposure=1.04,observe=false,dt=0}={}){
 if(!(exposure>0&&exposure<=8))throw RangeError("Exposure")
 if(observe){
  vision??=createVision(gl,quad.material,ortho,optics,target.samples)
  return vision.render(scene,camera,target.width,target.height,dt,exposure)
 }
 gl.toneMappingExposure=exposure
 gl.setRenderTarget(target);gl.render(scene,camera)
 gl.setRenderTarget(null);gl.render(pass,ortho)
 }}
}
