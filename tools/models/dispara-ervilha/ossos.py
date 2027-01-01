"""Ossos da Dispara-ervilha: diz quanto cada osso puxa cada ponto e leva o modelo para o tamanho do jogo."""
import sys,json,numpy as np; X=sys.argv[-1]+'/'
z=np.load(X+'partes.npz'); V,Nn,U,F,C=[z[k].astype(float) if k!='F' else z[k] for k in ['V','Nn','U','F','C']]; n=len(V); SC=.55
ss=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); BASE=np.array([.0205,.03,-.822])
J={'raiz':(None,(.0205,.03,-.80)),'caule':('raiz',(.0205,.03,-.66)),'caule2':('caule',(.0205,.04,-.47)),'cabeca':('caule2',(.0205,.01,-.29)),'boca':('cabeca',(.0205,-.55,.13)),
'folha1':('cabeca',(0,.33,.6)),'folha2':('folha1',(0,.6,.68)),'folha3':('folha2',(0,.82,.38)),
'folhaE':('raiz',(-.12,.03,-.72)),'folhaD':('raiz',(.16,.03,-.72)),'folhaF':('raiz',(.0205,-.12,-.72)),'folhaT':('raiz',(.0205,.18,-.72))}
N={k:i for i,k in enumerate(J)}; w=np.zeros((n,len(J))); r,g,b=C.T; x,y,zz=V.T
escura=(r<.2)&(g>.2); raio=np.hypot(x-BASE[0],y-BASE[1]); cima=(zz>-.15)&escura&(y>.2)
chao=(zz<-.5)&(ss(raio,.13,.16)>0); a=np.clip(ss(zz,-.74,-.6),0,1); b2=ss(zz,-.58,-.40); c=ss(zz,-.36,-.29)
w[:,N['raiz']]=1-a; w[:,N['caule']]=a*(1-b2); w[:,N['caule2']]=a*b2*(1-c); w[:,N['cabeca']]=a*b2*c
# folhas do chão: a ponta acompanha a folha e o meio fica preso no caule
k=chao; o=np.stack([x-BASE[0],y-BASE[1]],1)/(raio[:,None]+1e-9); p=ss(raio,.13,.42); w[k]=0
for nome,v in (('folhaE',-o[:,0]),('folhaD',o[:,0]),('folhaF',-o[:,1]),('folhaT',o[:,1])): w[k,N[nome]]=(np.maximum(v,0)**2*p)[k]
w[k,N['raiz']]=1-p[k]
# boca: do encontro com a cabeça até o bocal
q=V-np.array([.0205,-.88,.09]); DIR=np.array([0,.98,.2])/np.linalg.norm([0,.98,.2]); f=q@DIR; tubo=np.linalg.norm(q-f[:,None]*DIR,axis=1)
k=(f<.36)&(tubo<.4)&(zz>-.3)&~chao; m=(1-ss(f,.12,.36))*k; w*=(1-m)[:,None]; w[:,N['boca']]+=m
# folha de cima: segue a curva da folha
L=np.array([(.27,.58),(.45,.68),(.66,.68),(.82,.45),(.86,.15),(.88,-.1)]); sg=np.linalg.norm(np.diff(L,axis=0),axis=1); cs=np.r_[0,np.cumsum(sg)]
best=np.full(n,9.); s=np.zeros(n)
for i in range(len(sg)):
    d=(L[i+1]-L[i])/sg[i]; pt=V[:,1:]-L[i]; t=np.clip(pt@d,0,sg[i]); dd=np.linalg.norm(pt-t[:,None]*d,axis=1); q_=dd<best; best[q_]=dd[q_]; s[q_]=cs[i]+t[q_]
f1,f2,f3=ss(s,.0,.16),ss(s,.26,.46),ss(s,.58,.8); w[cima]=0
for nome,v in (('cabeca',1-f1),('folha1',f1*(1-f2)),('folha2',f1*f2*(1-f3)),('folha3',f1*f2*f3)): w[cima,N[nome]]=v[cima]
# amacia onde uma peça encosta na outra, para a emenda não rasgar
inv=np.load(X+'partes.npz')['inv']; T=inv[F]; e=np.unique(np.sort(np.concatenate([T[:,:2],T[:,1:],T[:,[0,2]]]),1),axis=0); u=np.zeros((inv.max()+1,len(J))); u[inv]=w; g_=np.maximum(np.bincount(e.ravel(),minlength=len(u)),1)[:,None]
for _ in range(30): u=np.stack([np.bincount(e[:,0],u[e[:,1],i],len(u))+np.bincount(e[:,1],u[e[:,0],i],len(u)) for i in range(len(J))],1)/g_
w=u[inv]; w/=w.sum(1,keepdims=True); print({k_:int((w[:,i]>.5).sum()) for k_,i in N.items()})
qi=np.argsort(-w,1)[:,:4]; ww=np.take_along_axis(w,qi,1); ww/=ww.sum(1,keepdims=True); qi=np.where(ww>0,qi,0)
jogo=lambda p:(lambda p:np.stack([p[...,0],p[...,2],-p[...,1]],-1)*SC)(np.asarray(p,float)-BASE); giro=lambda v:np.stack([v[...,0],v[...,2],-v[...,1]],-1)
B=jogo(V); ar=np.linalg.norm(w[F[:,0]]-w[F[:,1]],axis=1); print('maior salto de peso entre vizinhos',ar.max().round(2),(ar>.3).sum())
B.astype('<f4').tofile(X+'P.bin'); giro(Nn).astype('<f4').tofile(X+'N.bin'); np.c_[U[:,0],1-U[:,1]].astype('<f4').tofile(X+'U.bin'); F.astype('<u4').tofile(X+'I.bin'); qi.astype('u1').tofile(X+'J.bin'); ww.astype('<f4').tofile(X+'W.bin')
json.dump({k_:dict(pai=p,pos=(jogo(o_)-(jogo(J[p][1]) if p else 0)).tolist(),abs=jogo(o_).tolist()) for k_,(p,o_) in J.items()},open(X+'bones.json','w'))
print('tamanho',B.min(0).round(2),B.max(0).round(2))
O=json.load(open(X+'olhos.json')); r5=lambda v:np.asarray(v).round(4).tolist()
print('MEDIDAS',json.dumps(dict(boca=r5(jogo((.0205,-.88,.09))),direcao=r5(-giro(DIR)),olhos=[dict(centro=r5(jogo(e['c'])),direita=r5(giro(np.array(e['dir']))),cima=r5(giro(np.array(e['up']))),raios=r5(np.array(e['r'])*SC),inclinacao=round(e['t'],4)) for e in O])))
