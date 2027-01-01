"""Ossos da Batata-mina: as pedras ficam no chão, o corpo sobe e desce no meio delas, e a haste balança o botão."""
import sys,json,numpy as np; from mathutils.kdtree import KDTree; X=sys.argv[-1]+'/'
z=np.load(X+'partes.npz'); V,Nn,U,F,inv=[z[k] for k in ['V','Nn','U','F','inv']]; q=np.load(X+'pecas.npz'); vermelho,haste,pedra=[q[k] for k in('vermelho','haste','pedra')]; SC=.47; BASE=np.array([0,0,-.727])
ss=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
J={'raiz':(None,(0,0,-.727)),'corpo':('raiz',(0,0,-.70)),'topo':('corpo',(-.02,.0,-.35)),'haste':('topo',(-.21,-.10,.0)),'botao':('haste',(-.245,-.103,.21))}; N={k:i for i,k in enumerate(J)}
w=np.zeros((len(V),len(J))); t=ss(V[:,2],-.62,-.12); w[:,N['corpo']]=1-t; w[:,N['topo']]=t
# perto das pedras e do chão a batata fica presa: ela estica dali para cima, sem abrir uma fresta
q=V[pedra][::12]; kd=KDTree(len(q)); [kd.insert(a,i) for i,a in enumerate(q.tolist())]; kd.balance(); d=V[:,2]+.727; b=np.where(~pedra&(V[:,2]<-.15))[0]; d[b]=np.minimum(d[b],[kd.find(a)[2] for a in V[b].tolist()]); preso=1-ss(d,.01,.2); w*=1-preso[:,None]; w[:,N['raiz']]+=preso; w[pedra]=0; w[pedra,N['raiz']]=1
s=ss(V[:,2],.0,.10); f=ss(V[:,2],.13,.23); w[haste]=0; w[haste,N['topo']]=(1-s)[haste]; w[haste,N['haste']]=(s*(1-f))[haste]; w[haste,N['botao']]=(s*f)[haste]; w[vermelho]=0; w[vermelho,N['botao']]=1
T=inv[F]; e=np.unique(np.sort(np.concatenate([T[:,:2],T[:,1:],T[:,[0,2]]]),1),axis=0); k=inv.max()+1; g=np.maximum(np.bincount(e.ravel(),minlength=k),1)[:,None]; u=np.zeros((k,len(J))); u[inv]=w
for _ in range(6): u=np.stack([np.bincount(e[:,0],u[e[:,1],i],k)+np.bincount(e[:,1],u[e[:,0],i],k) for i in range(len(J))],1)/g
w=u[inv]; qi=np.argsort(-w,1)[:,:4]; ww=np.take_along_axis(w,qi,1); ww/=ww.sum(1,keepdims=True); qi=np.where(ww>0,qi,0)
jogo=lambda p:(lambda p:np.stack([p[...,0],p[...,2],-p[...,1]],-1)*SC)(np.asarray(p,float)-BASE); giro=lambda v:np.stack([v[...,0],v[...,2],-v[...,1]],-1); B=jogo(V)
B.astype('<f4').tofile(X+'P.bin'); giro(Nn).astype('<f4').tofile(X+'N.bin'); np.c_[U[:,0],1-U[:,1]].astype('<f4').tofile(X+'U.bin'); F.astype('<u4').tofile(X+'I.bin'); qi.astype('u1').tofile(X+'J.bin'); ww.astype('<f4').tofile(X+'W.bin')
json.dump({a:dict(pai=p,pos=(jogo(o)-(jogo(J[p][1]) if p else 0)).tolist(),abs=jogo(o).tolist()) for a,(p,o) in J.items()},open(X+'bones.json','w'))
r5=lambda v:np.asarray(v).round(4).tolist(); print('tamanho',B.min(0).round(2),B.max(0).round(2)); print({a:int((w[:,i]>.5).sum()) for a,i in N.items()})
print('MEDIDAS',json.dumps([dict(center=r5(jogo(o['c'])),right=r5(giro(np.array(o['dir']))),up=r5(giro(np.array(o['up']))),radii=r5(np.array(o['r'])*SC),tilt=round(o['t'],4),shine=r5(np.array(o['brilho'])*SC),shineSize=r5(np.array(o['tam'])*SC)) for o in json.load(open(X+'olhos.json'))]),'botao',r5(jogo((-.26,-.105,.47))))
