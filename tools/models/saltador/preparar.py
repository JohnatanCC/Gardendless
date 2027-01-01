"""Prepara o zumbi saltador a partir do original do Meshy.

- A vara vinha fundida na mão e na faixa da cabeça. Ela sai, os furos são fechados e uma vara nova, no mesmo lugar, vira
  uma peça que ele larga depois do salto. Ela passa por fora da cabeça e é comprida dos dois lados da mão, um pouco
  mais na frente, que é a ponta que ele finca.
- O tênis de trás apontava para trás: ele gira na altura da meia até ficar como o da frente.
- As pernas vieram abertas no meio de um passo. Elas voltam para baixo do corpo, para os ossos partirem de em pé.

    blender -b -P preparar.py -- <original.glb> <pasta de trabalho>"""
import os,sys; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','zumbi'))
from corpo import *; from mathutils import Matrix
C=Corpo(*sys.argv[sys.argv.index('--')+1:][:2],giro=90,escala=.80,base=(0,0,0),tintas={**TINTAS,'verm':(.60,.02,.07),'branco':(.93,.92,.92),'azul':(.07,.36,.78),'pele':(.36,.52,.46)}); M=C.M; W,cor=C.W,C.cor; x,y,z=W.T; r,g,b=cor.T; k=len(W)

# ---- vara: tudo o que está em volta do eixo dela e tem a cor dela
A,B=np.array([-.21,-.95,.508]),np.array([-.19,.95,.622]); u=(B-A)/np.linalg.norm(B-A)
pele=(g>r+.03)&(g>b-.02); azulado=(b>r+.12)&(b>g+.05)
for _ in range(3): # ajusta o eixo ao que foi achado
    t=(W-A)@u; d=np.linalg.norm(W-A-t[:,None]*u,axis=1); fora=(y>.12)|(y<-.80); cano=(d<.075)&~pele&~azulado&fora; q=W[cano]; c=[q[q[:,1]<0].mean(0),q[q[:,1]>0].mean(0)]; u=(c[1]-c[0])/np.linalg.norm(c[1]-c[0]); A=c[0]
t=(W-A)@u; d=np.linalg.norm(W-A-t[:,None]*u,axis=1); RV=np.percentile(d[cano],60); t0,t1=t[cano].min(),t[cano].max(); vara=(d<RV*1.35)&~pele&~azulado&((r-b>.2)|(cor.min(1)>.6)|(cor.max(1)<.35)); vara=C.acha(W[cano][0],vara)|C.acha(A+u*(t1-.02),vara)|(vara&(y>-.80)&(y<-.50)&(r-b>.2)); print('vara',vara.sum(),'raio',RV.round(3),'de',(A+u*t0).round(3),'ate',(A+u*t1).round(3))

# ---- tênis de trás: gira com a meia, em anéis, para a pele não torcer
tras=(z<-.36)&(y>.02); a=-np.pi/2*(1-ss(z,-.47,-.385))*tras; ex,ey=-.245,.15
def torce(v,ox,oy): c,s=np.cos(a),np.sin(a); return np.stack([(v[:,0]-ox)*c-(v[:,1]-oy)*s+ox,(v[:,0]-ox)*s+(v[:,1]-oy)*c+oy,v[:,2]],1)
C.yo=y.copy(); C.W=W=torce(W,ex,ey); C.vn=torce(C.vn,0,0)
# manchas roxas nas meias
tem,q=M.pixels(); q=q[:,:3]@C.R.T; p=M.P[tem]; m=(q[:,2]<-.44)&(p[:,2]>p[:,0]-.05)&(p[:,2]>p[:,1]+.06)&(p[:,1]<.52); p[m]=np.where((q[m,2]>-.52)[:,None],(.90,.88,.88),(.62,.03,.09)); M.P[tem]=p; print('manchas',m.sum())

# ---- peças
amarelo=(r>.6)&(g>.4)&(b<.35); camisa=(r-g>.25)&(r-b>.2)&(x<.04)&(z<.27)
mao=(y<-.62)&(x<-.125)&(z>.25)&~(azulado&(z>.455)); bracoD=(mao|(x<-.12)&(z<=.27)&(y<-.24))&~vara&~amarelo; bracoD=C.acha((-.24,-.76,.35),bracoD)
corte=.27+np.clip(y+.05,-.20,0)*1.0; cabeca=C.acha((0,-.4,.6),~vara&~bracoD&~camisa&~(pele&(y<-.55)&(z<.27)&(x<0))&(z>np.where(y<-.25,-.1,corte)))
maoE=C.acha((-.10,.55,-.1),(y>.235)&(z<.27)&(z>-.33)&~vara&~cabeca)
for n,m in(('cabeca',cabeca),('maoE',maoE),('bracoD',bracoD)): print(n,m.sum(),W[m].min(0).round(2),W[m].max(0).round(2))
C.separa(cabeca,1); C.separa(maoE,2); C.migalhas(1,(0,-.4,.6),0); C.migalhas(2,(-.10,.55,-.1),0); C.partes[bracoD]=0; C.migalhas(0,(-.17,0,-.05),1); v=C.partes.copy(); v[bracoD]=3; v[vara]=4; C.mapa(v,'pecas')
fica=~vara[M.T].any(1); M.F,M.T=M.F[fica],M.T[fica]

# ---- ossos, ainda na pose do original
MAO=(-.239,-.77,float((A+u*((-.77-A[1])/u[1]))[2]))
J={'raiz':(None,(-.17,0,-.9)),'quadril':('raiz',(-.17,.0,-.20)),'tronco':('quadril',(-.17,.0,-.16)),'cabeca':('tronco',(-.05,-.08,.24)),'queixo':('cabeca',(.02,-.28,.22)),
'bracoE':('tronco',(-.04,.05,.19)),'antebracoE':('bracoE',(-.06,.25,.19)),'bracoD':('tronco',(-.27,-.26,.17)),'antebracoD':('bracoD',(-.24,-.60,.13)),'vara':('antebracoD',MAO),
'coxaE':('quadril',(-.10,-.05,-.22)),'canelaE':('coxaE',(-.09,-.24,-.375)),'peE':('canelaE',(-.09,-.21,-.57)),'coxaD':('quadril',(-.24,.04,-.22)),'canelaD':('coxaD',(-.245,.195,-.335)),'peD':('canelaD',(-.245,.155,-.515))}
C.corta(); x,y,z=C.PW.T; N_={o:i for i,o in enumerate(J)}; w=np.zeros((C.k,len(J))); corpo=C.pp==0
def poe(m,**p): w[m]=0; [w.__setitem__((m,N_[o]),v[m] if np.ndim(v) else v) for o,v in p.items()]
q=ss(z,-.24,-.14); poe(corpo,tronco=q,quadril=1-q)
tE=corpo&(z>.02)&(y>.0)&(x>-.14); q=ss(y,.04,.11); poe(tE,tronco=1-q,bracoE=q)
q=ss(-y,.24,.32)*(z>.02); poe(corpo&(y<-.20)&(z>.02),tronco=1-q,bracoD=q); q=ss(-y,.54,.64); poe(corpo&(y<-.45)&(z>.02),bracoD=1-q,antebracoD=q); poe(corpo&(z>.27)&(y<-.5),antebracoD=1)
atras=C.yo[C.de]>=-.005
for lado,dele,joelho,torno,qy in(('E',~atras,-.375,-.55,-.05),('D',atras,-.335,-.50,.04)):
    m=corpo&dele&(z<-.215); t=1-ss(z,-.31,-.225); c=1-ss(z,joelho-.045,joelho+.04); pe=1-ss(z,torno-.05,torno+.04); poe(m,quadril=1-t,**{'coxa'+lado:t*(1-c),'canela'+lado:t*c*(1-pe),'pe'+lado:t*c*pe})
poe(C.pp==2,antebracoE=1); q=(1-ss(z,.20,.28))*ss(-y,.24,.40); poe(C.pp==1,cabeca=1-q,queixo=q)
C.tampa(1,'cabeca',(0,.02,-.03)); C.tampa(2,'antebracoE',(0,-.02,.01))
pescoco=False
for i,l in enumerate(C.bordas(0)):
    p=C.PW[l]; c=p.mean(0); largo=np.linalg.norm(p-c,axis=1).mean(); print('buraco',len(l),c.round(3),largo.round(3))
    if c[1]<-.6: C.fecha(p,(0,0,0),'antebracoD','pele')
    elif c[1]>.18 and c[2]>0: C.fecha(p,(0,-.02,0),'bracoE','carne'); C.toco(c+(0,-.02,0),c+(0,.06,-.01),.018,'bracoE')
    elif len(l)>150:
        C.fecha(p,(0,0,-.04),'tronco','carne')
        if not pescoco: pescoco=True; C.toco(c+(0,0,-.04),c+(.01,-.04,.09),.036,'tronco')
    else: C.fecha(p,(0,0,0),'tronco' if c[2]>-.2 else 'quadril','pele')
C.pesos(J,w,10)
# a faixa da cabeça fica com os furos por onde a vara passava
for l in C.bordas(1):
    p=C.PW[l]
    if p[:,2].mean()>.42: print('faixa',len(l),p.mean(0).round(3)); C.fecha(p,(0,0,0),'cabeca','azul')

# ---- vara nova
def cilindro(a0,a1,raio,tinta,tampas=(False,False)):
    e1=np.cross(u,(1.,0,0)); e1/=np.linalg.norm(e1); e2=np.cross(u,e1); K=14; an=np.arange(K)*2*np.pi/K; anel=(np.outer(np.cos(an),e1)+np.outer(np.sin(an),e2))*raio; ps=np.vstack([A+u*a0+anel,A+u*a1+anel,[A+u*a0],[A+u*a1]]); f=[]
    for j in range(K): i=(j+1)%K; f+=[(j,i,j+K),(i,i+K,j+K)]
    if tampas[0]: f+=[((j+1)%K,j,2*K) for j in range(K)]
    if tampas[1]: f+=[(j+K,(j+1)%K+K,2*K+1) for j in range(K)]
    C.junta(ps,np.array(f),tinta,'vara')
# sai da mão aberta 18° para fora. As medidas são as do jogo (`pole` em src/content/zombies/look.ts) sobre a escala
A=np.array(MAO); u=np.array([-math.sin(math.radians(18)),math.cos(math.radians(18)),.0]); FRENTE,TRAS=1.25/.80,1.2/.80
faixas=[(-FRENTE,-1.13,'verm'),(-1.13,-.83,'branco'),(-.83,.78,'verm'),(.78,1.08,'branco'),(1.08,TRAS,'verm')]
for i,(a0,a1,tinta) in enumerate(faixas): cilindro(a0,a1,RV,tinta,(i==0,i==len(faixas)-1))

# ---- pose de repouso: em pé, com as pernas embaixo do corpo
ang={'coxaE':40,'canelaE':-43,'peE':21,'coxaD':-54,'canelaD':73,'peD':-6}; T={}
for o,(pai,c) in J.items():
    L=Matrix.Translation(Vector(c))@Matrix.Rotation(math.radians(ang.get(o,0)),4,'X')@Matrix.Translation(-Vector(c)); T[o]=T[pai]@L if pai else L
AT=np.array([np.array(T[o]) for o in J]); pesos=[C.w[0]]
for n,o in C.extra: q=np.zeros((n,len(J))); q[:,N_[o]]=1; pesos.append(q)
for i,q in enumerate(pesos):
    G=np.einsum('nj,jab->nab',q,AT); C.pontos[i]=np.einsum('nab,nb->na',G[:,:3,:3],C.pontos[i])+G[:,:3,3]; n=np.einsum('nab,nb->na',G[:,:3,:3],C.normais[i]); C.normais[i]=n/(np.linalg.norm(n,axis=1)[:,None]+1e-12)
C.J=J={o:(p,tuple(T[o]@Vector(c))) for o,(p,c) in J.items()}; P=np.vstack(C.pontos); Wt=np.vstack(pesos)
for o in('peE','peD'): m=Wt[:,N_[o]]>.9; print(o,P[m].min(0).round(3),P[m].max(0).round(3))
C.BASE=np.array([-.17,J['coxaE'][1][1],P[:,2].min()]); J['raiz']=(None,tuple(C.BASE)); C.grava(); print({o:C.jogo(c).round(3).tolist() for o,(_,c) in J.items()})
