"""Animações da Noz. Ela é dura e pesada: quase não dobra, mas amassa, balança e quica."""
import os,sys,json; sys.dont_write_bytecode=True; X=sys.argv[-1]+'/'; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from clipes import Clip; Clip.ossos=json.load(open(X+'bones.json'))
# rx positivo inclina para a frente.
def massa(c,t,v,q=.6):
    c.k('raiz','sy',t,v)
    for a in('sx','sz'): c.k('raiz',a,t,[1+(1-k)*q for k in v])
# ---- parada: respira e balança devagar de um lado para o outro
c=P=Clip('Parada',2.8)
c.onda('raiz','sy',.014,.1,2,1); c.onda('raiz','sx',-.008,.1,2,1); c.onda('raiz','sz',-.008,.1,2,1); c.onda('corpo','rz',1.7); c.onda('barriga','rz',1.1,.06); c.onda('cabeca','rz',-1.5,.15); c.onda('cabeca','ry',2,.05); c.onda('cabeca','rx',-1.1,.12,2)
# ---- firme: junta força, estufa e fica plantada no lugar, tremendo de esforço
c=A=Clip('Firme',1.5); t=[0,.2,.34,.46,.62,1.05,1.25,1.5]
massa(c,t,[1,1.07,1.08,.86,.93,.94,1.03,1]); c.k('corpo','rx',t,[0,-7,-8,9,6,6,-2,0]); c.k('cabeca','rx',t,[0,-5,-5,6,3,3,-2,0]); c.k('raiz','py',t,[0,.04,.05,0,0,0,0,0])
c.k('corpo','rz',[0,.55,.63,.71,.79,.87,.95,1.05,1.5],[0,0,1.6,-1.6,1.4,-1.4,1,0,0])
# ---- feliz: dois pulinhos gordos, caindo de um lado e do outro
c=H=Clip('Feliz',1.6); t=[0,.14,.34,.54,.68,.88,1.08,1.22,1.6]
c.k('raiz','py',t,[0,0,.16,0,0,.13,0,0,0]); massa(c,t,[1,.86,1.08,.88,.88,1.07,.90,1.03,1]); c.k('corpo','rz',t,[0,0,-11,-5,0,11,5,0,0]); c.k('cabeca','rz',t,[0,0,-4,3,0,4,-3,0,0]); c.k('corpo','rx',t,[0,4,-5,2,4,-5,2,0,0])
# ---- dano: tranco para trás e volta balançando, como joão-bobo
c=D=Clip('Dano',.8); t=[0,.08,.24,.42,.6,.8]
c.k('corpo','rx',t,[0,-13,7,-4,1.5,0]); c.k('cabeca','rx',t,[0,-5,4,-2,1,0]); c.k('corpo','rz',t,[0,4,-3,2,-1,0]); massa(c,t,[1,.92,1.04,.98,1.01,1])
# ---- plantar: estoura da terra e assenta com peso
c=Q=Clip('Plantar',1.2); t=[0,.3,.5,.68,.84,1.0,1.2]
c.k('raiz','sy',t,[.02,.02,1.18,.82,1.06,.98,1])
for a in('sx','sz'): c.k('raiz',a,t,[.02,.02,.88,1.12,.97,1.01,1])
c.k('raiz','py',t,[0,0,.12,0,0,0,0]); c.k('corpo','rz',t,[0,0,-6,4,-2,1,0])
json.dump([c.out() for c in(P,A,H,D,Q)],open(X+'clips.json','w')); print('ok')
