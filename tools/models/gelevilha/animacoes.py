"""Animações da Gelevilha. Cada linha é: osso, eixo, tempos em segundos, valores."""
import os,sys,json; sys.dont_write_bytecode=True; X=sys.argv[-1]+'/'; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from clipes import Clip; Clip.ossos=json.load(open(X+'bones.json'))
# rx positivo inclina para a frente. Os cristais saem por trás: abrem com ry e arrepiam com rx negativo.
CHAO=(('chaoA','rz',-1),('chaoB','rx',-1),('chaoC','rz',1),('chaoD','rx',1))
def chao(c,t,v):
    for o,x,s in CHAO: c.k(o,x,t,[s*k for k in v])
def crista(c,t,v): # v>0: arrepia e abre
    c.k('crista','rx',t,[-.5*k for k in v]); c.k('cristaE','ry',t,[.5*k for k in v]); c.k('cristaD','ry',t,[-.5*k for k in v]); c.k('cristaE','rx',t,[-.5*k for k in v]); c.k('cristaD','rx',t,[-.5*k for k in v])
def corpo(c,t,v):
    c.k('raiz','sy',t,v)
    for a in('sx','sz'): c.k('raiz',a,t,[1+(1-k)*.45 for k in v])
# ---- parada: calma e fria; de vez em quando um arrepio corre pelos cristais
c=P=Clip('Parada',2.4); c.onda('caule','rx',1.8,0,1); c.onda('caule','rz',1.8); c.onda('caule2','rx',2,.1,1); c.onda('caule2','rz',1.8,.1); c.onda('cabeca','rx',-2.8,.16,1); c.onda('cabeca','rz',-2.6,.2); c.onda('cabeca','ry',2.2,.05); c.onda('boca','s',.014,.2,2,1)
c.onda('crista','rx',1.6,.3); c.k('cristaE','ry',[0,1.5,1.58,1.66,1.74,1.82,1.95,2.4],[0,0,4,-3,3,-2,0,0]); c.k('cristaD','ry',[0,1.5,1.58,1.66,1.74,1.82,1.95,2.4],[0,0,-4,3,-3,2,0,0])
for (o,x,s),f in zip(CHAO,(.1,.2,.15,.05)): c.onda(o,x,s*1.4,f)
# ---- atirar: puxa o ar frio, os cristais se arrepiam e ela sopra aos 0,42 s
c=A=Clip('Atirar',1.1); t=[0,.16,.34,.42,.50,.66,.86,1.1]
c.k('caule','rx',t,[0,-7,-11,8,9,2,-1,0]); c.k('caule2','rx',t,[0,-7,-12,9,10,2,-1,0]); c.k('cabeca','rx',t,[0,5,11,-8,-9,-2,1,0]); c.k('cabeca','s',t,[1,1.02,1.07,.97,.97,1.01,1,1]); c.k('boca','s',t,[1,.92,.80,1.24,1.14,.96,1.02,1]); c.k('boca','e',t,[1,.96,.88,1.13,1.06,.98,1.01,1])
corpo(c,t,[1,.97,.93,1.04,1.03,.98,1.01,1]); crista(c,t,[0,8,20,-14,-10,6,-2,0]); chao(c,t,[0,-2,-5,9,6,-2,1,0])
# ---- feliz: dois pulinhos, com os cristais tilintando
c=H=Clip('Feliz',1.6); t=[0,.14,.34,.54,.68,.88,1.08,1.22,1.6]
c.k('raiz','py',t,[0,0,.12,0,0,.10,0,0,0]); corpo(c,t,[1,.86,1.08,.92,.88,1.07,.94,1.02,1]); c.k('caule','rz',t,[0,0,-7,-3,0,7,3,0,0]); c.k('caule2','rz',t,[0,0,-8,-4,0,8,4,0,0]); c.k('cabeca','rz',t,[0,0,12,8,0,-12,-8,0,0]); c.k('cabeca','rx',t,[0,8,-11,0,8,-11,0,-3,0]); c.k('boca','s',t,[1,.94,1.1,1,.95,1.1,1,1,1])
crista(c,t,[0,-8,20,-6,-8,20,-6,3,0]); chao(c,t,[0,-5,13,2,-5,12,2,0,0])
# ---- dano: tranco para trás
c=D=Clip('Dano',.7); t=[0,.08,.2,.36,.52,.7]
c.k('caule','rx',t,[0,-12,-7,4,-1,0]); c.k('caule2','rx',t,[0,-12,-6,4,-1,0]); c.k('cabeca','rx',t,[0,13,2,-6,2,0]); c.k('cabeca','rz',[0,.08,.17,.26,.36,.48,.7],[0,8,-9,7,-4,2,0]); c.k('boca','s',t,[1,.86,1.08,.97,1.01,1]); corpo(c,t,[1,.9,1.04,.98,1.01,1]); crista(c,t,[0,24,-14,8,-3,0]); chao(c,t,[0,7,-3,2,0,0])
# ---- plantar: brota encolhida, estica e os cristais se abrem por último
c=Q=Clip('Plantar',1.2); t=[0,.34,.56,.74,.92,1.05,1.2]
c.k('raiz','sy',t,[.02,.02,1.16,.92,1.04,.99,1])
for a in('sx','sz'): c.k('raiz',a,t,[.02,.02,.9,1.06,.98,1,1])
c.k('caule','rx',t,[26,26,-9,5,-2,0,0]); c.k('caule2','rx',t,[34,34,-11,6,-2,0,0]); c.k('cabeca','rx',t,[30,30,-14,8,-4,1,0]); c.k('boca','s',t,[.7,.7,1.14,.94,1.03,1,1]); c.k('crista','s',t,[.3,.3,.35,.8,1.15,.96,1]); crista(c,t,[-20,-20,-20,10,16,-4,0]); chao(c,t,[50,50,-9,6,-3,1,0])
json.dump([c.out() for c in(P,A,H,D,Q)],open(X+'clips.json','w')); print('ok')
