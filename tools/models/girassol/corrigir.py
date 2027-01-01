"""Corrige o modelo do Meshy do Girassol sem mudar o jeito dele: pétalas, folhas, sorriso e cores são os
do original.

Olhos, boca e espinhos vieram em relevo, mas são desenho: o rosto vira uma superfície lisa com eles na
pintura, e os espinhos passam para a pintura das pétalas. O brilho dos olhos sai da pintura, porque o jogo
desenha um que acompanha o olhar. Por cima vai uma sombra leve de volume.

    blender -b -P corrigir.py -- <original.glb> <pasta de trabalho>
"""
import os,sys,json; sys.dont_write_bytecode=True; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from pintura import *
ARG=[a for a in sys.argv[sys.argv.index('--')+1:] if a[:2]!='--']; ENTRADA,X=ARG[0],ARG[1]+'/'
M=Modelo(ENTRADA); W,cor,e,k=M.W,M.cor,M.e,M.k; W0=W.copy(); x,z=W[:,0],W[:,2]; r,g,b=cor.T; vn0=M.vn.copy()
CX,CZ,RX,RZ=.02,.135,.5,.41; elip=lambda x,z:np.hypot((x-CX)/RX,(z-CZ)/RZ); R=elip(x,z); frente=(W[:,1]<-.03)&(R<1.02)

# ---- olhos: lugar e elipse de cada um, medidos na peça escura mais o brilho branco de dentro
tinta=frente&((r<.55)&(g<.3)|(cor.min(1)>.6)); perto=lambda p:(lambda i:i[np.argmin(((W[i]-p)**2).sum(1))])(np.where(tinta)[0])
olho=[M.ligado(perto(np.array(p)),tinta) for p in((-.19,-.3,.17),(.22,-.3,.22))]; boca=tinta&~olho[0]&~olho[1]&(z<.2)
print('olhos',olho[0].sum(),olho[1].sum(),'boca',boca.sum())

# ---- rosto liso: uma curva suave no lugar do relevo dos olhos e da boca
def longe(m,d):
    kd=KDTree(m.sum()); [kd.insert((a,c,0),i) for i,(a,c) in enumerate(W[m][:,[0,2]].tolist())]; kd.balance(); q=np.full(k,9.); j=np.where(frente)[0]; q[j]=[kd.find((a,c,0))[2] for a,c in W[j][:,[0,2]].tolist()]; return q>d
exp=[(i,j) for i in range(7) for j in range(7-i)]; termos=lambda x,z:np.stack([((x-CX)/RX)**i*((z-CZ)/RZ)**j for i,j in exp],1)
usa=frente&(R<.93)&(M.vn[:,1]<-.2)&longe(olho[0]|olho[1],.03)&longe(boca,.05); coef=np.linalg.lstsq(termos(x[usa],z[usa]),W[usa,1],rcond=None)[0]
alvo=termos(x,z)@coef; print('rosto: desvio medio',np.abs(alvo-W[:,1])[usa].mean().round(4),'relevo tirado',np.abs(alvo-W[:,1])[frente&(R<.85)].max().round(3))
w=(1-ss(R,.84,.94))*frente; W[:,1]+=w*(alvo-W[:,1])

# ---- espinhos: saem da malha e ficam desenhados na pétala. O lugar de cada um é refeito com o perfil
# limpo que a pétala e a borda do rosto têm logo ao lado dele
PONTAS=[(-.176,.618),(.114,.637),(.377,.506),(.553,.236),(.536,-.061),(.356,-.25),(.058,-.342),(-.236,-.289),(-.469,-.119),(-.553,.151),(-.418,.451)]
LARGO=.041
def eixo(p,i):
    """Quanto cada ponto está para o lado do espinho i e quanto está para fora, a partir do meio do rosto."""
    v=np.array([PONTAS[i][0]-CX,PONTAS[i][1]-CZ]); L=np.linalg.norm(v); v/=L; q=p[:,[0,2]]-(CX,CZ); return q@np.array([-v[1],v[0]]),q@v,L,v
def espinho(p,largo,alem):
    m=np.zeros(len(p),bool)
    for i in range(len(PONTAS)): l,f,L,_=eixo(p,i); m|=(np.abs(l)<largo)&(f>0)&(f<L+alem)
    return m
R=elip(W[:,0],W[:,2]); antes=W.copy(); viva=(W[:,1]<-.02)&(R>.95)
class Perfil:
    """Corte limpo da pétala e da borda do rosto dos dois lados de um espinho. O raio é contado a partir do
    canto em que a pétala encontra o rosto, que não fica no mesmo lugar dos dois lados."""
    def __init__(s,i):
        s.i=i; l,f,s.L,_=eixo(antes,i); s.lados=[]; s.reta=[]; s.canto=[]; s.meio=(f>0)&(f<s.L+.05)&viva
        for q in(-1,1):
            j=np.where(s.meio&(l*q>LARGO)&(l*q<LARGO+.01))[0]; pl=j[(vn0[j,1]<-.8)&(R[j]>1.045)]; reta=np.polyfit(R[pl],antes[pl,1],1); na=j[np.abs(antes[j,1]-np.polyval(reta,R[j]))<.004]; canto=R[na].min(); s.reta.append(reta); s.canto.append(canto)
            kd=KDTree(len(j)); [kd.insert(((R[a_]-canto)*.45,antes[a_,1],0),n_) for n_,a_ in enumerate(j)]; kd.balance(); s.lados.append((kd,np.c_[(R[j]-canto)*.45,antes[j,1],vn0[j]]))
    def lugar(s,p):
        """Peso do lado direito, raio a partir do canto e altura que a pétala teria."""
        u=np.clip((eixo(p,s.i)[0]+LARGO)/(2*LARGO),0,1); c_=(1-u)*s.canto[0]+u*s.canto[1]; R_=elip(p[:,0],p[:,2]); return u,R_-c_,(1-u)*np.polyval(s.reta[0],R_)+u*np.polyval(s.reta[1],R_),c_
    def limpo(s,p):
        """Onde cada ponto ficaria se não houvesse espinho, em (raio, profundidade), e a normal."""
        u,ra,_,c_=s.lugar(p); r=np.zeros((len(p),5)); q=np.c_[ra*.45,p[:,1]]
        for (kd,pts),peso in zip(s.lados,(1-u,u)): r+=peso[:,None]*np.array([pts[[c[1] for c in kd.find_n((x_,y_,0),5)]].mean(0) for x_,y_ in q])
        r[:,0]+=c_*.45; return r
perfis=[Perfil(i) for i in range(len(PONTAS))]; tira=np.zeros(k,bool); print('cantos',[np.round(s.canto,3).tolist() for s in perfis])
for s in perfis: # espinho é o que passa da altura que a pétala tem ao lado
    m=np.where(s.meio&(np.abs(eixo(antes,s.i)[0])<LARGO))[0]; _,ra,h,_=s.lugar(antes[m]); alto=np.zeros(k,bool); alto[m[(ra>.006)&(antes[m,1]<h-.0025)]]=True
    j=np.where(alto)[0]; tira|=M.ligado(j[np.argmin(np.abs(eixo(antes[j],s.i)[0])+np.abs(R[j]-1.07))],alto)
for _ in range(5): viz_=np.zeros(k,bool); viz_[e[tira[e].any(1)].ravel()]=True; tira|=viz_&viva
# pano esticado sobre o buraco (gradiente conjugado), só para espalhar os pontos sem dobrar a malha
et=e[tira[e].any(1)]; gt=np.bincount(et.ravel(),minlength=k).astype(float)
lap=lambda v:gt[:,None]*v-np.stack([np.bincount(et[:,0],v[et[:,1],i],k)+np.bincount(et[:,1],v[et[:,0],i],k) for i in range(v.shape[1])],1)
xs=np.zeros_like(W); rs=np.where(tira[:,None],-lap(np.where(tira[:,None],0,W)),0); d_=rs.copy(); s0=(rs*rs).sum(0)
for it in range(1500):
    q=np.where(tira[:,None],lap(d_),0); al=s0/((d_*q).sum(0)+1e-30); xs+=al*d_; rs-=al*q; s1=(rs*rs).sum(0); d_=rs+(s1/(s0+1e-30))*d_; s0=s1
    if s1.max()<1e-14: break
W[tira]=xs[tira]; print('espinhos: pontos',tira.sum(),'voltas',it)
donos=[(s,np.where(tira&s.meio&(np.abs(eixo(antes,s.i)[0])<LARGO+.02))[0]) for s in perfis]
for volta in range(6): # assenta no corte limpo e alisa, até o canto entre a pétala e o rosto ficar igual ao do lado
    for s,m in donos: r_=s.limpo(W[m]); esc=r_[:,0]/.45/elip(W[m,0],W[m,2]); W[m,0]=CX+(W[m,0]-CX)*esc; W[m,2]=CZ+(W[m,2]-CZ)*esc; W[m,1]=r_[:,1]
    for _ in range(5 if volta<5 else 2): s_=np.stack([M.media(W[:,i]) for i in range(3)],1); W[tira]=s_[tira]
M.normais()
for s,m in donos: n_=s.limpo(W[m])[:,2:]; M.vn[m]=n_/np.linalg.norm(n_,axis=1)[:,None]
print('maior mudanca',np.linalg.norm(W-antes,axis=1).max().round(3))

# ---- pintura
sombra=M.sombra(); print('sombra',np.percentile(sombra,[5,50,95,99]).round(3))
tem,a=M.pixels(sombra[:,None],W0,vn0,tira.astype(float)[:,None],M.vn); p,oc,p0,n0,em,nv=a[:,:3],a[:,3],a[:,4:7],a[:,7:10],a[:,10]>.02,a[:,11:14]; c=M.P[tem].astype(float); novo=c.copy()
# visto de frente, o que cada lugar da pétala mostrava no original
vis=np.where(espinho(p0,LARGO+.03,.05)&(elip(p0[:,0],p0[:,2])>.96)&(p0[:,1]<-.03)&(n0[:,1]<-.05))[0]; cel=np.round(p0[vis][:,[0,2]]/.0025).astype(int); chave=cel[:,0]*100000+cel[:,1]; o=np.lexsort((p0[vis,1],chave)); _,pr=np.unique(chave[o],return_index=True); topo=vis[o]
minimo=dict(zip(chave[o][pr],p0[topo[pr],1])); fr=vis[p0[vis,1]<np.array([minimo[q] for q in chave])+.006]
kd=KDTree(len(fr)); [kd.insert((q[0],q[2],0),i) for i,q in enumerate(p0[fr])]; kd.balance(); alvos=np.where(em)[0]
for j in alvos:
    a_=kd.find_n((p[j,0],p[j,2],0),4); w_=np.array([1/(d+.0004)**2 for *_,d in a_]); novo[j]=(w_[:,None]*c[fr[[i for _,i,_ in a_]]]).sum(0)/w_.sum()
# na parede entre o rosto e a pétala vale o marrom que ela tem ao lado
for s in perfis:
    _,ra,_,_=s.lugar(p); l=np.abs(eixo(p,s.i)[0]); meu=(eixo(p,s.i)[1]>0)&(p[:,1]<-.02)&(ra<.1)&(ra>-.08); w_=np.maximum(1-ss(-nv[:,1],.38,.62),1-ss(ra,.004,.016)); parede=np.where(em&meu&(l<LARGO+.01)&(w_>0))[0]; limpa=np.where(~em&meu&(l>.03)&(l<LARGO+.025))[0]
    kd=KDTree(len(limpa)); [kd.insert((ra[j]*.45,p[j,1],0),n_) for n_,j in enumerate(limpa)]; kd.balance()
    if len(parede): ao_lado=np.array([np.median(c[limpa[[q[1] for q in kd.find_n((min(ra[j],-.004)*.45,p[j,1],0),12)]]],0) for j in parede]); novo[parede]=mistura(novo[parede],ao_lado,w_[parede])
print('pixels dos espinhos',len(alvos))
# olhos sem o brilho pintado: o degradê do próprio olho cobre o lugar
olhos=[]
for m in olho:
    q=W[m]; ce=q.mean(0); n_=M.vn[m].mean(0); n_/=np.linalg.norm(n_); dr=np.cross([0,0,1],n_); dr/=np.linalg.norm(dr); dr*=np.sign(dr[0]); up=np.cross(n_,dr); up*=np.sign(up[2]); u,v=(q-ce)@dr,(q-ce)@up
    val,vec=np.linalg.eigh(np.cov(u,v)); eixo=vec[:,1]*np.sign(vec[1,1]); inc=float(np.arctan2(eixo[0],eixo[1])); s_,c_=np.sin(inc),np.cos(inc); L,A=u*s_+v*c_,u*c_-v*s_; ce=ce+dr*((L.max()+L.min())/2*s_+(A.max()+A.min())/2*c_)+up*((L.max()+L.min())/2*c_-(A.max()+A.min())/2*s_); rai=((L.max()-L.min())/2,(A.max()-A.min())/2)
    olhos.append(dict(c=ce.tolist(),dir=dr.tolist(),up=up.tolist(),r=rai,t=inc)); print('olho',ce.round(3),'raios',np.round(rai,3),'inclinacao',round(np.degrees(inc),1))
    d=p-ce; u,v,f=d@dr,d@up,d@n_; L,A=(u*s_+v*c_)/rai[0],(u*c_-v*s_)/rai[1]; den=(np.hypot(L,A)<.93)&(np.abs(f)<.06); h=v/rai[0]
    brilho=den&(c.min(1)>.3); kb=KDTree(brilho.sum()); [kb.insert((x_,y_,0),i) for i,(x_,y_) in enumerate(np.c_[u,v][brilho].tolist())]; kb.balance(); dist=np.full(len(p),9.); jd=np.where(den)[0]; dist[jd]=[kb.find((x_,y_,0))[2] for x_,y_ in np.c_[u,v][jd].tolist()]
    bom=den&(dist>.022); tm=lambda q:np.stack([q**i for i in range(5)],1); cf=np.linalg.lstsq(tm(h[bom]),c[bom],rcond=None)[0]; novo=mistura(novo,np.clip(tm(np.clip(h,-1,1))@cf,.03,1),(1-ss(dist,.014,.022))*den)
# respingos de laranja que o original tinha entre as folhas do chão
erro=(p[:,2]<-.55)&(novo[:,0]>novo[:,1]*.9); novo[erro]=(.03,.30,.17); print('respingos',erro.sum())
# sombra leve de volume, só onde uma peça fica perto da outra. O rosto e a cor continuam os do original
s_=.42*ss(oc,.22,.72); s_[(elip(p[:,0],p[:,2])<1)&(p[:,1]<-.05)]*=.4
novo=np.clip(novo*(1-s_[:,None]*(1-np.array([.72,.60,.50]))),0,1)
M.salvar(X,tem,novo); json.dump(olhos,open(X+'olhos.json','w'))
if '--foto' in sys.argv: M.fotografar(X,[('a',0,5),('b',-30,10),('c',-50,10),('d',30,10),('e',-20,10),('f',-60,35)])
