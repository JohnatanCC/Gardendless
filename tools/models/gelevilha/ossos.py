"""Ossos da Gelevilha: diz quanto cada osso puxa cada ponto e leva o modelo para o tamanho do jogo."""
import sys,json,numpy as np; X=sys.argv[-1]+'/'
z=np.load(X+'partes.npz'); V,Nn,U=[z[k].astype(float) for k in('V','Nn','U')]; F,inv=z['F'],z['inv']; pc=np.load(X+'pecas.npz'); h,tubo,fora,BOCA,DIR=pc['h'][inv],pc['tubo'][inv],pc['fora'][inv],pc['boca'],pc['dir']; n=len(V); SC=.6
ss=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); x,y,zz=V.T; BASE=np.array([0,.02,-.845])
J={'raiz':(None,(0,.02,-.83)),'caule':('raiz',(0,.02,-.72)),'caule2':('caule',(0,0,-.54)),'cabeca':('caule2',(0,-.05,-.40)),'boca':('cabeca',tuple(BOCA-DIR*.30)),
'crista':('cabeca',(0,.26,.22)),'cristaE':('crista',(.12,.34,.28)),'cristaD':('crista',(-.12,.34,.28)),'chaoA':('raiz',(-.08,-.06,-.80)),'chaoB':('raiz',(.08,-.06,-.80)),'chaoC':('raiz',(.08,.10,-.80)),'chaoD':('raiz',(-.08,.10,-.80))}
N={k:i for i,k in enumerate(J)}; w=np.zeros((n,len(J))); a,b,c=ss(zz,-.80,-.64),ss(zz,-.60,-.48),ss(zz,-.45,-.36)
w[:,N['raiz']]=1-a; w[:,N['caule']]=a*(1-b); w[:,N['caule2']]=a*b*(1-c); w[:,N['cabeca']]=a*b*c
# folhas do chão: a ponta acompanha a folha e o meio fica preso no caule
d=V[:,:2]-BASE[:2]; r=np.linalg.norm(d,axis=1); d=d/(r[:,None]+1e-9); k=(zz<-.52)&(r>.115); p=ss(r,.12,.42); w[k]=0; w[k,N['raiz']]=1-p[k]; q=.5**.5
lados=np.stack([np.maximum(d@np.array(v),0)**4 for v in((-q,-q),(q,-q),(q,q),(-q,q))],1); lados/=lados.sum(1,keepdims=True)
for i,o in enumerate(('chaoA','chaoB','chaoC','chaoD')): w[k,N[o]]=(lados[:,i]*p)[k]
# boca: do encontro com a cabeça até a abertura
m=(1-ss(-fora,.10,.36))*(1-ss(tubo,.33,.43))*(zz>-.42); w*=(1-m)[:,None]; w[:,N['boca']]+=m
# cristais: duros, cada lado com o seu osso
k=(y>.10)&(h>.012)&(zz>-.40); p=ss(h,.01,.06); lado=ss(np.abs(x),.0,.14); w[k]=0; w[k,N['cabeca']]=1-p[k]; w[k,N['crista']]=(p*(1-lado))[k]
for o,s in(('cristaE',1),('cristaD',-1)): e=k&(x*s>0); w[e,N[o]]=(p*lado)[e]
# amacia onde uma peça encosta na outra, para a emenda não rasgar
T=inv[F]; e=np.unique(np.sort(np.concatenate([T[:,:2],T[:,1:],T[:,[0,2]]]),1),axis=0); u=np.zeros((inv.max()+1,len(J))); u[inv]=w; g=np.maximum(np.bincount(e.ravel(),minlength=len(u)),1)[:,None]
for _ in range(40): u=np.stack([np.bincount(e[:,0],u[e[:,1],i],len(u))+np.bincount(e[:,1],u[e[:,0],i],len(u)) for i in range(len(J))],1)/g
w=u[inv]; w/=w.sum(1,keepdims=True); print({o:int((w[:,i]>.5).sum()) for o,i in N.items()})
qi=np.argsort(-w,1)[:,:4]; ww=np.take_along_axis(w,qi,1); ww/=ww.sum(1,keepdims=True); qi=np.where(ww>0,qi,0)
giro=lambda v:(lambda v:np.stack([v[...,0],v[...,2],-v[...,1]],-1))(np.asarray(v,float)); jogo=lambda p:giro(np.asarray(p,float)-BASE)*SC
P=jogo(V); print('maior salto',np.abs(w[F[:,0]]-w[F[:,1]]).sum(1).max().round(2),'tamanho',P.min(0).round(2),P.max(0).round(2))
P.astype('<f4').tofile(X+'P.bin'); giro(Nn).astype('<f4').tofile(X+'N.bin'); np.c_[U[:,0],1-U[:,1]].astype('<f4').tofile(X+'U.bin'); F.astype('<u4').tofile(X+'I.bin'); qi.astype('u1').tofile(X+'J.bin'); ww.astype('<f4').tofile(X+'W.bin')
json.dump({o:dict(pai=p,pos=(jogo(c)-(jogo(J[p][1]) if p else 0)).tolist(),abs=jogo(c).tolist()) for o,(p,c) in J.items()},open(X+'bones.json','w')); r4=lambda v:np.asarray(v).round(4).tolist()
print('MEDIDAS',json.dumps(dict(boca=r4(jogo(BOCA)),direcao=r4(giro(DIR)),olhos=[dict(centro=r4(jogo(o['c'])),direita=r4(giro(o['dir'])),cima=r4(giro(o['up'])),raios=r4(np.array(o['r'])*SC),inclinacao=round(o['t'],4)) for o in json.load(open(X+'olhos.json'))])))
