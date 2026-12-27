// SurfaceInk finish for broad mineral planes. Derivatives stay local to
// the unwrapped metric chart, avoiding seams from randomizing texture tiles.
export function mineralFinish(material){
 if(!material.map||!material.normalMap)throw Error('A mapped mineral substrate is required')
 const upstream=material.onBeforeCompile
 const key=material.customProgramCacheKey()
 material.customProgramCacheKey=()=>key+'|mineral-1'
 material.onBeforeCompile=(shader,renderer)=>{
   upstream.call(material,shader,renderer)
   const hook='#include <map_fragment>'
   if(!shader.fragmentShader.includes(hook))throw Error('Missing mineral surface hook')
   shader.fragmentShader=shader.fragmentShader.replace(hook,`
     #ifdef USE_MAP
      vec2 sheet=vMapUv;
      mat2 rotation=mat2(.71934,.69466,-.69466,.71934);
      vec3 course=texture2D(map,sheet).rgb;
      vec3 matrix=texture2D(map,rotation*sheet*.663+vec2(.76,.21)).rgb;
      vec3 grit=texture2D(map,sheet.yx*3.62+vec2(.39,.11)).rgb;
      vec3 mixStone=course*.36+matrix*.47+grit*.17;
      diffuseColor.rgb*=mixStone;
     #endif
   `)
 }
}
