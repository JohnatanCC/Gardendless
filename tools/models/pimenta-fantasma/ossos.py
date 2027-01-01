"""Ossos da Pimenta-fantasma. Ela flutua: o corpo fica um pouco acima da terra, e o cabo, as duas metades do babado e a
cauda balançam atrasados."""
import sys,json,numpy as np; X=sys.argv[-1]+'/'
z=np.load(X+'partes.npz'); V,Nn,U,F,C,inv=[z[k] for k in ['V','Nn','U','F','C','inv']]; SC=.56; BASE=np.array([0,0,-1.13])
ss=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
J={'raiz':(None,(0,0,-1.1)),'corpo':('raiz',(0,0,-.25)),'cabo':('corpo',(.02,0,.50)),'babadoE':('corpo',(-.2,0,-.36)),'babadoD':('corpo',(.2,0,-.36)),'cauda':('corpo',(.06,0,-.55)),'ponta':('cauda',(-.05,0,-.90))}; N={k:i for i,k in enumerate(J)}
k=inv.max()+1; W=np.zeros((k,3)); W[inv]=V; cor=np.zeros((k,3)); cor[inv]=C; T=inv[F]; e=np.unique(np.sort(np.concatenate([T[:,:2],T[:,1:],T[:,[0,2]]]),1),axis=0); grau=np.maximum(np.bincount(e.ravel(),minlength=k),1); x,y,h=W.T
verde=cor[:,1]>cor[:,2]+.05; rabo=(h<-.50)&(np.abs(y)<.15)&(x>-.40)&(x<.24)&((h<-.66)|(np.hypot(x-.05,y)<.2)); print('cauda',rabo.sum(),W[rabo].min(0).round(2),W[rabo].max(0).round(2))
w=np.zeros((k,len(J))); w[:,N['cabo']]=verde*ss(h,.50,.66); saia=ss(-h,.28,.56)*~rabo; lado=ss(x,-.22,.22); w[:,N['babadoE']]=saia*(1-lado)*.9; w[:,N['babadoD']]=saia*lado*.9
fim=ss(-h,.74,.88)*ss(-x,-.06,.14); w[:,N['ponta']]=rabo*fim; w[:,N['cauda']]=rabo*(1-fim)*ss(-h,.50,.64)
for _ in range(25): w=np.stack([(np.bincount(e[:,0],w[e[:,1],i],k)+np.bincount(e[:,1],w[e[:,0],i],k))/grau for i in range(len(J))],1)
w[:,N['corpo']]=np.clip(1-w.sum(1),0,1); w=w[inv]
qi=np.argsort(-w,1)[:,:4]; ww=np.take_along_axis(w,qi,1); ww/=ww.sum(1,keepdims=True); qi=np.where(ww>0,qi,0)
jogo=lambda p:(lambda p:np.stack([p[...,0],p[...,2],-p[...,1]],-1)*SC)(np.asarray(p,float)-BASE); giro=lambda v:np.stack([v[...,0],v[...,2],-v[...,1]],-1); B=jogo(V)
B.astype('<f4').tofile(X+'P.bin'); giro(Nn).astype('<f4').tofile(X+'N.bin'); np.c_[U[:,0],1-U[:,1]].astype('<f4').tofile(X+'U.bin'); F.astype('<u4').tofile(X+'I.bin'); qi.astype('u1').tofile(X+'J.bin'); ww.astype('<f4').tofile(X+'W.bin')
json.dump({a:dict(pai=p,pos=(jogo(o)-(jogo(J[p][1]) if p else 0)).tolist(),abs=jogo(o).tolist()) for a,(p,o) in J.items()},open(X+'bones.json','w'))
r5=lambda v:np.asarray(v).round(4).tolist(); print('tamanho',B.min(0).round(2),B.max(0).round(2)); print({a:int((w[:,i]>.5).sum()) for a,i in N.items()})
print('MEDIDAS',json.dumps([dict(center=r5(jogo(o['c'])),right=r5(giro(np.array(o['dir']))),up=r5(giro(np.array(o['up']))),radii=r5(np.array(o['r'])*SC),tilt=round(o['t'],4)) for o in json.load(open(X+'olhos.json'))]))
