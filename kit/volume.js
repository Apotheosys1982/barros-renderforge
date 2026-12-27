// Parameterize the local box projection already used by the courtyard profile.
// The lighting pass owns these three samplers. Never accept shader text from data.
export function glazingRooms(volumes,probes){
 const names=['loungeProbe','showerProbe','bedProbe']
 if(!Array.isArray(volumes)||!volumes.length||volumes.length>names.length||probes?.length!==volumes.length)
   throw Error('Invalid reflection volumes')
 const vec=xyz=>'vec3('+xyz.map(x=>x.toFixed(6)).join(',')+')'
 const tests=volumes.map((bounds,i)=>{
   const point=probes[i]
   if(bounds?.length!==6||point?.length!==3||![...bounds,...point].every(Number.isFinite)||
      point.some((v,k)=>v<=bounds[k]||v>=bounds[k+3]))throw Error('Probe outside volume')
   const a=vec(bounds.slice(0,3)),b=vec(bounds.slice(3))
   return 'if(all(greaterThanEqual(panePoint,'+a+'-vec3(.18)))&&all(lessThanEqual(panePoint,'+b+'+vec3(.18)))){'+
   'rd=boxDir(rd,panePoint,'+a+','+b+','+vec(point)+');local=textureCube('+names[i]+',rd).rgb;}'
 })
 return 'if(inward){'+tests.join('else ')+'else local=textureCube(loungeProbe,rd).rgb;}else local=textureCube(paneProbe,rd).rgb;'
}
