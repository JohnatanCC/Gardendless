"""Acha os triângulos que a redução deixou com a cor errada: os que atravessam o vão entre dois pedaços da
pintura e mostram a tinta do vizinho. A cor certa é a do modelo cheio, no ponto mais próximo.

    blender -b -P remendar.py -- <pasta de trabalho> <triangulos.json> <remendos.json>

`triangulos.json` vem de `remendar.mjs`, que também aplica os remendos.
"""
import bpy,sys,json,numpy as np; from mathutils.kdtree import KDTree
X,ENTRA,SAI=sys.argv[-3:]; X+='/'
im=bpy.data.images.load(X+'pintura.jpg'); S=im.size[0]; T=np.empty(S*S*4,np.float32); im.pixels.foreach_get(T); T=T.reshape(S,S,4)[::-1,:,:3]
tinta=lambda u:T[np.clip((u[...,1]*S).astype(int),0,S-1),np.clip((u[...,0]*S).astype(int),0,S-1)]
P,U=[np.fromfile(X+f+'.bin','<f4').reshape(-1,n) for f,n in(('P',3),('U',2))]; z=json.load(open(ENTRA)); p,u,t=np.array(z['p']).reshape(-1,3),np.array(z['u']).reshape(-1,2),np.array(z['i']).reshape(-1,3)
w=np.random.default_rng(0).dirichlet([1,1,1],16); pt=np.einsum('sj,tjk->tsk',w,p[t]); leve=tinta(np.einsum('sj,tjk->tsk',w,u[t]))
kd=KDTree(len(P)); [kd.insert(a,i) for i,a in enumerate(P.tolist())]; kd.balance(); perto=np.array([kd.find(a)[1] for a in pt.reshape(-1,3).tolist()]).reshape(pt.shape[:2]); certa=tinta(U[perto])
erro=(np.abs(leve-certa).max(2)>.2).sum(1); igual=np.abs(certa-certa.mean(1,keepdims=True)).max((1,2))<.16; ruim=np.where((erro>0)&igual)[0]; meio=np.abs(certa-np.median(certa,1)[:,None]).sum(2).argmin(1)
json.dump({int(i):U[perto[i,meio[i]]].tolist() for i in ruim},open(SAI,'w')); print('remendos',len(ruim),'de',len(t),'| sem conserto',int(((erro>3)&~igual).sum()))
