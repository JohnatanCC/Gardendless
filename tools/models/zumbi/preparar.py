"""Prepara o zumbi comum a partir do original do Meshy: vira de frente, tira o borrão vermelho da nuca, separa a
cabeça e o antebraço esquerdo (que caem na batalha), fecha os cortes e põe os ossos.

    blender -b -P preparar.py -- <original.glb> <pasta de trabalho>"""
import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from corpo import *
C=Corpo(*sys.argv[sys.argv.index('--')+1:][:2],giro=45,escala=.55,base=(.05,.30,-.95)); W,cor=C.W,C.cor; x,y,z=W.T; r,g,b=cor.T; k=len(W)

# ---- borrão vermelho da nuca: volta a ser pele
tem,q=C.M.pixels(); q=q[:,:3]@C.R.T; p=C.M.P[tem]; zona=ss(q[:,1],.02,.14)*ss(q[:,0],.0,.1)*ss(q[:,2],.36,.42)*(1-ss(q[:,2],.56,.62)); pele=np.array([.292,.522,.443]); m=(zona*ss(p[:,0]-p[:,1],-.20,-.14))[:,None]; print('borrao',int((m>.5).sum())); C.M.P[tem]=p*(1-m)+pele*m

# ---- peças
casaco=(r-g>.12)&(r-b>.05); gola=-.224+.68*np.clip(y,.02,1); azul=(b>r+.08)&(b>g+.03); claro=(cor.min(1)>.5)
livre=(~casaco&~azul&(z>gola-.10)&~(claro&(z<-.2)))|(z>gola+.07)|((y<-.1)&(np.abs(x-.12)<.42)&(z>-.12)); livre&=~((z<-.12)&(((np.abs(x-.12)>.36)&(y<-.06))|(y<-.42)))&~((x>.31)&(z<-.16))&~((x<-.24)&(z<-.195)) # sem as mãos
cabeca=C.acha((.05,.1,.8),livre); verde=(g>r+.02)&(g>b-.02)
# os polegares vieram grudados no queixo: ali, é dedo o que passa da curva da cabeça
centro=np.array([-.02,-.05,.12]); d=W-centro; raio=np.linalg.norm(d,axis=1); u=d/raio[:,None]; termos=lambda u:np.stack([u[:,0]**i*u[:,1]**j*u[:,2]**l for i in range(4) for j in range(4) for l in range(4) if i+j+l in(3,4)],1)
perto=((x>.16)&(y<-.12)&(z<-.09))|((x<-.2)&(y<-.06)&(z<-.06)); bom=np.where(cabeca&verde&~claro&~perto&(z<.02)&(y<.12)&(raio>.2)&((C.vn*u).sum(1)>.6)&(z>gola+.02))[0]; bom=np.random.default_rng(1).choice(bom,min(len(bom),30000),replace=False); ok=np.ones(len(bom),bool)
for _ in range(5): cf=np.linalg.lstsq(termos(u[bom[ok]]),raio[bom[ok]],rcond=1e-6)[0]; rs=raio[bom]-termos(u[bom])@cf; ok=np.abs(rs)<2.5*np.std(rs[ok])+1e-4
print('curva da cabeca',np.std(rs[ok]).round(4)); i=np.where(perto)[0]; sobra=np.full(k,-1.); sobra[i]=raio[i]-termos(u[i])@cf; dedo=perto&(sobra>.012)&(z<-.09); cabeca=(cabeca|(perto&verde&(sobra>-.05)&(z>-.24)))&~dedo
def mao(c,lado): dela=~cabeca&(z<-.05)&(lado*(x-.08)>0); return C.acha(c,dela&((y<-.1)|((verde|claro)&(y<.22))))
maoE,maoD=mao((.37,-.3,-.35),1),mao((-.42,-.25,-.35),-1)
C.separa(cabeca,1); C.separa(maoE,2); C.migalhas(1,(.05,.1,.8),np.where(x>.05,2,0)); C.migalhas(2,(.37,-.3,-.35),0); C.migalhas(0,(.05,.45,-.2),np.where(x>.05,2,1)); v=C.partes.copy(); v[maoD&(v==0)]=3; C.mapa(v,'pecas')
for n,m in(('cabeca',cabeca),('maoE',maoE),('maoD',maoD)): print(n,m.sum(),W[m].min(0).round(2),W[m].max(0).round(2))

# ---- ossos: (pai, lugar)
J={'raiz':(None,(.05,.30,-.95)),'quadril':('raiz',(.05,.30,-.50)),'tronco':('quadril',(.05,.28,-.42)),'cabeca':('tronco',(.05,.20,-.10)),'queixo':('cabeca',(.10,-.02,.08)),
'bracoE':('tronco',(.44,.22,-.18)),'antebracoE':('bracoE',(.42,.06,-.27)),'bracoD':('tronco',(-.32,.18,-.20)),'antebracoD':('bracoD',(-.34,.02,-.29)),
'coxaE':('quadril',(.27,.33,-.48)),'canelaE':('coxaE',(.27,.33,-.62)),'peE':('canelaE',(.27,.33,-.76)),'coxaD':('quadril',(-.15,.33,-.48)),'canelaD':('coxaD',(-.15,.33,-.62)),'peD':('canelaD',(-.15,.33,-.76))}
C.corta(); x,y,z=C.PW.T; r,g,b=C.CW.T; N={o:i for i,o in enumerate(J)}; w=np.zeros((C.k,len(J))); azul=(b>r+.05)&(b>g); corpo=C.pp==0
def poe(m,**p): w[m]=0; [w.__setitem__((m,N[o]),v[m] if np.ndim(v) else v) for o,v in p.items()]
poe(corpo,tronco=1); a=ss(z,-.62,-.44); poe(corpo&azul,quadril=a,tronco=0*a)
for lado,cx in(('E',.27),('D',-.15)):
    dele=(x>.06)==(lado=='E'); t=1-ss(z,-.60,-.47); c=1-ss(z,-.68,-.56); pe=1-ss(z,-.765,-.725); m=corpo&dele&(azul|(z<-.70))&(z<-.44)
    poe(m,quadril=1-t,**{'coxa'+lado:t*(1-c),'canela'+lado:t*c*(1-pe),'pe'+lado:t*c*pe})
manga=corpo&~azul&(z<-.02)&(z>-.42); poe(manga&(x>.40),tronco=1-ss(x,.40,.50),bracoE=ss(x,.40,.50)); poe(manga&(x<-.28),tronco=1-ss(-x,.28,.36),bracoD=ss(-x,.28,.36))
mD=corpo&(x<-.2)&(y<.06)&(g>r+.02)&(z<-.05); t=ss(-y,-.05,.08); poe(mD,bracoD=1-t,antebracoD=t); poe(C.pp==2,antebracoE=1)
q=(1-ss(z,-.04,.05))*ss(-y,-.02,.24); poe(C.pp==1,cabeca=1-q,queixo=q)
C.tampa(1,'cabeca',(0,.03,-.10)); C.tampa(2,'antebracoE',(0,.03,.01))
# no corpo, a gola e a manga ficam fundas, com a ponta do osso aparecendo
for l in C.bordas(0):
    p=C.PW[l]; c=p.mean(0); largo=np.linalg.norm(p-c,axis=1).mean(); print('buraco',len(l),c.round(3),largo.round(3)); gola=largo>.15; manga=not gola and c[1]>.05 and len(l)>100; osso='tronco' if gola else 'bracoE' if c[0]>0 else 'antebracoD'; C.fecha(p,(0,0,-.07) if gola else (0,.05,.01) if manga else (0,0,0),osso,'carne' if gola or manga else 'pele')
    if gola: C.toco(c+(0,0,-.07),c+(0,-.02,.13),.05,osso)
    elif manga: C.toco(c+(0,.05,.01),c+(-.005,-.05,-.004),.017,osso)
C.pesos(J,w,14); C.grava()
