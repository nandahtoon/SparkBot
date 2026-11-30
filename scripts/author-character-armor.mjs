// Original authored loft geometry, deterministic; no external packages or textures.
import { readFileSync, writeFileSync } from 'node:fs';
function authorArmor(){
 const bytes=[];const bufferViews=[],accessors=[],meshes=[],nodes=[];
 const append=(values,kind,type,count,min,max)=>{
  while(bytes.length%4)bytes.push(0);
  const start=bytes.length, size=kind===5126?4:2, arr=new ArrayBuffer(values.length*size), dv=new DataView(arr);
  values.forEach((v,i)=>kind===5126?dv.setFloat32(i*4,v,true):dv.setUint16(i*2,v,true));
  bytes.push(...new Uint8Array(arr));
  const view=bufferViews.push({buffer:0,byteOffset:start,byteLength:arr.byteLength,target:kind===5126?34962:34963})-1;
  return accessors.push({bufferView:view,componentType:kind,count,type,...(min?{min,max}:{})})-1;
 };
 const loft=(name,rings,segments,power)=>{
  const p=[],uv=[],ix=[];
  const sp=(v)=>Math.sign(v)*Math.pow(Math.abs(v),power);
  rings.forEach(([y,rx,rz],j)=>{for(let i=0;i<=segments;i++){const t=i/segments*Math.PI*2;p.push(rx*sp(Math.cos(t)),y,rz*sp(Math.sin(t)));uv.push(i/segments,j/(rings.length-1));}});
  const stride=segments+1;
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<segments;i++){const a=j*stride+i,b=a+stride;ix.push(a,b,b+1,a,b+1,a+1);}
  const cap=(j,top)=>{const c=p.length/3;p.push(0,rings[j][0],0);uv.push(.5,.5);for(let i=0;i<segments;i++){const a=j*stride+i;ix.push(c,...(top?[a+1,a]:[a,a+1]));}};cap(0,false);cap(rings.length-1,true);
  const n=new Array(p.length).fill(0);
  for(let i=0;i<ix.length;i+=3){const [a,b,c]=ix.slice(i,i+3).map(x=>x*3);const u=[p[b]-p[a],p[b+1]-p[a+1],p[b+2]-p[a+2]],v=[p[c]-p[a],p[c+1]-p[a+1],p[c+2]-p[a+2]];const q=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];for(const k of [a,b,c])for(let t=0;t<3;t++)n[k+t]+=q[t];}
  for(let j=0;j<rings.length;j++){const a=j*stride*3,b=(j*stride+segments)*3;for(let t=0;t<3;t++)n[a+t]=n[b+t]=n[a+t]+n[b+t];}
  for(let i=0;i<n.length;i+=3){const len=Math.hypot(n[i],n[i+1],n[i+2])||1;for(let t=0;t<3;t++)n[i+t]/=len;}
  const min=[0,1,2].map(k=>Math.min(...p.filter((_,i)=>i%3===k))),max=[0,1,2].map(k=>Math.max(...p.filter((_,i)=>i%3===k)));
  const attributes={POSITION:append(p,5126,"VEC3",p.length/3,min,max),NORMAL:append(n,5126,"VEC3",p.length/3),TEXCOORD_0:append(uv,5126,"VEC2",uv.length/2)};
  const index=append(ix,5123,"SCALAR",ix.length,[0],[p.length/3-1]);
  const mesh=meshes.push({name,primitives:[{attributes,indices:index,material:0}]})-1;nodes.push({name,mesh});
 };
 const identities={sparkbot:[.46,.405,.74],sprout:[.43,.395,.88],nova:[.445,.40,.96],robobuddy:[.46,.40,.82],learnbot:[.445,.405,.65]};
 for(const [id,[w,d,power]] of Object.entries(identities))for(const [tier,seg] of [["detail",24],["eco",12]]){
  loft(id+"-torso-"+tier,[[-.38,w*.66,d*.66],[-.31,w*.84,d*.85],[-.18,w*.99,d*.99],[.08,w,d],[.24,w*.96,d*.95],[.34,w*.77,d*.77],[.38,w*.59,d*.59]],seg,power);
 }
 for(const [tier,seg] of [["detail",24],["eco",12]]){
  loft("shoulder-"+tier,[[-.065,.098,.104],[-.045,.146,.145],[.005,.158,.154],[.045,.136,.134],[.075,.091,.10]],seg,.63);
  loft("forearm-"+tier,[[-.115,.066,.063],[-.09,.093,.081],[.01,.101,.087],[.095,.082,.072],[.115,.06,.053]],seg,.72);
 }
 const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";let encoded="";for(let i=0;i<bytes.length;i+=3){const x=(bytes[i]<<16)|((bytes[i+1]||0)<<8)|(bytes[i+2]||0);encoded+=alphabet[x>>18]+alphabet[(x>>12)&63]+(i+1<bytes.length?alphabet[(x>>6)&63]:"=")+(i+2<bytes.length?alphabet[x&63]:"=");}
 return {asset:{version:"2.0",generator:"SparkBot V3 original loft authoring v1"},scene:0,scenes:[{nodes:nodes.map((_,i)=>i)}],nodes,meshes,materials:[{name:"Paintable ceramic",pbrMetallicRoughness:{baseColorFactor:[.85,.86,.88,1],metallicFactor:.15,roughnessFactor:.35}}],accessors,bufferViews,buffers:[{byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+encoded}]};
}
const asset=authorArmor();
const json=JSON.stringify(asset)+'\n';
const target=new URL('../src/three/assets/characterArmor.v3.json',import.meta.url);
if(process.argv.includes('--check')){
 if(readFileSync(target,'utf8')!==json)throw Error('Armor source and generated asset differ');
 console.log('Armor source reproducibility PASS:',asset.meshes.length,'meshes');
}else{
 writeFileSync(target,json);
}
if(process.argv.includes('--export')){
 writeFileSync('sparkbot-v3-armor.gltf',json);
 const binary=Buffer.from(asset.buffers[0].uri.split(',')[1],'base64');
 delete asset.buffers[0].uri;
 const j=Buffer.from(JSON.stringify(asset));
 const jl=(j.length+3)&~3,bl=(binary.length+3)&~3;
 const glb=Buffer.alloc(12+8+jl+8+bl);
 glb.writeUInt32LE(0x46546c67,0);glb.writeUInt32LE(2,4);glb.writeUInt32LE(glb.length,8);
 glb.writeUInt32LE(jl,12);glb.writeUInt32LE(0x4e4f534a,16);
 glb.fill(0x20,20,20+jl);j.copy(glb,20);
 glb.writeUInt32LE(bl,20+jl);glb.writeUInt32LE(0x004e4942,24+jl);binary.copy(glb,28+jl);
 writeFileSync('sparkbot-v3-armor.glb',glb);
 console.log('Exported glTF and GLB; library meshes overlap at origin by design, import and select by name.');
}
