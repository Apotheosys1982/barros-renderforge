// Existing directional visibility channel from the native six-axis probe grid.
export function contact({strength=.4}={}){
 if(!Number.isFinite(strength)||strength<0||strength>1)throw RangeError('contact')
 return h=>{
  const hook='li*=solar;'
  if(!h.fragmentShader.includes(hook))throw Error('Missing radiance hook')
  h.fragmentShader=h.fragmentShader.replace(hook,`
   float vis=0.;
   for(int n=0;n<3;n++){
    vec3 coord=vec3(pt.xy,(pt.z+axis[n])/6.);
    vis+=w[n]*texture(ambientField,coord).a;
   }
   li*=mix(1.,smoothstep(.01,.77,vis),float(${strength}));
   li*=solar;`)
 }
}
