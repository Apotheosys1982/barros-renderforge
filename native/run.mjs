import {validateGrid} from '../src/contract.js'
import {fileURLToPath} from 'node:url'
import {execFileSync as run} from 'node:child_process'
import fs from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
const hash=b=>createHash('sha256').update(b).digest('hex')
export function transport(plan,geometry,cache,{threads=3,spp=plan.transport.spp,bounces=plan.transport.bounces}={}){
 const {grid,practicals,lighting}=plan
 validateGrid({...grid,zones:grid.zones??[]})
 const n=practicals.length+1,xyz=grid.counts
 if(![n,threads,spp,bounces].every(Number.isInteger)||n<2||n>127||threads<1||threads>8||spp<1||spp>4096||bounces<1||bounces>16||geometry.length<=56*n||(geometry.length-n*56)%72)throw Error('Invalid transport input')
 const cpp=fileURLToPath(new URL('./transport.cpp',import.meta.url))
 fs.mkdirSync(cache,{recursive:true})
 const work=fs.mkdtempSync(join(cache,'job-'))
 const flags=['-std=c++17','-O3','-ffp-contract=off',...xyz.map((v,i)=>'-DRF_'+'XYZ'[i]+'='+v)]
 const id=hash(fs.readFileSync(cpp)+JSON.stringify([flags,process.arch,process.platform,run('clang++',['--version']).toString()]))
 const bin=join(cache,'solver-'+id)
 const start=Date.now()
 try{
 if(!fs.existsSync(bin)){
 run('clang++',[...flags,cpp,'-o',join(work,'solver')])
 fs.renameSync(join(work,'solver'),bin)
 }
 fs.writeFileSync(join(work,'geometry.bin'),geometry)
 run(bin,[n,spp,bounces,threads,'field.raw',...grid.lo,...grid.hi,...lighting.sky,...lighting.horizon].map(String),{cwd:work,stdio:'inherit'})
 const bytes=fs.readFileSync(join(work,'field.raw'))
 if(bytes.length!==xyz.reduce((a,b)=>a*b)*6*32)throw Error('Transport byte count '+bytes.length)
 return {bytes,receipt:{xyz,spp,bounces,threads,flags,geometry:hash(geometry),solver:hash(fs.readFileSync(bin)),source:hash(fs.readFileSync(cpp)),field:hash(bytes),ms:Date.now()-start}}
 }finally{fs.rmSync(work,{recursive:true,force:true})}
}
