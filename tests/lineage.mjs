import {createHash} from 'node:crypto'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const read=f=>JSON.parse(fs.readFileSync(f))
const hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const paths=read('LINEAGE.json').files
for(const d of ['src','kit','native'])for(const f of fs.readdirSync(d)){
 const k=d+'/'+f
 assert.equal(hash(k),paths[k].implementation,k)
}
const b=read('BLACKBOX.json')
// The release receipt describes rc.5 permanently. The new execution is separate.
const trial=read('VIS-002.json')
assert.equal(hash('BLACKBOX.json'),trial.baselineReceipt)
assert.equal(hash('LINEAGE.json'),trial.lineage)
assert.equal(trial.promotion,false)
for(const [key,h] of Object.entries(trial.changes)){
 assert.equal(hash(key),h.candidate)
 if(h.previous)assert.ok(Object.values(b.inputs).some(x=>x[key]===h.previous))
}
for(const [id,files] of Object.entries(b.inputs)){
 for(const [k,h] of Object.entries(files))assert.equal(trial.changes[k]?.previous??hash(k),h,id+' '+k)
 for(const module of ['backend','lighting','look','materials','probes','day','optics'])assert.ok(files['src/'+module+'.js'])
}
for(const id of ['arroyo','residence'])assert(b.inputs[id])
for(const field of Object.values(b.native))assert.equal(field.source,hash('native/transport.cpp'))
for(const id of ['open','closed'])assert.equal(b.native[id].field,b.native[id].target)
for(const result of Object.values(b.parity)){
 assert.equal(Object.keys(result.views).length,7)
 for(const [id,v] of Object.entries(result.views)){
 assert.deepEqual(v.camera,result.baseline[id].camera)
 assert.equal(v.sha256,result.baseline[id].sha256)
 assert.equal(v.profile,read('package.json').version)
 }
}
console.log('Historical lineage consistent. Fresh executions required for promotion.')
