import * as T from 'three'
// Batched, rooted, tapered grass tufts. A shared mesh per planting area.
export function meadow({centres,seed,base,tip}){
 const positions=[],colors=[],indices=[]
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const a=new T.Color(base),b=new T.Color(tip)
 for(const [x,y,z,h] of centres){
  const tint=a.clone().lerp(b,.33+.65*random())
  for(let i=0;i<74;i++){
   const phi=random()*Math.PI*2,u=Math.sin(phi),v=Math.cos(phi),r=random()
   const height=h*(.56+random()*.52)*(1.-.49*r)
   const blade=h*(.004+.013*random()),gain=.58+random()*.64
   const start=positions.length/3
   for(let j=0;j<=3;j++){
    const t=j/3,off=h*r*(.20+.61*t*t),w=blade*(1-t*.98)
    const c=tint.clone().multiplyScalar(gain*(.12+t*.98))
    for(const side of [-1,1]){
     positions.push(x+u*off+v*w*side,y+height*t*(1.-.49*r*t*t),z+v*off-u*w*side)
     colors.push(c.r,c.g,c.b)
    }
    if(j){const k=start+j*2;indices.push(k-2,k-1,k,k,k-1,k+1)}
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setIndex(indices);g.computeVertexNormals()
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.92}))
 mesh.receiveShadow=mesh.castShadow=true
 return mesh
}
