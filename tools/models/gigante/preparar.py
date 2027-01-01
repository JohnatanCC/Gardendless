"""Prepara o gigante a partir do original do Meshy: vira de frente, solta o tronco de árvore das pernas em que
ele encostava e põe os ossos. A forma e a pintura são as do original.

    blender -b -P preparar.py -- <original.glb> <pasta de trabalho>"""
import os,sys; sys.path.insert(0,os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'zumbi'))
from corpo import *
C=Corpo(*sys.argv[sys.argv.index('--')+1:][:2],giro=42,escala=1.15,base=(-.22,.30,-.80),tintas={'pele':(.55,.72,.65),'madeira':(.62,.30,.18),'calca':(.18,.36,.52)}); W,cor=C.W,C.cor; x,y,z=W.T; r,g,b=cor.T; k=len(W)

# ---- o tronco: do cabo lascado, atrás, até as tábuas parafusadas, na frente
A,Bb=np.array([.30,1.0,-.27]),np.array([-.08,-1.0,-.45]); d=Bb-A; t=np.clip((W-A)@d/(d@d),0,1); eixo=np.linalg.norm(W-A-t[:,None]*d,axis=1)
pele=(g>r+.03)&(g>b-.02)&(g>.4); azul=(b>r+.15)&(b>g+.08)&(cor.max(1)>.42); sapato=(r<.32)&(g<.12); madeira=~pele&~azul&~sapato&((r>g+.08)|((np.abs(r-b)<.2)&(r<.35)))
livre=((y<-.22)&(z<.06)&(x>-.45))|((eixo<.175)&madeira&~((z>-.215)&(np.abs(y-.08)<.24))); tora=C.acha((-.08,-1.0,-.45),livre)|C.acha((.29,.97,-.26),livre&(y>.3))
C.separa(tora,1); C.mapa(C.partes,'pecas'); print('tora',tora.sum(),W[tora].min(0).round(2),W[tora].max(0).round(2))

J={'raiz':(None,(-.22,.30,-.80)),'quadril':('raiz',(-.22,.28,-.26)),'tronco':('quadril',(-.22,.26,-.12)),'cabeca':('tronco',(-.06,.02,.36)),'queixo':('cabeca',(-.04,-.22,.24)),
'bracoE':('tronco',(.26,.28,.42)),'antebracoE':('bracoE',(.42,.52,.06)),'bracoD':('tronco',(-.66,.12,.38)),'antebracoD':('bracoD',(-.86,.06,.0)),
'coxaE':('quadril',(.03,.28,-.28)),'canelaE':('coxaE',(.05,.24,-.47)),'peE':('canelaE',(.08,.32,-.64)),'coxaD':('quadril',(-.42,.28,-.28)),'canelaD':('coxaD',(-.46,.24,-.47)),'peD':('canelaD',(-.50,.32,-.64))}
C.corta(); x,y,z=C.PW.T; r,g,b=C.CW.T; N={o:i for i,o in enumerate(J)}; w=np.zeros((C.k,len(J))); corpo=C.pp==0
def poe(m,**p): w[m]=0; [w.__setitem__((m,N[o]),v[m] if np.ndim(v) else v) for o,v in p.items()]
pele=(g>r+.03)&(g>.38)&(b<g+.06); marrom=~pele&(r>g+.05)&(z>-.14); a=ss(z,-.22,-.04); poe(corpo,quadril=1-a,tronco=a)
for lado,meio in(('E',1),('D',-1)):
    m=corpo&((x>-.20) if meio>0 else (x<=-.20))&(z<-.24); t=1-ss(z,-.38,-.26); c=1-ss(z,-.53,-.41); pe=1-ss(z,-.67,-.60); poe(m,quadril=1-t,**{'coxa'+lado:t*(1-c),'canela'+lado:t*c*(1-pe),'pe'+lado:t*c*pe})
rosto=corpo&~marrom&(y<.02)&(x>-.36)&(x<.24)&(z>-.13); h=ss(-y,-.02,.12); q=(1-ss(z,.19,.27))*ss(-y,.22,.42)*h; poe(rosto,tronco=1-h,cabeca=h-q,queixo=q)
for lado,s_,dentro,fora,pdentro in(('E',1,.16,.36,.115),('D',-1,.52,.74,.52)):
    X_=x*s_; o=ss(X_,dentro,fora); m=corpo&~rosto&(X_>pdentro)&((pele&(z>-.70)&(z<.62))|(marrom&(z>.14))); o=np.where(pele&(z<.12),1,o); f=1-ss(z,-.08,.14); poe(m,tronco=1-o,**{'braco'+lado:o*(1-f),'antebraco'+lado:o*f})
m=corpo&marrom&(z<.24); f=1-ss(z,-.08,.14); e_=m&((x>.22)|(y>.68)); poe(e_,bracoE=1-f,antebracoE=f); e_=m&(x<-.64); poe(e_,bracoD=1-f,antebracoD=f)
# pelos do braço e o que ficou no meio da mão seguem o antebraço
m=corpo&~marrom&~pele&(((x>.30)&(z>-.60))|(x<-.76))&(z<.14); poe(m&(x>0),antebracoE=1); poe(m&(x<0),antebracoD=1); poe(corpo&(x<-.45)&(y<.0)&(z<-.10)&(z>-.665)&(g>.15),antebracoD=1); poe(~corpo,antebracoE=1)
dedos=corpo&(x>.115)&(y>.28)&(z<-.12)&(z>-.56)&(g>=r)&(b<g+.06); poe(dedos,antebracoE=1) # os dedos na sombra são escuros demais para contar como pele
C.tampa(1,'antebracoE',(0,0,0),('madeira','madeira'))
for l in C.bordas(0): c=C.PW[l].mean(0); mao=c[0]>.14 or c[1]>.3; print('buraco',len(l),c.round(2)); C.fecha(C.PW[l],(0,0,0),'antebracoE' if mao else 'canelaE' if c[2]<-.4 else 'coxaE','pele' if mao else 'calca')
C.pesos(J,w,40); C.grava()
