"""Ossos da Duplaervilha: diz quanto cada osso puxa cada ponto e leva o modelo para o tamanho do jogo, virado
para a frente (o original vem 45 graus para a direita)."""
import sys,json,numpy as np; X=sys.argv[-1]+'/'
z=np.load(X+'partes.npz'); V,Nn,U=[z[k].astype(float) for k in('V','Nn','U')]; F,inv=z['F'],z['inv']; pc=np.load(X+'pecas.npz'); folha=pc['folha']&~pc['sobr']&~pc['aro']; n=len(V); SC=.52
ss=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); BASE=np.array([.10,.15,-.95]); BOCA=np.array([.584,-.413,-.012]); DIR=np.array([.681,-.68,-.273]); DIR/=np.linalg.norm(DIR)
# folhas de trás, vistas de frente (x, z): da base à ponta
TRAS={'folha1':[(-.22,.46),(-.33,.72),(-.39,.97)],'folha2':[(-.29,.31),(-.6,.38),(-.9,.66)],'folha3':[(-.31,.10),(-.55,-.02),(-.75,.045)]}
J={'raiz':(None,(.10,.15,-.93)),'caule':('raiz',(.10,.16,-.80)),'caule2':('caule',(.09,.155,-.60)),'cabeca':('caule2',(.14,.10,-.40)),'boca':('cabeca',tuple(BOCA-DIR*.24)),
**{a:('cabeca',(l[0][0],.16,l[0][1])) for a,l in TRAS.items()},'chaoA':('raiz',(.02,.07,-.86)),'chaoB':('raiz',(.18,.07,-.86)),'chaoC':('raiz',(.18,.23,-.86)),'chaoD':('raiz',(.02,.23,-.86))}
N={k:i for i,k in enumerate(J)}; w=np.zeros((n,len(J))); x,y,zz=V.T
a,b,c=ss(zz,-.90,-.74),ss(zz,-.68,-.50),ss(zz,-.46,-.37)
w[:,N['raiz']]=1-a; w[:,N['caule']]=a*(1-b); w[:,N['caule2']]=a*b*(1-c); w[:,N['cabeca']]=a*b*c
# folhas do chão: a ponta acompanha a folha e o meio fica preso no caule
k=folha&(zz<-.55); d=V[:,:2]-BASE[:2]; r=np.linalg.norm(d,axis=1); d/=r[:,None]+1e-9; p=ss(r,.12,.42); w[k]=0; w[k,N['raiz']]=1-p[k]; q=.5**.5
lados=np.stack([np.maximum(d@np.array(v),0)**4 for v in((-q,-q),(q,-q),(q,q),(-q,q))],1); lados/=lados.sum(1,keepdims=True)
for i,o in enumerate(('chaoA','chaoB','chaoC','chaoD')): w[k,N[o]]=(lados[:,i]*p)[k]
# boca: do encontro com a cabeça até a abertura
f=(BOCA-V)@DIR; tubo=np.linalg.norm(V-BOCA+f[:,None]*DIR,axis=1); m=(1-ss(f,.10,.34))*(1-ss(tubo,.34,.44))*(zz>-.42); w*=(1-m)[:,None]; w[:,N['boca']]+=m
# folhas de trás
k=folha&(x<.02)&(y>-.05)&(zz>-.25); melhor=np.full(n,9.); s=np.zeros(n); qual=np.zeros(n,int)
for i,l in enumerate(TRAS.values()):
    l=np.array(l); sg=np.linalg.norm(np.diff(l,axis=0),axis=1); cs=np.r_[0,np.cumsum(sg)]
    for j in range(2):
        u=(l[j+1]-l[j])/sg[j]; v=V[:,[0,2]]-l[j]; t=np.clip(v@u,0,sg[j]); dd=np.linalg.norm(v-t[:,None]*u,axis=1); t=np.where(j==0,v@u,cs[j]+t); e=dd<melhor; melhor[e]=dd[e]; s[e]=t[e]; qual[e]=i
p=ss(s,-.02,.30); w[k]=0; w[k,N['cabeca']]=1-p[k]
for i,o in enumerate(TRAS): e=k&(qual==i); w[e,N[o]]=p[e]
# amacia onde uma peça encosta na outra, para a emenda não rasgar
T=inv[F]; e=np.unique(np.sort(np.concatenate([T[:,:2],T[:,1:],T[:,[0,2]]]),1),axis=0); u=np.zeros((inv.max()+1,len(J))); u[inv]=w; g=np.maximum(np.bincount(e.ravel(),minlength=len(u)),1)[:,None]
for _ in range(40): u=np.stack([np.bincount(e[:,0],u[e[:,1],i],len(u))+np.bincount(e[:,1],u[e[:,0],i],len(u)) for i in range(len(J))],1)/g
w=u[inv]; w/=w.sum(1,keepdims=True); print({o:int((w[:,i]>.5).sum()) for o,i in N.items()})
qi=np.argsort(-w,1)[:,:4]; ww=np.take_along_axis(w,qi,1); ww/=ww.sum(1,keepdims=True); qi=np.where(ww>0,qi,0)
G=-np.arctan2(DIR[0],-DIR[1]); R=np.array([[np.cos(G),0,np.sin(G)],[0,1,0],[-np.sin(G),0,np.cos(G)]])
giro=lambda v:(lambda v:np.stack([v[...,0],v[...,2],-v[...,1]],-1)@R.T)(np.asarray(v,float)); jogo=lambda p:giro(np.asarray(p,float)-BASE)*SC
P=jogo(V); ar=np.abs(w[F[:,0]]-w[F[:,1]]).sum(1); print('maior salto de peso entre vizinhos',ar.max().round(2)); print('tamanho',P.min(0).round(2),P.max(0).round(2))
P.astype('<f4').tofile(X+'P.bin'); giro(Nn).astype('<f4').tofile(X+'N.bin'); np.c_[U[:,0],1-U[:,1]].astype('<f4').tofile(X+'U.bin'); F.astype('<u4').tofile(X+'I.bin'); qi.astype('u1').tofile(X+'J.bin'); ww.astype('<f4').tofile(X+'W.bin')
json.dump({o:dict(pai=p,pos=(jogo(c)-(jogo(J[p][1]) if p else 0)).tolist(),abs=jogo(c).tolist()) for o,(p,c) in J.items()},open(X+'bones.json','w'))
r4=lambda v:np.asarray(v).round(4).tolist(); print('MEDIDAS',json.dumps(dict(boca=r4(jogo(BOCA)),direcao=r4(giro(DIR)),olhos=[dict(centro=r4(jogo(o['c'])),direita=r4(giro(o['dir'])),cima=r4(giro(o['up'])),raios=r4(np.array(o['r'])*SC),brilho=r4(np.array(o['brilho'])*SC),tam=r4(np.array(o['tam'])*SC)) for o in json.load(open(X+'olhos.json'))])))
