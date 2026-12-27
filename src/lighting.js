import {skyDome,foliage} from './day.js'
import {facade} from './facade.js'
import {pane} from './pane.js'
import * as T from 'three'
import {probes} from './probes.js'
import {planar,boxProjection} from './optics.js'
import {validate,zoneClip} from './contract.js'
export function lighting(scene,gl,plan,s,{bytes,second=bytes,profile:o}){
 validate(plan,o)
 const H=o.shadowSpan
 const sky=skyDome(plan);scene.add(sky)
 const [x,y,z,c,i]=plan.sun,sun=new T.DirectionalLight(c,i)
 sun.position.set(x*2,y*2,z*2);sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-H,right:H,top:H,bottom:-H,near:3,far:o.shadowFar});sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.mapSize.set(o.shadowSize,o.shadowSize);sun.shadow.normalBias=.007;sun.shadow.bias=-.00007;sun.shadow.radius=2.2
 scene.add(sun)
 const bulbs=[];for(let [x,y,z,i,r,col] of plan.practicals){let l=new T.PointLight(col??plan.lighting.temperature,i,r);l.position.set(x,y,z);scene.add(l);bulbs.push([l,i])}
 const fill=new T.HemisphereLight(0xbfd9ff,0xead7b4,.85)
 scene.add(fill)
 gl.shadowMap.autoUpdate=false;gl.shadowMap.needsUpdate=true
 scene.updateMatrixWorld(true)
 foliage(scene,o.foliage)
 const panes=[]
 scene.traverse(o=>{if(o.isMesh&&o.material.transparent){panes.push(o);o.visible=false}})
 function probe(x,y,z){
 const env=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType})
 const cube=new T.CubeCamera(.05,200,env);cube.position.set(x,y,z);cube.update(gl,scene)
 return env.texture
 }

 scene.environment=probe(...o.exterior);scene.environmentIntensity=.58
 const cubes=o.interiors.map(point=>probe(...point))
 const [indoor,wash=indoor,bed=indoor]=cubes
 const settings=o
 for(let o of panes){
 const region=settings.classify(o.userData.assembly)
 o.visible=true;o.material.customProgramCacheKey=()=>region.screen?'shower':'window';o.material.envMapIntensity=1.1;o.material.forceSinglePass=true;o.material.side=T.FrontSide
 const live=region.screen?pane(o,s):region.facade?facade(o,s,settings.frontCut??-Infinity):null
 o.material.onBeforeCompile=h=>{
 h.uniforms.paneProbe={value:scene.environment};h.uniforms.showerProbe={value:wash};h.uniforms.loungeProbe={value:indoor};h.uniforms.bedProbe={value:bed}
 h.vertexShader='varying vec3 panePoint;\n'+h.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\npanePoint=(modelMatrix*vec4(transformed,1.)).xyz;')
 h.fragmentShader='varying vec3 panePoint;uniform samplerCube paneProbe,showerProbe,loungeProbe,bedProbe;\n'+boxProjection+'\n'+h.fragmentShader.replace('#include <opaque_fragment>',`
 bool screen=${region.screen?'true':'false'};
 // Single front surface of a closed 12 mm slab, air on both sides. The
 // far interface contributes incoherent Fresnel, with no refraction offset.
 float mu=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
 float f=.041285+.958715*pow(1.-mu,5.);
 float R=2.*f/(1.+f);
 float path=.012*inversesqrt(1.-(1.-mu*mu)/(1.51*1.51));
 float loss=(1.-R)*(1.-exp(-path*(screen?.49:.72)));
 diffuseColor.a=R+loss;
 vec3 rd=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
 vec3 nw=inverseTransformDirection(normal,viewMatrix);
 bool inward=dot(panePoint.xz,nw.xz)<0.;
 vec3 local;

 ${settings.glassVolume??'local=textureCube(paneProbe,rd).rgb;'}
 outgoingLight=mix(local,outgoingLight,.055)*R/(R+loss);
 #include <opaque_fragment>`);live?.(h)}}
 const closed=probes(bytes,plan.grid),open=second===bytes?closed:probes(second,plan.grid),gain={value:1},progress={value:0}
 s.probeStats=[closed.stats,open.stats]

 const {lo,hi,counts}=plan.grid
 const solar={value:new T.Vector3(1,1,1)}, dims=counts.map(x=>x+'.').join(',')
 const clip=o.clip?.(closed.step)??zoneClip(plan.grid,closed.step)
 s.lighting={sky,sun,fill,bulbs,cubes,solar}
 const seen=new Set()
 for(let [key,f] of Object.entries(plan.assemblies)){
 const region=settings.classify(key);if(region.skip)continue
 scene.getObjectByName(key).traverse(o=>{
 if(!o.isMesh||!o.material.isMeshStandardMaterial||o.material.transparent||o.isInstancedMesh)return
 const m=o.material
 if(region.room){o.material=m.clone();o.material.envMap=cubes[region.probe]??indoor;o.material.envMapIntensity=.95}
 const p=o.material
 if(seen.has(p))return
 seen.add(p)
 const optics=p.name===plan.mirror?.material?planar(o,plan.mirror,s):null
 p.customProgramCacheKey=()=> optics?'planar':region.screen?'wash-gi':'region-gi'
 p.onBeforeCompile=h=>{
 Object.assign(h.uniforms,{solar,ambientField:closed.sky,bounceField:closed.bounce,openSky:open.sky,openBounce:open.bounce,opening:progress,gi:gain})
 h.vertexShader='varying vec3 worldPt;\n'+h.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nworldPt=(modelMatrix*vec4(transformed,1.)).xyz;')
 if(settings.pendant)h.fragmentShader=h.fragmentShader.replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin.replace('getPointLightInfo( pointLight, geometryPosition, directLight );',`
 getPointLightInfo( pointLight, geometryPosition, directLight );
 // Analytic umbra from the spherical pendant diffuser.
 if(pointLight.distance==float(${settings.pendant.range})){
 vec3 toOpal=normalize(worldPt-vec3(${plan.practicals[settings.pendant.index].slice(0,3).join(',')}));
 directLight.color*=1.-smoothstep(float(${settings.pendant.inner}),float(${settings.pendant.outer}),toOpal.y);
 }`))
 h.fragmentShader=`varying vec3 worldPt;
 uniform highp sampler3D ambientField,bounceField,openSky,openBounce;
 uniform vec3 solar;uniform float gi,opening;
 vec3 readAxis(vec3 p,float k){
 p.z=(p.z+k)/6.;
 vec4 a=texture(ambientField,p);
 vec3 base=a.rgb+gi*texture(bounceField,p).rgb;
 if(opening>.001)return mix(base,texture(openSky,p).rgb+gi*texture(openBounce,p).rgb,opening);
 return base;}
 `+h.fragmentShader.replace('#include <lights_fragment_end>',`
 vec3 wn=inverseTransformDirection(normal,viewMatrix);

 ${settings.boundary??'float weight=1.;'}
 if(weight>.0){
 vec3 grid=clamp((worldPt+.08*wn-vec3(${lo.join(',')}))/vec3(${closed.step.join(',')}),vec3(.0),vec3(${counts.map(x=>(x-1)+'.').join(',')}));
 ${clip}
 vec3 pt=(grid+.5)/vec3(${dims});
 vec3 axis=vec3(1.,3.,5.)-step(vec3(0.),wn);
 vec3 w=wn*wn;
 vec3 li=w.x*readAxis(pt,axis.x)+w.y*readAxis(pt,axis.y)+w.z*readAxis(pt,axis.z);

 ${settings.fill?.(key)??''}
 li*=solar;
 irradiance=mix(irradiance,PI*li*vec3(1.045,1.10,1.18),weight);iblIrradiance*=1.-weight;
 }
 #include <lights_fragment_end>`)
 optics?.(h);settings.finish?.(h,p,key)
 };p.needsUpdate=true
 })
 }
 return ()=>{gain.value=s.gi;progress.value=s.door}
}
