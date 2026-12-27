// Review profile only. Apply in scene-linear space before the shared highlight shoulder.
export const photographicResponse = `
 vec3 radiance=max(gl_FragColor.rgb,vec3(0.));
 float yLinear=dot(radiance,vec3(.2126,.7152,.0722));
 float lift=.47/(1.+12.*yLinear);
 gl_FragColor.rgb=radiance*(1.+lift);
`

// Two sparse rings. Keep the zero-frequency gain at one. Only scatter
// energy above diffuse white. The observer already has its own lens.
export const highlightSpread = `
 vec2 pitchPx=vec2(1.)/vec2(textureSize(hdr,0));
 vec3 surplus=max(gl_FragColor.rgb-vec3(1.),vec3(0.));
 vec3 deltaLight=vec3(0.);
 for(int i=0;i<12;i++){
   float a=float(i)*2.399963;
   vec2 d=vec2(cos(a),sin(a))*(i<6?2.1:6.5);
   vec3 neighbor=texture2D(hdr,st+d*pitchPx).rgb*vec3(.96,1.,1.035);
   deltaLight+=clamp(max(neighbor-vec3(1.),vec3(0.))-surplus,vec3(-5.),vec3(5.))*(i<6?.005:.0017);
 }
 gl_FragColor.rgb+=deltaLight;
`
