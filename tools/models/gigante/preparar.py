"""Prepara o gigante a partir do original do Meshy: vira de frente, solta o tronco de árvore das pernas e da
corda em que ele encostava, limpa a tinta clara que escorria nas costas do colete e põe os ossos. De resto, a
forma e a pintura são as do original.

    blender -b -P preparar.py -- <original.glb> <pasta de trabalho>"""
import os,sys; sys.path.insert(0,os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'zumbi'))
from corpo import *
C=Corpo(*sys.argv[sys.argv.index('--')+1:][:2],giro=42,escala=1.15,base=(-.22,.30,-.80),tintas={'pele':(.55,.72,.65),'madeira':(.62,.30,.18),'calca':(.18,.36,.52),'corda':(.50,.31,.14)}); W,cor=C.W,C.cor; x,y,z=W.T; r,g,b=cor.T; k=len(W)

# ---- as costas: a pele que aparece na gola acaba no alto do ombro, e dali para trás é só colete
tem,V=C.M.pixels(); px,py,pz=(V@C.R.T).T; tinta=C.M.P[tem]; colete=np.median(cor[(x>-.4)&(x<-.1)&(y>.5)&(z>.2)&(z<.6)],0)
m=(py>.30)&(((px>-.15)&(px<.12)&(pz>.5))|((px>-.15)&(px<.2)&(pz>.6)))&(np.linalg.norm(tinta-colete,axis=1)>.03); tinta[m]=colete; C.M.P[tem]=tinta; print('costas',m.sum())

# ---- o tronco: do cabo lascado, atrás, até as tábuas parafusadas, na frente
A,Bb=np.array([.30,1.0,-.27]),np.array([-.08,-1.0,-.45]); d=Bb-A; t=np.clip((W-A)@d/(d@d),0,1); eixo=np.linalg.norm(W-A-t[:,None]*d,axis=1)
pele=(g>r+.03)&(g>b-.02)&(g>.4); azul=(b>r+.15)&(b>g+.08)&(cor.max(1)>.42); sapato=(r<.32)&(g<.12); madeira=~pele&~azul&~sapato&((r>g+.08)|((np.abs(r-b)<.2)&(r<.35)))
livre=((y<-.22)&(z<.06)&(x>-.45))|((eixo<.175)&madeira)
# a ponta da corda está fundida nele: o que passa do contorno de oito lados, medido onde não há corda, é corda
d/=np.linalg.norm(d); lado=np.cross(d,[0,0,1.]); lado/=np.linalg.norm(lado); alto=np.cross(lado,d); q=W-A; volta=np.arctan2(q@alto,q@lado); K=72; fatia=((volta+np.pi)/(2*np.pi)*K).astype(int)%K; contorno=np.full(len(W),9.); limpo=livre&(y>-.14)&(y<.10)
for i in range(K):
    m=limpo&(fatia==i); aqui=fatia==i
    if m.sum()>20: contorno[aqui]=np.polyval(np.polyfit(y[m],eixo[m],1),y[aqui])
corda=C.acha((.12,.20,-.24),madeira&(x>.02)&(y>.10)&(y<.36)&(z>-.36)&(z<-.18)&(q@lado>-.02)&(eixo>contorno+.012)); livre&=~corda; tora=C.acha((-.08,-1.0,-.45),livre)|C.acha((.29,.97,-.26),livre&(y>.3))
C.separa(tora,1); C.mapa(C.partes,'pecas'); print('tora',tora.sum(),W[tora].min(0).round(2),W[tora].max(0).round(2))

J={'raiz':(None,(-.22,.30,-.80)),'quadril':('raiz',(-.22,.28,-.26)),'tronco':('quadril',(-.22,.26,-.12)),'cabeca':('tronco',(-.06,.02,.36)),'queixo':('cabeca',(-.04,-.22,.24)),
'bracoE':('tronco',(.26,.28,.42)),'antebracoE':('bracoE',(.42,.52,.06)),'bracoD':('tronco',(-.66,.12,.38)),'antebracoD':('bracoD',(-.86,.06,.0)),
'coxaE':('quadril',(.03,.28,-.28)),'canelaE':('coxaE',(.05,.24,-.47)),'peE':('canelaE',(.08,.32,-.64)),'coxaD':('quadril',(-.42,.28,-.28)),'canelaD':('coxaD',(-.46,.24,-.47)),'peD':('canelaD',(-.50,.32,-.64))}
# onde a corda encostava, o tronco fica da cor da madeira
V=C.M.pixels(C.borra(corda.astype(float),25),C.partes.astype(float))[1]; tinta=C.M.P[tem]; topo=(C.partes==1)&(y>-.1)&(y<.08)&(alto[2]*(q@alto)>.07); m=(V[:,3]>.01)&(V[:,4]>.5); tinta[m]=np.median(cor[topo],0); C.M.P[tem]=tinta; print('encosto',m.sum(),topo.sum())
x0,y0,z0=W.T; C.corta(); x,y,z=C.PW.T; r,g,b=C.CW.T; N={o:i for i,o in enumerate(J)}; w=np.zeros((C.k,len(J))); corpo=C.pp==0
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
dedos=corpo&(x>.115)&(y>.28)&(z<-.12)&(z>-.56)&(g>=r)&(b<g+.06)&~((g<.36)&(b>g)); poe(dedos,antebracoE=1) # os dedos na sombra são escuros demais para contar como pele; o remendo da calça é cinza-azulado
no=corpo&C.acha((.12,.20,-.24),(C.partes==0)&(x0>.02)&(x0<.36)&(y0>.08)&(y0<.62)&(z0>-.36)&(z0<-.02)&(cor[:,0]>cor[:,1]+.08)&(cor[:,1]>cor[:,2]+.06)&((eixo>.17)|(eixo>contorno+.012)))[C.de]; no|=corpo&corda[C.de]; poe(no,quadril=.6,tronco=.4) # o nó e as pontas da corda andam inteiros, com a cintura
C.tampa(1,'antebracoE',(0,0,0),('madeira','madeira'))
for l in C.bordas(0):
    c=C.PW[l].mean(0)
    if c[0]<.18 and c[1]<.31 and c[2]>-.36:
        n=c-A; n-=(n@d)*d; n/=np.linalg.norm(n); m=no&(np.linalg.norm(C.PW-c,axis=1)<.09); C.PW[m]+=n*.03*(1-np.linalg.norm(C.PW[m]-c,axis=1)/.09)[:,None]; C.pontos[0]=C.PW[C.inv] # a ponta encolhe um pouco, para não roçar no tronco
        print('corda',len(l),c.round(2)); w_=np.zeros((2*len(l)+1,len(J))); w_[:,N['quadril']]=.6; w_[:,N['tronco']]=.4; C.fecha(C.PW[l],tuple(-.012*n),w_,'corda'); continue
    mao=c[0]>.14 or c[1]>.3; print('buraco',len(l),c.round(2)); C.fecha(C.PW[l],(0,0,0),'antebracoE' if mao else 'canelaE' if c[2]<-.4 else 'coxaE','pele' if mao else 'calca')
C.pesos(J,w,40); C.grava()
