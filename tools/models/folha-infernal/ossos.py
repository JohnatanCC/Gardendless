"""Ossos da Folha Infernal. Cada folha tem dois: a base, que tomba para fora, e a ponta, que dobra. Os caracóis balançam
atrasados e o miolo fica parado no meio."""
import sys,json,numpy as np; X=sys.argv[-1]+'/'
z=np.load(X+'partes.npz'); V,Nn,U,F,G,inv=[z[k] for k in ['V','Nn','U','F','G','inv']]; SC=.54; BASE=np.array([0,0,-.93])
ss=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
J={'raiz':(None,(0,0,-.93)),'corpo':('raiz',(0,0,-.90)),'miolo':('corpo',(0,0,-.72)),
 'frente':('corpo',(0,-.42,-.78)),'pontaF':('frente',(-.02,-.60,-.06)),'caracolF':('pontaF',(-.20,-.10,.52)),
 'esquerda':('corpo',(-.50,0,-.78)),'pontaE':('esquerda',(-.68,0,-.06)),'caracolE':('pontaE',(-.52,0,.30)),
 'direita':('corpo',(.50,0,-.78)),'pontaD':('direita',(.68,0,-.06)),'caracolD':('pontaD',(.42,0,.38)),
 'tras':('corpo',(0,.42,-.78)),'pontaT':('tras',(0,.60,-.06))}; N={k:i for i,k in enumerate(J)}
x,y,h=V.T; w=np.zeros((len(V),len(J)))
def folha(peca,base,ponta,caracol=None,fica=None):
    """Da base para a ponta e dela para o caracol, sem quina."""
    m=G==peca; p=ss(h[m],-.16,.22); c=fica[m] if fica is not None else 0*p; w[m,N[base]]=1-p; w[m,N[ponta]]=p*(1-c)
    if caracol: w[m,N[caracol]]=p*c
folha(0,'frente','pontaF','caracolF',ss(h,.46,.66)); folha(1,'esquerda','pontaE','caracolE',ss(-x+.35*(h-.2),.42,.56)*ss(h,.16,.34)); folha(2,'direita','pontaD','caracolD',ss(h,.26,.50)); folha(3,'tras','pontaT'); w[G==4,N['miolo']]=1
pe=ss(-h,.72,.92)[:,None]*(G!=4)[:,None]; w=w*(1-pe); w[:,N['corpo']]+=pe[:,0] # o pé das folhas não sai do lugar
qi=np.argsort(-w,1)[:,:4]; ww=np.take_along_axis(w,qi,1); ww/=ww.sum(1,keepdims=True); qi=np.where(ww>0,qi,0)
jogo=lambda p:(lambda p:np.stack([p[...,0],p[...,2],-p[...,1]],-1)*SC)(np.asarray(p,float)-BASE); giro=lambda v:np.stack([v[...,0],v[...,2],-v[...,1]],-1); B=jogo(V)
B.astype('<f4').tofile(X+'P.bin'); giro(Nn).astype('<f4').tofile(X+'N.bin'); np.c_[U[:,0],1-U[:,1]].astype('<f4').tofile(X+'U.bin'); F.astype('<u4').tofile(X+'I.bin'); qi.astype('u1').tofile(X+'J.bin'); ww.astype('<f4').tofile(X+'W.bin')
json.dump({a:dict(pai=p,pos=(jogo(o)-(jogo(J[p][1]) if p else 0)).tolist(),abs=jogo(o).tolist()) for a,(p,o) in J.items()},open(X+'bones.json','w')); print('tamanho',B.min(0).round(2),B.max(0).round(2))
