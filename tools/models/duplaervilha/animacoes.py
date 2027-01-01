"""Animações da Duplaervilha. Cada linha é: osso, eixo, tempos em segundos, valores."""
import os,sys,json; sys.dont_write_bytecode=True; X=sys.argv[-1]+'/'; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from clipes import Clip; Clip.ossos=json.load(open(X+'bones.json'))
# rx positivo inclina para a frente. As folhas de trás saem pelo lado: abrem e fecham com rz e balançam com rx.
CHAO=(('chaoA','rz',-1),('chaoB','rx',-1),('chaoC','rz',1),('chaoD','rx',1))
def chao(c,t,v):
    for o,x,s in CHAO: c.k(o,x,t,[s*k for k in v])
def folhas(c,t,v):
    for o,f in(('folha1',.8),('folha2',1),('folha3',1.2)): c.k(o,'rx',t,[f*k for k in v]); c.k(o,'rz',t,[-.5*f*k for k in v])
def corpo(c,t,v):
    c.k('raiz','sy',t,v)
    for a in('sx','sz'): c.k('raiz',a,t,[1+(1-k)*.45 for k in v])
# ---- parada: firme, com a cabeça marcando o passo de quem está pronta para brigar
c=P=Clip('Parada',2.0)
c.onda('caule','rx',2,0,2); c.onda('caule','rz',2.2); c.onda('caule2','rx',2.6,.1,2); c.onda('caule2','rz',2,.1); c.onda('cabeca','rx',-3.4,.16,2); c.onda('cabeca','rz',-3,.2); c.onda('cabeca','ry',2.6,.05); c.onda('boca','s',.016,.2,2,1)
for o,f in(('folha1',.28),('folha2',.34),('folha3',.4)): c.onda(o,'rx',4.5,f,2); c.onda(o,'rz',2.5,f+.1)
for (o,x,s),f in zip(CHAO,(.1,.2,.15,.05)): c.onda(o,x,s*1.6,f)
# ---- atirar: enche o peito e cospe duas vezes, em 0,42 s e 0,68 s; a segunda sai com mais coice
c=A=Clip('Atirar',1.25); t=[0,.14,.34,.42,.48,.58,.68,.75,.90,1.06,1.25]
c.k('caule','rx',t,[0,-6,-11,7,8,-6,9,11,2,-1,0]); c.k('caule2','rx',t,[0,-6,-12,8,9,-7,10,12,2,-1,0]); c.k('cabeca','rx',t,[0,4,10,-7,-8,6,-9,-12,-2,1,0])
c.k('cabeca','s',t,[1,1.02,1.07,.98,.98,1.05,.97,.96,1.01,1,1]); c.k('boca','s',t,[1,.92,.82,1.22,1.12,.84,1.27,1.18,.95,1.02,1]); c.k('boca','e',t,[1,.96,.88,1.12,1.05,.88,1.16,1.09,.97,1.01,1])
corpo(c,t,[1,.97,.93,1.04,1.02,.95,1.05,1.04,.98,1.01,1]); folhas(c,t,[0,6,12,-16,-10,10,-20,-16,8,-3,0]); chao(c,t,[0,-2,-5,8,5,-4,9,6,-2,1,0])
# ---- feliz: dois pulinhos com a cabeça balançando
c=H=Clip('Feliz',1.6); t=[0,.14,.34,.54,.68,.88,1.08,1.22,1.6]
c.k('raiz','py',t,[0,0,.12,0,0,.10,0,0,0]); corpo(c,t,[1,.86,1.08,.92,.88,1.07,.94,1.02,1])
c.k('caule','rz',t,[0,0,-7,-3,0,7,3,0,0]); c.k('caule2','rz',t,[0,0,-8,-4,0,8,4,0,0]); c.k('cabeca','rz',t,[0,0,12,8,0,-12,-8,0,0]); c.k('cabeca','rx',t,[0,8,-11,0,8,-11,0,-3,0]); c.k('boca','s',t,[1,.94,1.1,1,.95,1.1,1,1,1])
folhas(c,t,[0,10,-20,8,10,-20,8,-4,0]); chao(c,t,[0,-5,13,2,-5,12,2,0,0])
# ---- dano: tranco para trás
c=D=Clip('Dano',.7); t=[0,.08,.2,.36,.52,.7]
c.k('caule','rx',t,[0,-12,-7,4,-1,0]); c.k('caule2','rx',t,[0,-12,-6,4,-1,0]); c.k('cabeca','rx',t,[0,13,2,-6,2,0]); c.k('cabeca','rz',[0,.08,.17,.26,.36,.48,.7],[0,8,-9,7,-4,2,0]); c.k('boca','s',t,[1,.86,1.08,.97,1.01,1])
corpo(c,t,[1,.9,1.04,.98,1.01,1]); folhas(c,t,[0,18,-14,8,-3,0]); chao(c,t,[0,7,-3,2,0,0])
# ---- plantar: brota enrolada e estica
c=Q=Clip('Plantar',1.2); t=[0,.34,.56,.74,.92,1.05,1.2]
c.k('raiz','sy',t,[.02,.02,1.16,.92,1.04,.99,1])
for a in('sx','sz'): c.k('raiz',a,t,[.02,.02,.9,1.06,.98,1,1])
c.k('caule','rx',t,[26,26,-9,5,-2,0,0]); c.k('caule2','rx',t,[34,34,-11,6,-2,0,0]); c.k('cabeca','rx',t,[30,30,-14,8,-4,1,0]); c.k('boca','s',t,[.7,.7,1.14,.94,1.03,1,1]); folhas(c,t,[24,24,-18,9,-4,1,0]); chao(c,t,[50,50,-9,6,-3,1,0])
json.dump([c.out() for c in(P,A,H,D,Q)],open(X+'clips.json','w')); print('ok')
