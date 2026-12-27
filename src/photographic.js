// Review profile only. Apply in scene-linear space before the shared highlight shoulder.
export const photographicResponse = `
 vec3 radiance=max(gl_FragColor.rgb,vec3(0.));
 float yLinear=dot(radiance,vec3(.2126,.7152,.0722));
 float lift=.47/(1.+12.*yLinear);
 gl_FragColor.rgb=radiance*(1.+lift);
`
