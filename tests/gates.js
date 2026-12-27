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
