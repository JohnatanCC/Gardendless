"""Ossos do Girassol: diz quanto cada osso puxa cada ponto e leva o modelo para o tamanho do jogo.

As pétalas dividem oito ossos em volta do rosto. Cada ponto segue os dois mais próximos, então as onze
pétalas abrem e fecham juntas sem precisar separar uma da outra."""
import sys,json,numpy as np; X=sys.argv[-1]+'/'
z=np.load(X+'partes.npz'); V,Nn,U,F,C,inv=[z[k] for k in ['V','Nn','U','F','C','inv']]; n=len(V); SC=.55
ss=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); BASE=np.array([.0,.04,-.952]); CX,CZ,RX,RZ=.02,.135,.5,.41
J={'raiz':(None,(0,.04,-.93)),'caule':('raiz',(0,.04,-.76)),'caule2':('caule',(-.01,.05,-.52)),'cabeca':('caule2',(.0,.06,-.27))}
for i in range(8): a=i*np.pi/4; J[f'petala{i}']=('cabeca',(CX+1.04*RX*np.cos(a),-.05,CZ+1.04*RZ*np.sin(a)))
J|={'folhinhaE':('caule',(-.09,.05,-.6)),'folhinhaD':('caule',(.08,.05,-.6)),'folhaE':('raiz',(-.12,.0,-.86)),'folhaD':('raiz',(.14,.0,-.86)),'folhaF':('raiz',(.02,-.14,-.86)),'folhaT':('raiz',(.02,.14,-.86))}
N={k:i for i,k in enumerate(J)}; w=np.zeros((n,len(J))); r,g,b=C.T; x,y,zz=V.T
flor=(g<=r)&(zz>-.6)|(zz>-.14); raio=np.hypot(x-BASE[0],y-BASE[1]); chao=~flor&(zz<-.62)&(raio>.12)
# caule, da terra até atrás do rosto
a,b2,c=ss(zz,-.84,-.70),ss(zz,-.62,-.44),ss(zz,-.36,-.22); k=~flor
w[k,N['raiz']]=(1-a)[k]; w[k,N['caule']]=(a*(1-b2))[k]; w[k,N['caule2']]=(a*b2*(1-c))[k]; w[k,N['cabeca']]=(a*b2*c)[k]
# folhinhas do caule
for nome,v in (('folhinhaE',-(x+.02)),('folhinhaD',x+.0)): m=(ss(v,.08,.15)*(zz>-.64)*(zz<-.36))*k; w*=(1-m)[:,None]; w[:,N[nome]]+=m
# folhas do chão: a ponta acompanha a folha e o meio fica preso no caule
o=np.stack([x-BASE[0],y-BASE[1]],1)/(raio[:,None]+1e-9); p=ss(raio,.13,.42); w[chao]=0
for nome,v in (('folhaE',-o[:,0]),('folhaD',o[:,0]),('folhaF',-o[:,1]),('folhaT',o[:,1])): w[chao,N[nome]]=(np.maximum(v,0)**2*p)[chao]
w[chao,N['raiz']]=1-p[chao]
# rosto preso na cabeça e pétalas cada vez mais soltas para a ponta
R=np.hypot((x-CX)/RX,(zz-CZ)/RZ); solto=ss(R,1.02,1.5); ang=np.arctan2((zz-CZ)/RZ,(x-CX)/RX)/(np.pi/4)%8; i0=ang.astype(int)%8; f=ang-np.floor(ang); idx=np.where(flor)[0]; w[idx]=0
w[idx,N['cabeca']]=(1-solto)[idx]
for i,q in ((i0,1-f),((i0+1)%8,f)): w[idx,N['petala0']+i[idx]]+=(solto*q)[idx]
# amacia onde uma peça encosta na outra, para a emenda não rasgar
T=inv[F]; e=np.unique(np.sort(np.concatenate([T[:,:2],T[:,1:],T[:,[0,2]]]),1),axis=0); u=np.zeros((inv.max()+1,len(J))); u[inv]=w; g_=np.maximum(np.bincount(e.ravel(),minlength=len(u)),1)[:,None]
for _ in range(30): u=np.stack([np.bincount(e[:,0],u[e[:,1],i],len(u))+np.bincount(e[:,1],u[e[:,0],i],len(u)) for i in range(len(J))],1)/g_
w=u[inv]; w/=w.sum(1,keepdims=True); print({k_:int((w[:,i]>.5).sum()) for k_,i in N.items()})
qi=np.argsort(-w,1)[:,:4]; ww=np.take_along_axis(w,qi,1); ww/=ww.sum(1,keepdims=True); qi=np.where(ww>0,qi,0)
jogo=lambda p:(lambda p:np.stack([p[...,0],p[...,2],-p[...,1]],-1)*SC)(np.asarray(p,float)-BASE); giro=lambda v:np.stack([v[...,0],v[...,2],-v[...,1]],-1)
B=jogo(V); ar=np.linalg.norm(w[F[:,0]]-w[F[:,1]],axis=1); print('maior salto de peso entre vizinhos',ar.max().round(2),(ar>.3).sum())
B.astype('<f4').tofile(X+'P.bin'); giro(Nn).astype('<f4').tofile(X+'N.bin'); np.c_[U[:,0],1-U[:,1]].astype('<f4').tofile(X+'U.bin'); F.astype('<u4').tofile(X+'I.bin'); qi.astype('u1').tofile(X+'J.bin'); ww.astype('<f4').tofile(X+'W.bin')
json.dump({k_:dict(pai=p_,pos=(jogo(o_)-(jogo(J[p_][1]) if p_ else 0)).tolist(),abs=jogo(o_).tolist()) for k_,(p_,o_) in J.items()},open(X+'bones.json','w'))
print('tamanho',B.min(0).round(2),B.max(0).round(2))
O=json.load(open(X+'olhos.json')); r5=lambda v:np.asarray(v).round(4).tolist()
print('MEDIDAS',json.dumps(dict(rosto=r5(jogo((CX,-.28,CZ))),olhos=[dict(center=r5(jogo(e['c'])),right=r5(giro(np.array(e['dir']))),up=r5(giro(np.array(e['up']))),radii=r5(np.array(e['r'])*SC),tilt=round(e['t'],4)) for e in O])))
