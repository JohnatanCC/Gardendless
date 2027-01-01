"""Animações do Girassol. Cada linha é: osso, eixo, tempos em segundos, valores."""
import os,sys,json; X=sys.argv[-1]+'/'; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from math import sin,cos,pi
from clipes import Clip; Clip.ossos=json.load(open(X+'bones.json'))
# rx positivo inclina para a frente.
def chao(c,t,v):
    for o,x,sg in(('folhaE','rz',-1),('folhaD','rz',1),('folhaF','rx',-1),('folhaT','rx',1)): c.k(o,x,t,[sg*k for k in v])
def bracos(c,t,v): c.k('folhinhaE','rz',t,[-k for k in v]); c.k('folhinhaD','rz',t,v)
def petalas(c,t,v,atraso=0):
    """Positivo abre as pétalas para trás; negativo fecha sobre o rosto."""
    for i in range(8):
        a=i*pi/4; q=[t[0]]+[min(k+atraso*(1-sin(a))/2,t[-1]-.001*(len(t)-j)) for j,k in enumerate(t[1:-1])]+[t[-1]]
        c.k(f'petala{i}','rx',q,[-k*sin(a) for k in v]); c.k(f'petala{i}','ry',q,[k*cos(a) for k in v])
def corpo(c,t,v):
    c.k('raiz','sy',t,v)
    for a in('sx','sz'): c.k('raiz',a,t,[1+(1-k)*.45 for k in v])
# ---- parada: balança de um lado para o outro, com a cabeça chegando depois
c=P=Clip('Parada',2.4)
c.onda('caule','rz',3.2); c.onda('caule2','rz',3.4,.07); c.onda('cabeca','rz',-3.2,.16); c.onda('cabeca','ry',3,.05); c.onda('caule','rx',1.5,0,2); c.onda('cabeca','rx',-2.4,.12,2); c.onda('raiz','sy',.012,.1,2,1)
for i in range(8): a=i*pi/4; c.onda(f'petala{i}','rx',-2.6*sin(a),.25+i/16,1); c.onda(f'petala{i}','ry',2.6*cos(a),.25+i/16,1)
c.onda('folhinhaE','rz',-6,.2,2); c.onda('folhinhaD','rz',6,.3,2)
for o,x,s,f in(('folhaE','rz',-1.8,.1),('folhaD','rz',1.8,.2),('folhaF','rx',-1.5,.15),('folhaT','rx',1.5,.05)): c.onda(o,x,s,f)
# ---- sol: encolhe fechando as pétalas, junta a luz e abre tudo em 0,6 s
c=A=Clip('Sol',1.4); t=[0,.2,.5,.6,.72,.92,1.15,1.4]
c.k('caule','rx',t,[0,5,8,-5,-6,-1,1,0]); c.k('caule2','rx',t,[0,6,9,-6,-7,-1,1,0]); c.k('cabeca','rx',t,[0,8,13,-9,-11,-2,1,0]); c.k('cabeca','s',t,[1,.98,.95,1.09,1.07,.99,1.01,1])
corpo(c,t,[1,.95,.9,1.07,1.05,.98,1.01,1]); petalas(c,t,[0,-14,-26,16,20,-5,2,0],.05); bracos(c,t,[0,-10,-18,30,26,-6,2,0]); chao(c,t,[0,-3,-5,9,7,-2,1,0])
# ---- feliz: dois pulinhos dançando
c=H=Clip('Feliz',1.6); t=[0,.14,.34,.54,.68,.88,1.08,1.22,1.6]
c.k('raiz','py',t,[0,0,.12,0,0,.1,0,0,0]); corpo(c,t,[1,.88,1.07,.93,.89,1.06,.95,1.02,1])
c.k('caule','rz',t,[0,0,-9,-4,0,9,4,0,0]); c.k('caule2','rz',t,[0,0,-9,-4,0,9,4,0,0]); c.k('cabeca','rz',t,[0,0,14,8,0,-14,-8,0,0]); c.k('cabeca','rx',t,[0,7,-9,0,7,-9,0,-2,0])
petalas(c,t,[0,-12,16,-4,-12,16,-4,2,0],.04); bracos(c,t,[0,-14,34,8,-14,34,8,-4,0]); chao(c,t,[0,-5,13,2,-5,12,2,0,0])
# ---- dano: tranco para trás, com as pétalas fechando
c=D=Clip('Dano',.7); t=[0,.08,.2,.36,.52,.7]
c.k('caule','rx',t,[0,-12,-6,4,-1,0]); c.k('caule2','rx',t,[0,-12,-6,4,-1,0]); c.k('cabeca','rx',t,[0,13,2,-5,2,0]); c.k('cabeca','rz',[0,.08,.17,.26,.36,.48,.7],[0,7,-8,6,-4,2,0])
corpo(c,t,[1,.91,1.04,.98,1.01,1]); petalas(c,t,[0,-22,10,-6,2,0],.02); bracos(c,t,[0,22,-10,5,-2,0]); chao(c,t,[0,8,-3,2,0,0])
# ---- plantar: brota fechado e desabrocha
c=Q=Clip('Plantar',1.2); t=[0,.34,.56,.74,.92,1.05,1.2]
c.k('raiz','sy',t,[.02,.02,1.14,.93,1.03,.99,1])
for a in('sx','sz'): c.k('raiz',a,t,[.02,.02,.92,1.05,.98,1,1])
c.k('caule','rx',t,[22,22,-8,5,-2,0,0]); c.k('caule2','rx',t,[28,28,-9,5,-2,0,0]); c.k('cabeca','rx',t,[24,24,-11,6,-3,1,0]); petalas(c,t,[-60,-60,-34,18,-6,2,0],.05); bracos(c,t,[-40,-40,28,-10,4,0,0]); chao(c,t,[60,60,-10,7,-3,1,0])
json.dump([c.out() for c in(P,A,H,D,Q)],open(X+'clips.json','w')); print('ok')
