"""Animações da Dispara-ervilha. Cada linha é: osso, eixo, tempos em segundos, valores."""
import os,sys,json; X=sys.argv[-1]+'/'; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from clipes import Clip; Clip.ossos=json.load(open(X+'bones.json'))
# rx positivo inclina para a frente. A folha de cima abre para trás com rx negativo.
def chao(c,t,v):
    for o,x,sg in(('folhaE','rz',-1),('folhaD','rz',1),('folhaF','rx',-1),('folhaT','rx',1)): c.k(o,x,t,[sg*k for k in v])
def folha(c,t,v,ponta=1.3):
    c.k('folha1','rx',t,v); c.k('folha2','rx',t,[k*ponta for k in v]); c.k('folha3','rx',t,[k*ponta for k in v])
def corpo(c,t,v):
    c.k('raiz','sy',t,v)
    for a in('sx','sz'): c.k('raiz',a,t,[1+(1-k)*.45 for k in v])
# ---- parada: o balanço de quem está dançando no lugar
c=P=Clip('Parada',2.0)
c.onda('caule','rx',2.4,0,2); c.onda('caule','rz',2.6); c.onda('caule2','rx',3,.1,2); c.onda('caule2','rz',2.4,.1); c.onda('cabeca','rx',-4,.16,2); c.onda('cabeca','rz',-3.4,.2); c.onda('cabeca','ry',3,.05)
c.onda('boca','s',.018,.2,2,1); c.onda('folha1','rx',4,.3,2); c.onda('folha2','rx',5,.38,2); c.onda('folha3','rx',7,.46,2); c.onda('folha1','rz',3,.2)
for o,x,s,f in(('folhaE','rz',-1.8,.1),('folhaD','rz',1.8,.2),('folhaF','rx',-1.5,.15),('folhaT','rx',1.5,.05)): c.onda(o,x,s,f)
# ---- atirar: puxa o ar, incha e cospe em 0,42 s
c=A=Clip('Atirar',1.0); t=[0,.14,.34,.42,.48,.62,.8,1.0]
c.k('caule','rx',t,[0,-6,-11,8,10,2,-1,0]); c.k('caule2','rx',t,[0,-6,-12,9,11,2,-1,0]); c.k('cabeca','rx',t,[0,4,10,-8,-10,-2,1,0])
c.k('cabeca','s',t,[1,1.02,1.07,.97,.97,1.01,1,1]); c.k('boca','s',t,[1,.92,.82,1.24,1.16,.95,1.02,1]); c.k('boca','e',t,[1,.96,.88,1.14,1.08,.97,1.01,1])
corpo(c,t,[1,.97,.93,1.05,1.03,.98,1.01,1]); folha(c,t,[0,6,12,-20,-16,8,-3,0]); chao(c,t,[0,-2,-5,9,6,-2,1,0])
# ---- feliz: dois pulinhos com a cabeça balançando
c=H=Clip('Feliz',1.6); t=[0,.14,.34,.54,.68,.88,1.08,1.22,1.6]
c.k('raiz','py',t,[0,0,.13,0,0,.11,0,0,0]); corpo(c,t,[1,.86,1.08,.92,.88,1.07,.94,1.02,1])
c.k('caule','rz',t,[0,0,-8,-3,0,8,3,0,0]); c.k('caule2','rz',t,[0,0,-9,-4,0,9,4,0,0]); c.k('cabeca','rz',t,[0,0,13,8,0,-13,-8,0,0]); c.k('cabeca','rx',t,[0,8,-12,0,8,-12,0,-3,0]); c.k('boca','s',t,[1,.94,1.1,1,.95,1.1,1,1,1])
folha(c,t,[0,12,-22,8,12,-22,8,-4,0]); chao(c,t,[0,-5,14,2,-5,13,2,0,0])
# ---- dano: tranco para trás
c=D=Clip('Dano',.7); t=[0,.08,.2,.36,.52,.7]
c.k('caule','rx',t,[0,-13,-7,4,-1,0]); c.k('caule2','rx',t,[0,-13,-6,4,-1,0]); c.k('cabeca','rx',t,[0,14,2,-6,2,0]); c.k('cabeca','rz',[0,.08,.17,.26,.36,.48,.7],[0,8,-9,7,-4,2,0]); c.k('boca','s',t,[1,.86,1.08,.97,1.01,1])
corpo(c,t,[1,.9,1.04,.98,1.01,1]); folha(c,t,[0,20,-14,8,-3,0]); chao(c,t,[0,8,-3,2,0,0])
# ---- plantar: brota enrolada e estica
c=Q=Clip('Plantar',1.2); t=[0,.34,.56,.74,.92,1.05,1.2]
c.k('raiz','sy',t,[.02,.02,1.16,.92,1.04,.99,1])
for a in('sx','sz'): c.k('raiz',a,t,[.02,.02,.9,1.06,.98,1,1])
c.k('caule','rx',t,[26,26,-9,5,-2,0,0]); c.k('caule2','rx',t,[34,34,-11,6,-2,0,0]); c.k('cabeca','rx',t,[30,30,-14,8,-4,1,0]); c.k('boca','s',t,[.7,.7,1.14,.94,1.03,1,1]); folha(c,t,[30,30,-22,10,-4,1,0]); chao(c,t,[60,60,-10,7,-3,1,0])
json.dump([c.out() for c in(P,A,H,D,Q)],open(X+'clips.json','w')); print('ok')
