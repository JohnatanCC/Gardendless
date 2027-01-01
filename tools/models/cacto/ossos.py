"""Ossos do Cacto. O tronco e a cabeça são irmãos: assim o tronco encolhe e a cabeça desce até as pedras quando
ele se enterra, sem se deformar. Cada espinho acompanha inteiro o lugar em que nasce.

O original é magro perto das outras plantas: `forma` engrossa o tronco e encurta só o pedaço do braço que sai dele."""
import sys,json,numpy as np; from mathutils.kdtree import KDTree; X=sys.argv[-1]+'/'
z=np.load(X+'partes.npz'); V,Nn,U=[z[a].astype(float) for a in('V','Nn','U')]; F,inv=z['F'],z['inv']; pc=np.load(X+'pecas.npz'); flor,pedra,esp=pc['flor'],pc['pedra'],pc['esp']; n=len(V); SC=.72; BASE=np.array([0,-.06,-.85])
def curva(pontos): # soma o esticado de cada trecho: (distância do centro, quanto estica)
    d=np.linspace(0,1.2,2401); f=np.interp(d,*zip(*pontos)); s=np.r_[0,np.cumsum((f[1:]+f[:-1])/2)*(d[1]-d[0])]; return (lambda t:np.sign(t)*np.interp(np.abs(t),d,s)),(lambda t:np.interp(np.abs(t),d,f))
(fx,dx),(fy,dy)=curva([(0,1.2),(.25,1.2),(.36,.55),(.44,.55),(.56,1.1),(1.2,1.1)]),curva([(0,1.18),(.24,1.18),(.40,1.),(1.2,1.)])
forma=lambda p:(lambda p:np.stack([fx(p[...,0]),fy(p[...,1]+.06)-.06,p[...,2]],-1))(np.asarray(p,float))
ss=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); x,y,zz=V.T; ax=np.abs(x)
J={'raiz':(None,(0,-.06,-.85)),'base':('raiz',(0,-.06,-.78)),'tronco':('base',(0,-.06,-.78)),'cabeca':('base',(0,-.02,.0)),'boca':('cabeca',(0,-.24,.20)),'flor':('cabeca',(0,.14,.46)),
'bracoE':('base',(-.31,-.06,-.22)),'maoE':('bracoE',(-.66,-.06,-.24)),'bracoD':('base',(.31,-.06,-.22)),'maoD':('bracoD',(.66,-.06,-.24)),'espinhoA':('cabeca',(.14,-.17,.46)),'espinhoB':('cabeca',(-.26,.32,.25))}
N={a:i for i,a in enumerate(J)}; w=np.zeros((n,len(J)))
t=ss(zz,-.22,.10); w[:,N['cabeca']]=t; w[:,N['tronco']]=1-t; 
# a emenda com as pedras é pintada de terra: ela fica presa, e quem estica é só a pele acima dela
q=V[pedra][::12]; kd=KDTree(len(q)); [kd.insert(a,i) for i,a in enumerate(q.tolist())]; kd.balance(); solto=zz+.85; b=np.where(~pedra&(zz<-.4))[0]; solto[b]=np.minimum(solto[b],[kd.find(a)[2] for a in V[b].tolist()]); preso=1-ss(solto,.045,.21); w*=1-preso[:,None]; w[:,N['raiz']]+=preso
m=ss(-y,.24,.44)*(np.hypot(x,zz-.2)<.28); w*=1-m[:,None]; w[:,N['boca']]+=m
braco=ss(ax,.30,.46)*((zz<-.06)|(ax>.50))*(zz>-.56); mao=braco*ss(ax,.50,.66)*ss(zz,-.34,-.14)
for o,s in(('E',-1),('D',1)): k=(x*s>0)&(braco>0); w[k]*=(1-braco[k])[:,None]; w[k,N['braco'+o]]+=(braco-mao)[k]; w[k,N['mao'+o]]+=mao[k]
w[flor]=0; p=ss(np.linalg.norm(V-np.array([0,.14,.40]),axis=1),.10,.30); w[flor,N['flor']]=p[flor]; w[flor,N['cabeca']]=1-p[flor]
T=inv[F]; e=np.unique(np.sort(np.concatenate([T[:,:2],T[:,1:],T[:,[0,2]]]),1),axis=0); k=inv.max()+1; g=np.maximum(np.bincount(e.ravel(),minlength=k),1)[:,None]; u=np.zeros((k,len(J))); u[inv]=w
for _ in range(30): u=np.stack([np.bincount(e[:,0],u[e[:,1],i],k)+np.bincount(e[:,1],u[e[:,0],i],k) for i in range(len(J))],1)/g
nu=np.zeros(k,int); nu[inv]=esp; W=np.zeros((k,3)); W[inv]=V
for i in range(1,esp.max()+1):
    d=nu[e]==i; b=np.unique(np.r_[e[d[:,0]&~d[:,1],1],e[d[:,1]&~d[:,0],0]]); q=nu==i
    if len(b): u[q]=u[b].mean(0)
    c=W[q].mean(0)
    for o,l in(('espinhoA',(.16,-.21,.52)),('espinhoB',(-.29,.37,.26))):
        if np.linalg.norm(c-l)<.05: u[q]=0; u[q,N[o]]=1; print(o,q.sum())
w=u[inv]; cola=1-ss(solto,.03,.06); junta=1-.22*np.where(pedra,1,1-ss(solto,.0,.14)); V=np.stack([V[:,0]*junta,(V[:,1]+.06)*junta-.06,V[:,2]],1); # as pedras cabem no monte de terra, igual para todas
w*=1-cola[:,None]; w[:,N['raiz']]+=cola; w[pedra]=0; w[pedra,N['raiz']]=1; w/=w.sum(1,keepdims=True); print({a:int((w[:,i]>.5).sum()) for a,i in N.items()})
qi=np.argsort(-w,1)[:,:4]; ww=np.take_along_axis(w,qi,1); ww/=ww.sum(1,keepdims=True); qi=np.where(ww>0,qi,0)
giro=lambda v:(lambda v:np.stack([v[...,0],v[...,2],-v[...,1]],-1))(np.asarray(v,float)); jogo=lambda p:giro(forma(p)-BASE)*SC; P=jogo(V); Nn=Nn/np.stack([dx(x),dy(y+.06),np.ones(n)],1); Nn/=np.linalg.norm(Nn,axis=1)[:,None]
P.astype('<f4').tofile(X+'P.bin'); giro(Nn).astype('<f4').tofile(X+'N.bin'); np.c_[U[:,0],1-U[:,1]].astype('<f4').tofile(X+'U.bin'); F.astype('<u4').tofile(X+'I.bin'); qi.astype('u1').tofile(X+'J.bin'); ww.astype('<f4').tofile(X+'W.bin')
json.dump({o:dict(pai=p,pos=(jogo(c)-(jogo(J[p][1]) if p else 0)).tolist(),abs=jogo(c).tolist()) for o,(p,c) in J.items()},open(X+'bones.json','w'))
r4=lambda v:np.asarray(v).round(4).tolist(); print('tamanho',P.min(0).round(2),P.max(0).round(2)); print('MEDIDAS boca',r4(jogo((0,-.60,.205))),json.dumps([dict(centro=r4(jogo(o['centro'])),alto=r4(jogo(o['alto'])),baixo=r4(jogo(o['baixo'])),iris=r4(jogo(o['iris'])),raio=r4(np.array(o['raio'])*SC)) for o in json.load(open(X+'olhos.json'))]))
