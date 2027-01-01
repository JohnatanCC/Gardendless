"""Animações da Folha Infernal. Cada linha é: osso, eixo, tempos em segundos, valores."""
import os,sys,json; sys.dont_write_bytecode=True; X=sys.argv[-1]+'/'; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from clipes import Clip; Clip.ossos=json.load(open(X+'bones.json'))
def massa(c,t,v,q=.5):
    c.k('corpo','sy',t,v)
    for a in('sx','sz'): c.k('corpo',a,t,[1+(1-k)*q for k in v])
def caracois(c,t,g):
    """Os três balançam juntos, cada um para o seu lado."""
    c.k('caracolF','rz',t,g); c.k('caracolE','rz',t,[k*.9 for k in g]); c.k('caracolD','rz',t,[-k*.8 for k in g])
def abre(c,t,k):
    """As folhas abertas: 0 é fechada e 1, a tigela inteira."""
    for osso,eixo,g in(('frente','rx',12),('pontaF','rx',82),('esquerda','rz',24),('pontaE','rz',50),('direita','rz',-24),('pontaD','rz',-50),('tras','rx',-14),('pontaT','rx',-16)): c.k(osso,eixo,t,[g*v for v in k])
    for osso,q in(('pontaF',.55),('pontaE',.26),('pontaD',.26)): c.k(osso,'sy',t,[1-q*max(v,0) for v in k])
# ---- parada: respira como brasa, e os caracóis tremulam como chama
c=P=Clip('Parada',2.8)
c.onda('corpo','rz',1.1,.2); c.onda('pontaF','rx',1.2,.0); c.onda('pontaE','rz',1.6,.1); c.onda('pontaD','rz',-1.6,.1); c.onda('caracolF','rz',5,.15); c.onda('caracolF','rx',3,.3,2); c.onda('caracolE','rz',6,.3); c.onda('caracolD','rz',-6,.4); c.onda('caracolE','rx',3,.0,2); c.onda('caracolD','rx',3,.2,2); massa(c,[0,.7,1.4,2.1,2.8],[1,1.022,1,.985,1])
# ---- atacar: estica, abre de uma vez, ferve, solta em 1 s e se fecha
c=A=Clip('Atacar',2.1); t=[0,.16,.38,.52,.64,.86,.98,1.08,1.24,1.50,1.66,1.84,2.1]
massa(c,t,[1,.90,1.17,.80,.90,.87,.78,1.00,.90,.90,1.13,.96,1],.55); abre(c,t,[0,.02,-.07,1.12,.96,1.0,1.08,1.14,.98,.95,-.05,.03,0]); c.k('corpo','rx',t,[0,-3,-5,17,15,16,14,24,18,16,-4,1,0]); c.k('miolo','s',t,[1,.9,.9,1.05,1,1.1,1.2,.86,.95,1,.95,1,1])
c.k('corpo','rz',[0,.55,.62,.69,.76,.83,.90,.97,1.05,2.1],[0,0,1.8,-1.8,2.2,-2.2,2.6,-2.6,0,0]); caracois(c,t,[0,8,-14,24,-10,6,-4,18,-8,3,-16,7,0])
# ---- feliz: pula e abana as folhas
c=H=Clip('Feliz',1.5); t=[0,.16,.40,.62,.80,1.02,1.24,1.5]
massa(c,t,[1,.84,1.14,.88,1.10,.92,1.03,1]); c.k('corpo','py',t,[0,0,.13,0,.07,0,0,0]); c.k('corpo','ry',t,[0,-8,10,-10,8,-4,0,0]); abre(c,t,[0,-.03,.16,-.02,.13,-.02,.03,0]); caracois(c,t,[0,-10,20,-18,16,-10,5,0])
# ---- dano: se fecha e balança para trás
c=D=Clip('Dano',.7); t=[0,.07,.2,.36,.52,.7]
massa(c,t,[1,.86,1.06,.97,1.02,1]); c.k('corpo','rx',t,[0,-11,5,-3,1,0]); caracois(c,t,[0,-20,13,-8,4,0]); abre(c,t,[0,-.05,.05,-.02,.01,0])
# ---- plantar: sai da terra como uma labareda
c=Q=Clip('Plantar',1.3); t=[0,.26,.50,.68,.86,1.06,1.3]
for a,v in(('sy',[.02,.02,1.30,.84,1.08,.98,1]),('sx',[.02,.02,.78,1.12,.96,1.01,1]),('sz',[.02,.02,.78,1.12,.96,1.01,1])): c.k('raiz',a,t,v)
abre(c,t,[0,0,-.05,.22,.02,.03,0]); caracois(c,t,[-20,-20,-24,24,-12,6,0])
json.dump([c.out() for c in(P,A,H,D,Q)],open(X+'clips.json','w')); print('ok')
