"""Ossos da Noz: um corpo só, que amassa pela base, dobra na barriga e balança a cabeça."""
import sys,json,numpy as np; X=sys.argv[-1]+'/'
z=np.load(X+'partes.npz'); V,Nn,U,F=[z[k] for k in ['V','Nn','U','F']]; SC=.5; BASE=np.array([0,0,-.96])
ss=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
J={'raiz':(None,(0,0,-.94)),'corpo':('raiz',(0,0,-.86)),'barriga':('corpo',(0,0,-.35)),'cabeca':('barriga',(0,0,.12))}; N={k:i for i,k in enumerate(J)}
h=V[:,2]; a,b,c=ss(h,-.95,-.62),ss(h,-.7,.0),ss(h,-.15,.6); w=np.stack([1-a,a*(1-b),a*b*(1-c),a*b*c],1); w/=w.sum(1,keepdims=True)
jogo=lambda p:(lambda p:np.stack([p[...,0],p[...,2],-p[...,1]],-1)*SC)(np.asarray(p,float)-BASE); giro=lambda v:np.stack([v[...,0],v[...,2],-v[...,1]],-1); B=jogo(V)
B.astype('<f4').tofile(X+'P.bin'); giro(Nn).astype('<f4').tofile(X+'N.bin'); np.c_[U[:,0],1-U[:,1]].astype('<f4').tofile(X+'U.bin'); F.astype('<u4').tofile(X+'I.bin'); np.tile(np.arange(4,dtype='u1'),(len(V),1)).tofile(X+'J.bin'); w.astype('<f4').tofile(X+'W.bin')
json.dump({k:dict(pai=p,pos=(jogo(o)-(jogo(J[p][1]) if p else 0)).tolist(),abs=jogo(o).tolist()) for k,(p,o) in J.items()},open(X+'bones.json','w'))
O=json.load(open(X+'olhos.json')); r5=lambda v:np.asarray(v).round(4).tolist(); print('tamanho',B.min(0).round(2),B.max(0).round(2))
print('MEDIDAS',json.dumps([dict(center=r5(jogo(e['c'])),right=r5(giro(np.array(e['dir']))),up=r5(giro(np.array(e['up']))),radii=r5(np.array(e['r'])*SC)) for e in O]))
