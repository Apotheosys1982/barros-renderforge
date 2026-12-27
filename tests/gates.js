import assert from 'node:assert/strict'
import * as T from 'three'
import {validateGrid,decode} from '../src/index.js'
import {probes} from '../src/probes.js'
import {encode} from '../src/encode.js'
import {atelier} from '../kit/furniture.js'
import {hidden} from '../src/residency.js'
for (const counts of [[3,4,5],[6,2,4]]){
 const grid={lo:[-1,0,-4],hi:[1,9,3],counts,zones:[[-1,-4,1,3]]}
 validateGrid(grid)
 const field=new Uint8Array(counts.reduce((p,n)=>p*n,192))
 assert.throws(()=>probes(field.slice(1),grid))
 new Float32Array(field.buffer)[0]=NaN
 assert.throws(()=>probes(field,grid))
 for (const counts of [[0,1,2],[2,2,2.5],[192,96,192]])assert.throws(()=>validateGrid({...grid,counts}))
 const scene=new T.Scene(),tag='unit'+counts[0]
 const bytes=await encode('set',({tag:bind,mat})=>bind(tag).add(new T.Mesh(new T.BoxGeometry(...counts),mat('plaster'))),{assemblies:{[tag]:{zone:'set'}},materials:{}})
 await decode(bytes,scene,()=>new T.MeshStandardMaterial(),[])
 assert.deepEqual(new T.Box3().setFromObject(scene).getSize(new T.Vector3()).toArray(),counts)
}
const o=new T.Box3(new T.Vector3(3,.3,-.1),new T.Vector3(4,1,.1))
assert.equal(hidden(o,new T.Vector3(0,1,0),[[0,2,-2,2]],3),true)
assert.equal(hidden(o,new T.Vector3(0,1,0),[],3),false)
console.log('PASS two topology roundtrips, invalid grids, corrupt fields and occlusion controls')

import './lineage.mjs'

import {allocate,observer} from '../src/index.js'
import {separation,envelope} from '../kit/clearance.js'
import {meadow} from '../kit/meadow.js'
const mixed=[{id:'a',diameter:401,cost:4},{id:'b',diameter:90,cost:3},{id:'c',physical:true,diameter:400,cost:3}]
assert.deepEqual([...allocate(mixed,{cells:7}).plans.values()],['hybrid','mesh','gaussian'])
assert.equal(allocate(mixed,{cells:0}).used,0)
assert.throws(()=>allocate([...mixed,mixed[0]],{cells:8}))
const eye=observer(),low=eye(1,-4,.125),high=eye(.4,2,2)
assert.ok(low.gain>1&&high.gain<1&&high.focus>low.focus&&high.pupil<low.pupil)
assert.throws(()=>eye(-1,2,2))
const grass=meadow({centres:[[0,0,0,1]],seed:2,base:0x556622,tip:0xddee88})
const shape=envelope([grass.geometry]),root={x:0,y:0,z:0,h:1,size:1},wall=[{x:0,z:0,w:6,d:.2}]
assert.throws(()=>separation(shape,root,wall,0),/barrier/)
assert.throws(()=>separation(shape,{...root,y:.01,z:4},wall,0),/unrooted/)
assert.ok(separation(shape,{...root,z:-2},wall,0)>.1)
console.log('PASS hybrid budgets, observer adaptation, root and canopy clearance')

import {transplant} from '../kit/scatter.js'
import {residency} from '../src/residency.js'
import {mineralFinish} from '../kit/mineral.js'
{
 const parent=new T.Group(),mesh=new T.InstancedMesh(new T.BoxGeometry(.12,.2,.1),new T.MeshStandardMaterial(),1)
 const region={x:7,z:-10,y:.425,w:3,d:1.8,size:1,density:6}
 assert.equal(transplant(parent,mesh,[region],132),32)
 for(let i=0;i<parent.children[0].count;i++){
  const transform=new T.Matrix4()
  parent.children[0].getMatrixAt(i,transform)
  const bounds=mesh.geometry.boundingBox.clone().applyMatrix4(transform)
  assert(Math.abs(bounds.min.y-(region.y-.003))<1e-6)
  assert(bounds.min.x>=5.5&&bounds.max.x<=8.5&&bounds.min.z>=-10.9&&bounds.max.z<=-9.1)
 }
 assert.throws(()=>transplant(parent,mesh,[{...region,density:Infinity}]))
 assert.throws(()=>transplant(parent,mesh,[{...region,density:1e6}]))
 assert.throws(()=>mineralFinish(mesh.material))
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(55,1,.1,40)
 scene.add(parent)
 const spec={assemblies:{},resources:{canopy:'',locate:()=>1,priority:{1:1},exteriorCell:1,occluders:[],budgetMS:33}}
 const api=residency({scene,spec,cam,gl:{info:{memory:{geometries:1}},shadowMap:{}},s:{}})
 let draws=0;api.render(()=>draws++)
 assert.equal(draws,1)
}
console.log('PASS attached detail, bounds, budget, material and missing canopy controls')

import {fitRun} from '../kit/fit.js'
import {glazingRooms} from '../kit/volume.js'
import {planting} from '../kit/planting.js'
{
 const src=new T.Group()
 for(let i=0;i<4;i++){
   const slab=new T.Mesh(new T.BoxGeometry(.99,1,.5),new T.MeshStandardMaterial())
   slab.geometry.translate(.5+i,.5,.25)
   src.add(slab)
 }
 const a=fitRun(src,{width:3,base:[2,0,-5],bays:[[.99,2]]})
 const b=fitRun(src,{width:4.1,base:[1,1,1],yaw:Math.PI/2})
 assert.equal(a.children.length,3);assert.equal(b.children.length,4)
 assert(Math.abs(new T.Box3().setFromObject(b).getSize(new T.Vector3()).z-4.1)<1e-5)
 assert.equal(src.children.length,4)
 assert.throws(()=>fitRun(src,{width:.5,base:[0,0,0]}))
 assert.throws(()=>fitRun(src,{width:3,base:[0,0,0],bays:[[.6,2],[1.5,2.2]]}))
 assert.throws(()=>glazingRooms([[0,0,0,1,1,1]],[[1,6,5]]))
 assert.match(glazingRooms([[1,1,1,3,3,3]],[[2,2,2]]),/boxDir/)
 const plot=new T.Group()
 planting(plot,()=>new T.MeshStandardMaterial(),[],Array.from({length:25},(_,i)=>[i,.55,-3,.33]),0)
 const species=plot.children.filter(m=>m.name.startsWith('Agave'))
 assert.equal(species.length,4)
 assert.equal(species.reduce((n,m)=>n+m.count,0),25)
 for(const mesh of species)for(let i=0;i<mesh.count;i++){
   const frame=new T.Matrix4();mesh.getMatrixAt(i,frame)
   assert(Math.abs(frame.elements[13]-.538)<1e-6)
 }
}
console.log('PASS static bay fitting, reflection volumes and varied rooted silhouettes')
{
 const {renderScale}=await import('../src/backend.js')
 const {exposureReader}=await import('../src/vision.js')
 assert.equal(renderScale('native',390,844,3),3)
 assert.equal(renderScale('balanced',844,390,3),renderScale('balanced',390,844,3))
 assert.equal(renderScale('balanced',640,360,1),1)
 assert.equal(renderScale('balanced',1920,1080,2),2/3)
 assert.throws(()=>renderScale('balanced',0,844,3))
 const values=[],queue=[]
 const gl={readRenderTargetPixels(...args){args.at(-1)[0]=13},
  readRenderTargetPixelsAsync(...args){return new Promise((resolve,reject)=>queue.push({resolve,reject,data:args.at(-1)}))}}
 const reader=exposureReader(gl,{},v=>values.push(v[0]))
 const flush=()=>new Promise(r=>setImmediate(r))
 reader.read();reader.read();reader.read()
 assert.equal(queue.length,1);assert.equal(reader.ready(),false)
 queue[0].data[0]=44;queue[0].resolve();await flush()
 assert.deepEqual(values,[13,44])
 reader.read();reader.reset();reader.read()
 queue[1].data[0]=200;queue[1].resolve();await flush()
 assert.deepEqual(values,[13,44,13])
 reader.read();queue[2].reject(new Error('unsupported'));await flush()
 reader.read();assert.deepEqual(values,[13,44,13,13])
 console.log('PASS native and portrait scale, delayed exposure, stale and failed readback')
}
