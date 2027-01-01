// Junta malha, ossos e animações em um .glb: node montar.mjs <pasta de trabalho> <saida.glb>
import {readFileSync} from 'fs'; import {Document,NodeIO} from '@gltf-transform/core';
const [,,d,out]=process.argv; const f=n=>{const b=readFileSync(d+'/'+n);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}; const js=n=>JSON.parse(readFileSync(d+'/'+n));
const D=new Document(),B=D.createBuffer(),A=(t,x,n=false)=>D.createAccessor().setType(t).setArray(x).setBuffer(B).setNormalized(n);
const P=new Float32Array(f('P.bin')),c=P.length/3,W=new Float32Array(f('W.bin')),w8=new Uint8Array(c*4);
for(let i=0;i<c;i++){let s=0,m=0;for(let k=0;k<4;k++){const v=Math.round(W[i*4+k]*255);w8[i*4+k]=v;s+=v;if(W[i*4+k]>W[i*4+m])m=k}w8[i*4+m]+=255-s}
const I=new Uint32Array(f('I.bin'));
const pr=D.createPrimitive().setIndices(A('SCALAR',I)).setAttribute('POSITION',A('VEC3',P)).setAttribute('NORMAL',A('VEC3',new Float32Array(f('N.bin')))).setAttribute('TEXCOORD_0',A('VEC2',new Float32Array(f('U.bin')))).setAttribute('JOINTS_0',A('VEC4',new Uint8Array(f('J.bin')))).setAttribute('WEIGHTS_0',A('VEC4',w8,true));
const mat=D.createMaterial('carnivora').setRoughnessFactor(.8).setMetallicFactor(0); if(process.argv[4])mat.setBaseColorTexture(D.createTexture('p').setImage(readFileSync(process.argv[4])).setMimeType('image/jpeg')); pr.setMaterial(mat);
const bn=js('bones.json'),nodes={},names=Object.keys(bn); for(const k of names){nodes[k]=D.createNode(k).setTranslation(bn[k].pos).setRotation(bn[k].giro??[0,0,0,1]); if(bn[k].pai)nodes[bn[k].pai].addChild(nodes[k])}
// `giro` é a rotação de repouso de um osso da ponta (sem filhos); os outros nascem sem rotação
const ibm=([x,y,z],[a,b,c,d]=[0,0,0,1])=>{const r=[1-2*(b*b+c*c),2*(a*b+c*d),2*(a*c-b*d),2*(a*b-c*d),1-2*(a*a+c*c),2*(b*c+a*d),2*(a*c+b*d),2*(b*c-a*d),1-2*(a*a+b*b)]; const t=k=>-(r[k]*x+r[k+1]*y+r[k+2]*z); return [r[0],r[3],r[6],0,r[1],r[4],r[7],0,r[2],r[5],r[8],0,t(0),t(3),t(6),1]};
const ib=new Float32Array(names.length*16); names.forEach((k,i)=>{const m=ibm(bn[k].abs,bn[k].giro); ib.set(m,i*16)});
const sk=D.createSkin('ossos').setSkeleton(nodes.raiz).setInverseBindMatrices(A('MAT4',ib)); names.forEach(k=>sk.addJoint(nodes[k]));
const mesh=D.createNode('malha_corpo').setMesh(D.createMesh('corpo').addPrimitive(pr)).setSkin(sk); D.createScene().addChild(nodes.raiz).addChild(mesh);
for(const cl of js('clips.json')){const an=D.createAnimation(cl.nome),t=A('SCALAR',new Float32Array(cl.t));for(const [o,p,v] of cl.canais){const s=D.createAnimationSampler().setInput(t).setOutput(A(p=='rotation'?'VEC4':'VEC3',new Float32Array(v)));an.addSampler(s).addChannel(D.createAnimationChannel().setTargetNode(nodes[o]).setTargetPath(p).setSampler(s))}}
await new NodeIO().write(out,D); console.log('vertices',c,'triangulos',I.length/3);
