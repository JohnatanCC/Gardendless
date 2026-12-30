"""Ossos da Carnívora: separa boca, cabo, folhas e língua e diz quanto cada osso puxa cada ponto."""
import sys,json,numpy as np; ENTRADA,X=sys.argv[-2],sys.argv[-1]+'/'
z=np.load(ENTRADA); V,Nn,U,F,W,inv,T,part,ID,K,hit=[z[k] for k in ['V','Nn','U','F','W','inv','T','part','ID','K','hit']]; extra=hit>=int(z['n0']); n=len(W); SC=.68
ss=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
J={'raiz':(None,(.04,.1,-.8)),'caule1':('raiz',(.04,.1,-.72)),'caule2':('caule1',(.03,.2,-.26)),'caule3':('caule2',(.03,.36,.08)),'cabeca':('caule3',(.06,.1,.25)),
'gomo1':('caule1',(.03,.13,-.46)),'gomo2':('caule2',(-.01,.33,-.1)),'gomo3':('caule3',(.03,.27,.2)),
'testa':('cabeca',(.075,-.18,.5)),'mandibula':('cabeca',(.075,-.1,.2)),'lingua1':('mandibula',(.26,-.52,-.12)),'lingua2':('lingua1',(.3,-.72,-.22)),
'golaE':('cabeca',(-.2,.08,.25)),'golaD':('cabeca',(.35,.08,.25)),'folhaE':('raiz',(-.2,.1,-.72)),'folhaD':('raiz',(.28,.1,-.72)),'folhaF':('raiz',(.04,-.14,-.72)),'folhaT':('raiz',(.04,.34,-.72))}
N={k:i for i,k in enumerate(J)}; w=np.zeros((n,len(J)))
e=np.unique(np.sort(np.concatenate([T[:,:2],T[:,1:],T[:,[0,2]]]),1),axis=0)
def lap(v,free,it,om=1.):
    e2=e[free[e].any(1)]; dg=np.maximum(np.bincount(e2.ravel(),minlength=n),1)
    for _ in range(it):
        s=np.stack([np.bincount(e2[:,0],v[e2[:,1],k],n)+np.bincount(e2[:,1],v[e2[:,0],k],n) for k in range(v.shape[1])],1)/dg[:,None]; v=np.where(free[:,None],v+om*(s-v),v)
    return v
# --- regioes
gola=np.isin(K,[23092,132022])|(extra&(W[:,0]>.12)); espinho_novo=extra&~gola
lingua=part==4; folhas=(part==1)&(W[:,2]<-.45); labio=K==71654
r=np.hypot(.5-W[:,2],-.18-W[:,1]); a=np.degrees(np.arctan2(.5-W[:,2],-.18-W[:,1]))
sup=labio&(r>.2)&(a<53); inf=labio&(r>.2)&(a>=53)
for i in [226028,121682,639640,558016,312286]: sup|=ID==i
for i in [382877,157936,113434,668362]: inf|=ID==i
inf|=lingua
d=np.linalg.norm(W-np.array([.07,-.3,.17]),axis=1)
espinhos=[104063,303541,351820]; esp=np.isin(ID,espinhos)|espinho_novo
caule=((part==0)&(W[:,1]>-.2)&((d>.52)|((W[:,1]>0)&(W[:,2]<-.1))))|esp
cab=~caule&~folhas&~gola
# --- cortes entre partes de cima e de baixo
f1=sup[T].any(1)&inf[T].any(1); print('faces entre cima e baixo',f1.sum()); 
cola=(part==0)&~sup&~inf&(np.linalg.norm(W-np.array([.27,-.56,-.085]),axis=1)<.1); print('cola',cola.sum())
bad=(f1&~((r[T]<.3).all(1)))|cola[T].any(1)
def bordas(T): 
    ed=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); return ed
T0=T; T=T[~bad]; F=F[~bad]; edT,edF=bordas(T),bordas(F); tem={tuple(x) for x in edT.tolist()}; antes={tuple(x) for x in bordas(T0).tolist()}
novas=[(i,x) for i,x in enumerate(map(tuple,edT.tolist())) if (x[1],x[0]) not in tem and (x[1],x[0]) in antes]
grupos=[]
for i,x in novas:
    j=[g for g in grupos if x[0] in g[0] or x[1] in g[0]]; g=(set(x),[i]); 
    for h_ in j: g[0].update(h_[0]); g[1].extend(h_[1]); grupos.remove(h_)
    grupos.append(g)
print('buracos',[(len(g[1]),W[list(g[0])].mean(0).round(2).tolist(),np.unique(part[list(g[0])]).tolist()) for g in grupos])
nf=[]; mais=[]
for g in grupos:
    vs=np.array(sorted(g[0])); cor=[v for v in vs if part[v] in(2,4)] or [v for v in vs]; m=cor[0]; o0=np.where(inv==m)[0][0]
    ed=edF[g[1]]; base=len(V)+len(mais); q=np.unique(ed); mp={a:base+k for k,a in enumerate(q)}
    nm=Nn[q].mean(0); nm/=np.linalg.norm(nm)+1e-9
    for a in q: mais.append((V[a],Nn[a],U[o0],inv[a]))
    mais.append((V[q].mean(0)+nm*.004,nm,U[o0],m)); cc=len(V)+len(mais)-1
    nf+=[(mp[b],mp[a],cc) for a,b in ed]
if nf:
    V=np.concatenate([V,[x[0] for x in mais]]); Nn=np.concatenate([Nn,[x[1] for x in mais]]); U=np.concatenate([U,[x[2] for x in mais]]); inv=np.concatenate([inv,[x[3] for x in mais]]).astype(int); nf=np.array(nf); F=np.concatenate([F,nf]); T=np.concatenate([T,inv[nf]])
e=np.unique(np.sort(np.concatenate([T[:,:2],T[:,1:],T[:,[0,2]]]),1),axis=0)
# --- boca: campo suave entre os labios e a nuca
fixo=(~cab)|sup|inf|(ID==330041)|(W[:,1]>-.03)
u=np.stack([sup*1.,inf*1.],1); u=lap(u,~fixo,3500)
for i in [334076]: q=ID==i; u[q]=u[q].mean(0); print('chifre do meio',u[q][0].round(2))
w[:,N['testa']]=u[:,0]*cab; w[:,N['mandibula']]=u[:,1]*cab; w[:,N['cabeca']]=(1-u.sum(1))*cab
# --- pescoco
L=np.array([(.1,-.78),(.1,-.5),(.17,-.3),(.3,-.15),(.37,-.02),(.35,.12),(.22,.24),(.05,.28)]); sg=np.linalg.norm(np.diff(L,axis=0),axis=1); cs=np.r_[0,np.cumsum(sg)]
def param(p):
    best=np.full(len(p),9.); s=np.zeros(len(p))
    for i in range(len(sg)):
        dv=(L[i+1]-L[i])/sg[i]; t=np.clip((p-L[i])@dv,0,sg[i]); dd=np.linalg.norm(p-L[i]-t[:,None]*dv,axis=1); m=dd<best; best[m]=dd[m]; s[m]=cs[i]+t[m]
    return s
s=param(W[:,1:]); sj=param(np.array([J[k][1][1:] for k in ['caule2','caule3','cabeca','gomo1','gomo2','gomo3']])); print('juntas',sj.round(2),'total',cs[-1].round(2))
b0=ss(W[:,2],-.76,-.6); a2=ss(s,sj[0]-.13,sj[0]+.13); a3=ss(s,sj[1]-.12,sj[1]+.12); a4=np.maximum(ss(s,sj[2]-.1,sj[2]+.06),1-ss(d,.45,.53)*1.)*(W[:,2]>0)
c=np.zeros((n,len(J))); c[:,N['raiz']]=1-b0; c[:,N['caule1']]=b0*(1-a2); c[:,N['caule2']]=b0*a2*(1-a3); c[:,N['caule3']]=b0*a2*a3*(1-a4); c[:,N['cabeca']]=b0*a2*a3*a4
w[caule]=c[caule]
w[folhas]=0; w[folhas,N['raiz']]=1; w[gola]=0; w[gola,N['cabeca']]=1; w[lingua]=0; w[lingua,N['mandibula']]=1
soft=(caule&~esp)|(cab&(W[:,1]>-.03)&~gola); w=lap(w,soft&(W[:,2]>-.7),8)
for g,o,q in (('gomo1','caule1',sj[3]),('gomo2','caule2',sj[4]),('gomo3','caule3',sj[5])):
    f=np.clip(1-np.abs(s-q)/.17,0,1); f=f*f*(3-2*f)*caule; w[:,N[g]]=w[:,N[o]]*f; w[:,N[o]]*=1-f
for i in espinhos: q=ID==i; w[q]=w[q].mean(0)
w[espinho_novo]=w[espinho_novo].mean(0)
# --- lingua
Lt=np.array([(-.42,-.1),(-.6,-.1),(-.73,-.22),(-.72,-.38)]); L=Lt; sg=np.linalg.norm(np.diff(L,axis=0),axis=1); cs=np.r_[0,np.cumsum(sg)]; st=param(W[:,1:]); l1=ss(st,.03,.18); l2=ss(st,.24,.42)
w[lingua]=0; w[lingua,N['mandibula']]=(1-l1)[lingua]; w[lingua,N['lingua1']]=(l1*(1-l2))[lingua]; w[lingua,N['lingua2']]=(l1*l2)[lingua]
# --- folhas do chao e gola
o=W[:,:2]-np.array([.04,.1]); rr=np.linalg.norm(o,axis=1)+1e-9; o/=rr[:,None]; ra=ss(rr,.2,.6)
w[folhas]=0
for k,v in (('folhaE',-o[:,0]),('folhaD',o[:,0]),('folhaF',-o[:,1]),('folhaT',o[:,1])): w[folhas,N[k]]=(np.maximum(v,0)**2*ra)[folhas]
w[folhas,N['raiz']]=1-ra[folhas]
g=ss(d,.46,.6); w[gola]=0; w[gola,N['cabeca']]=1-g[gola]
for k,m in (('golaE',W[:,0]<.075),('golaD',W[:,0]>=.075)): q=gola&m; w[q,N[k]]=g[q]
sem=w.sum(1)<.5; print('sem peso',sem.sum()); w[sem,N['cabeca']]+=1
w/=w.sum(1,keepdims=True); print({k:int((w[:,i]>.5).sum()) for k,i in N.items()})
q=np.argsort(-w,1)[:,:4]; ww=np.take_along_axis(w,q,1); ww/=ww.sum(1,keepdims=True); q=np.where(ww>0,q,0)
def abre(p,o,g):
    g=np.radians(g); q=p-o; y=q[:,1]*np.cos(g)-q[:,2]*np.sin(g); zz=q[:,1]*np.sin(g)+q[:,2]*np.cos(g); return np.stack([q[:,0],y,zz],1)+o
m1=w[:,N['testa']]; m2=w[:,N['mandibula']]+w[:,N['lingua1']]+w[:,N['lingua2']]
A=W+m1[:,None]*(abre(W,np.array(J['testa'][1]),-38)-W)+m2[:,None]*(abre(W,np.array(J['mandibula'][1]),15)-W)
def comp(X): return np.stack([np.linalg.norm(X[T[:,i]]-X[T[:,(i+1)%3]],axis=1) for i in range(3)],1)
l0,l1=comp(W),comp(A); est=(l1-l0).max(1); feio=est>.06; print('esticadas',feio.sum(),np.sort(est)[-30:].round(2))
for t in np.where(feio)[0][np.argsort(-est[feio])][:45]: print(est[t].round(2),'part',part[T[t]],'id',ID[T[t]],'u',m1[T[t]].round(1),m2[T[t]].round(1),W[T[t]].mean(0).round(2))
g3=lambda p:np.array([p[0]-.04,p[2]+.8,-(p[1]-.1)])*SC
B=np.stack([V[:,0]-.04,V[:,1]+.8,V[:,2]+.1],1)*SC
B.astype('<f4').tofile(X+'P.bin'); Nn.astype('<f4').tofile(X+'N.bin'); U.astype('<f4').tofile(X+'U.bin'); F.astype('<u4').tofile(X+'I.bin'); q[inv].astype('u1').tofile(X+'J.bin'); ww[inv].astype('<f4').tofile(X+'W.bin')
json.dump({k:dict(pai=p,pos=(g3(o_)-(g3(J[p][1]) if p else 0)).tolist(),abs=g3(o_).tolist()) for k,(p,o_) in J.items()},open(X+'bones.json','w'))
print('altura',B.max(0),B.min(0),'cabeca',g3((.07,-.3,.17)),'boca',g3((.07,-.7,-.1)))
