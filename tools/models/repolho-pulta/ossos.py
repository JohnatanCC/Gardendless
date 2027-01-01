"""Ossos do Repolho-pulta: diz quanto cada osso puxa cada ponto e leva o modelo para o tamanho do jogo."""
import sys,json,numpy as np; from mathutils.kdtree import KDTree; X=sys.argv[-1]+'/'
z=np.load(X+'partes.npz'); V,Nn,U,F,C=[z[k].astype(float) if k!='F' else z[k] for k in ['V','Nn','U','F','C']]; inv=z['inv']; n=len(V); SC=.6
q=np.load(X+'pecas.npz'); bola,curl,folha,pele,cor=[q[k] for k in('bola','curl','folha','pele','cor')]
ss=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); BASE=np.array([0,-.25,-.766])
T=inv[F]; e=np.unique(np.sort(np.concatenate([T[:,:2],T[:,1:],T[:,[0,2]]]),1),axis=0); k=inv.max()+1; g_=np.maximum(np.bincount(e.ravel(),minlength=k),1)
def espalha(v,vezes):
    u=np.zeros(k); u[inv]=v
    for _ in range(vezes): u=(np.bincount(e[:,0],u[e[:,1]],k)+np.bincount(e[:,1],u[e[:,0]],k))/g_
    return u[inv]
x,y,zz=V.T; CONCHA=np.array([0,.60,.37]); dc=np.linalg.norm(V-CONCHA,axis=1)
# repolho da concha: a bola e a folha enrolada nela. A boca da concha é o plano que passa pela borda da bola
rep=(bola|curl&folha&(zz<.47)&(np.abs(x)<.33)&(y<.60)); rep=espalha(rep.astype(float),40)>.5; borda=np.zeros(k,bool); r_=np.zeros(k,bool); r_[inv]=rep; m=r_[e[:,0]]!=r_[e[:,1]]; borda[e[m].ravel()]=True; B0=V[borda[inv]]; BOCA=B0.mean(0); BOCA[0]=0
eixo=np.linalg.svd(B0-B0.mean(0),full_matrices=False)[2][2]; eixo[0]=0; eixo/=np.linalg.norm(eixo); eixo*=np.sign(eixo[2]); alt=(V[rep]-BOCA)@eixo; print('repolho',rep.sum(),'boca',BOCA.round(3),'eixo',eixo.round(3),'altura',np.percentile(alt,[0,5,50,95,100]).round(3),'fundo da concha',((V[(dc<.42)&~rep]-BOCA)@eixo).min().round(3))
CABO=[(0,-.26,.05),(0,-.07,.36),(0,.19,.04),(0,.42,.15)]
J={'raiz':(None,(0,-.44,-.766)),'corpo':('raiz',(0,-.44,-.70)),'folhas':('corpo',(0,-.32,.05)),'folhaE':('corpo',(-.42,-.3,-.3)),'folhaD':('corpo',(.42,-.3,-.3)),
'cabo1':('corpo',CABO[0]),'cabo2':('cabo1',CABO[1]),'cabo3':('cabo2',CABO[2]),'concha':('cabo3',CABO[3]),'repolho':('concha',tuple(BOCA))}
N={a:i for i,a in enumerate(J)}; w=np.zeros((n,len(J))); verde=cor[:,1]
# cabo: onde o ponto está ao longo da linha do meio
L=np.array(CABO)[:,1:]; sg=np.linalg.norm(np.diff(L,axis=0),axis=1); cs=np.r_[0,np.cumsum(sg)]; best=np.full(n,9.); s=np.zeros(n)
for i in range(3):
    d=(L[i+1]-L[i])/sg[i]; a=V[:,1:]-L[i]; t=np.clip(a@d,0,sg[i]); dd=np.sqrt(((a-t[:,None]*d)**2).sum(1)+x**2); m=dd<best; best[m]=dd[m]; s[m]=cs[i]+t[m]
escuro=(verde<.42)|((cor[:,0]<.2)&(verde<.62)&(zz>.2)&(np.abs(x)<.1)); concha=dc<.45; cabo=escuro&(best<.14)&(zz>-.06)&~(concha&(dc<.30))&(s<cs[3]-.002)
# corpo e folhas
raio=np.linalg.norm(V-np.array([0,-.44,-.30]),axis=1); chao=(zz<-.64)&~pele; lado=-.5+(y+.72)*.52+.06
resto=~chao&~cabo&~concha; w[chao,N['raiz']]=1; w[resto,N['corpo']]=1
fr=resto&((folha&(zz>lado))|(pele&(zz>.02)&(y<.12))); p=ss(raio,.47,.62)*ss(zz,-.30,.02); w[fr,N['folhas']]=p[fr]; w[fr,N['corpo']]=1-p[fr]
la=resto&folha&(zz<=lado); p=ss(raio,.46,.68)
for nome,sinal in(('folhaE',-1),('folhaD',1)): m=la&(x*sinal>0); v=p*ss(np.abs(x),0,.22); w[m,N[nome]]=v[m]; w[m,N['corpo']]=1-v[m]
f1,f2=ss(s,cs[1]-.07,cs[1]+.07),ss(s,cs[2]-.06,cs[2]+.06); w[cabo]=0
for nome,v in(('cabo1',1-f1),('cabo2',f1*(1-f2)),('cabo3',f1*f2)): w[cabo,N[nome]]=v[cabo]
w[concha&~cabo]=0; w[concha&~cabo,N['concha']]=1
w=np.stack([espalha(w[:,i],24) for i in range(len(J))],1)
# a borda da bola fica presa na concha e o meio afunda, para a concha vazia ser uma tigela lisa
kd=KDTree(len(B0)); [kd.insert(a,i) for i,a in enumerate(B0.tolist())]; kd.balance(); i=np.where(rep)[0]; r=np.zeros(n); r[i]=ss(np.array([kd.find(a)[2] for a in V[i].tolist()]),.0,.075); r=espalha(r,10); w*=(1-r)[:,None]; w[:,N['repolho']]+=r
w/=w.sum(1,keepdims=True); print({a:int((w[:,i]>.5).sum()) for a,i in N.items()})
qi=np.argsort(-w,1)[:,:4]; ww=np.take_along_axis(w,qi,1); ww/=ww.sum(1,keepdims=True); qi=np.where(ww>0,qi,0)
jogo=lambda p:(lambda p:np.stack([p[...,0],p[...,2],-p[...,1]],-1)*SC)(np.asarray(p,float)-BASE); giro=lambda v:np.stack([v[...,0],v[...,2],-v[...,1]],-1)
B=jogo(V); B.astype('<f4').tofile(X+'P.bin'); giro(Nn).astype('<f4').tofile(X+'N.bin'); np.c_[U[:,0],1-U[:,1]].astype('<f4').tofile(X+'U.bin'); F.astype('<u4').tofile(X+'I.bin'); qi.astype('u1').tofile(X+'J.bin'); ww.astype('<f4').tofile(X+'W.bin')
O_={a:dict(pai=p,pos=(jogo(o_)-(jogo(J[p][1]) if p else 0)).tolist(),abs=jogo(o_).tolist()) for a,(p,o_) in J.items()}
# o repolho cresce e some na direção da boca da concha, então o osso dele nasce virado para lá
g=giro(eixo); t=np.arctan2(g[2],g[1])/2; O_['repolho']['giro']=[float(np.sin(t)),0,0,float(np.cos(t))]; json.dump(O_,open(X+'bones.json','w'))
print('tamanho',B.min(0).round(2),B.max(0).round(2)); r5=lambda v:np.asarray(v).round(4).tolist()
print('MEDIDAS',json.dumps(dict(repolho=r5(jogo(BOCA)),raio=round(float(np.ptp(V[rep][:,0])/2*SC),3),olhos=[dict(centro=r5(jogo(o['c'])),direita=r5(giro(np.array(o['dir']))),cima=r5(giro(np.array(o['up']))),raios=r5(np.array(o['r'])*SC),inclinacao=round(o['t'],4),brilho=r5(np.array(o['brilho'])*SC)) for o in json.load(open(X+'olhos.json'))])))
