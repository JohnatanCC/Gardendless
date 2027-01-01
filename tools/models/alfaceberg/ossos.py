"""Ossos do Alfaceberg: a neve fica no chão, a bola amassa no meio das folhas, e a coroa e as duas folhas de fora
balançam nas pontas."""
import sys,json,numpy as np; X=sys.argv[-1]+'/'
z=np.load(X+'partes.npz'); V,Nn,U,F,inv=[z[k] for k in ['V','Nn','U','F','inv']]; b=np.load(X+'bola.npz'); c,R,alto=b['c'],float(b['R']),b['alto']; SC=.5; BASE=np.array([0,0,-.945])
ss=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
J={'raiz':(None,(0,0,-.94)),'corpo':('raiz',(0,0,-.80)),'coroa':('corpo',(-.14,-.05,.25)),'folhaE':('corpo',(-.55,0,-.45)),'folhaD':('corpo',(.55,0,-.45))}; N={k:i for i,k in enumerate(J)}
k=inv.max()+1; W=np.zeros((k,3)); W[inv]=V; fora=np.zeros(k); fora[inv]=alto; T=inv[F]; e=np.unique(np.sort(np.concatenate([T[:,:2],T[:,1:],T[:,[0,2]]]),1),axis=0); grau=np.maximum(np.bincount(e.ravel(),minlength=k),1)
# de quem é cada pedaço fora da bola: a tinta escorre das pontas, e quem chega primeiro fica
livre=(fora>.02)&(W[:,2]>-.55); dono=np.zeros(k,int); dono[livre&(W[:,2]>.5)]=1; dono[livre&(W[:,2]<.28)&(W[:,2]>.08)&(W[:,0]<-.6)]=2; dono[livre&(W[:,2]<.28)&(W[:,2]>-.05)&(W[:,0]>.55)]=3
a=e[livre[e].all(1)]
for _ in range(900):
    d=dono[a]; p,q=(d[:,0]>0)&(d[:,1]==0),(d[:,1]>0)&(d[:,0]==0)
    if not (p.any() or q.any()): break
    dono[a[p,1]]=d[p,0]; dono[a[q,0]]=d[q,1]
print('coroa, folhas:',[(W[dono==i].min(0).round(2).tolist(),W[dono==i].max(0).round(2).tolist()) for i in(1,2,3)])
h=W[:,2]; w=np.zeros((k,len(J))); w[:,N['coroa']]=(dono==1)*ss(h,.15,.75)
for i,o in((2,'folhaE'),(3,'folhaD')): w[:,N[o]]=(dono==i)*ss(h,-.45,.15)
for _ in range(40): w=np.stack([(np.bincount(e[:,0],w[e[:,1],i],k)+np.bincount(e[:,1],w[e[:,0],i],k))/grau for i in range(len(J))],1)
preso=1-ss(h,-.72,-.42); w*=(1-preso)[:,None]; w[:,N['raiz']]=preso; w[:,N['corpo']]=1-w.sum(1); w=np.clip(w,0,1)[inv]
qi=np.argsort(-w,1)[:,:4]; ww=np.take_along_axis(w,qi,1); ww/=ww.sum(1,keepdims=True); qi=np.where(ww>0,qi,0)
jogo=lambda p:(lambda p:np.stack([p[...,0],p[...,2],-p[...,1]],-1)*SC)(np.asarray(p,float)-BASE); giro=lambda v:np.stack([v[...,0],v[...,2],-v[...,1]],-1); B=jogo(V)
B.astype('<f4').tofile(X+'P.bin'); giro(Nn).astype('<f4').tofile(X+'N.bin'); np.c_[U[:,0],1-U[:,1]].astype('<f4').tofile(X+'U.bin'); F.astype('<u4').tofile(X+'I.bin'); qi.astype('u1').tofile(X+'J.bin'); ww.astype('<f4').tofile(X+'W.bin')
json.dump({a:dict(pai=p,pos=(jogo(o)-(jogo(J[p][1]) if p else 0)).tolist(),abs=jogo(o).tolist()) for a,(p,o) in J.items()},open(X+'bones.json','w'))
r5=lambda v:np.asarray(v).round(4).tolist(); print('tamanho',B.min(0).round(2),B.max(0).round(2)); print({a:int((w[:,i]>.5).sum()) for a,i in N.items()})
print('MEDIDAS',json.dumps([dict(center=r5(jogo(o['c'])),right=r5(giro(np.array(o['dir']))),up=r5(giro(np.array(o['up']))),radii=r5(np.array(o['r'])*SC),tilt=round(o['t'],4),shine=r5(np.array(o['brilho'])*SC),shineSize=r5(np.array(o['tam'])*SC)) for o in json.load(open(X+'olhos.json'))]))
