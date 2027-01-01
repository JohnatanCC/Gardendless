"""Animações do Alfaceberg. Cada linha é: osso, eixo, tempos em segundos, valores."""
import os,sys,json; sys.dont_write_bytecode=True; X=sys.argv[-1]+'/'; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from clipes import Clip; Clip.ossos=json.load(open(X+'bones.json'))
def massa(c,t,v,osso='corpo',q=.5):
    c.k(osso,'sy',t,v)
    for a in('sx','sz'): c.k(osso,a,t,[1+(1-k)*q for k in v])
def abre(c,t,g):
    """As folhas de fora abrem `g` graus, cada uma para o seu lado."""
    c.k('folhaE','rz',t,g); c.k('folhaD','rz',t,[-k for k in g])
# ---- parada: respira encolhido de frio, com um arrepio curto no fim
c=P=Clip('Parada',3)
c.onda('corpo','sy',.022,0,1,1); c.onda('corpo','sx',-.011,0,1,1); c.onda('corpo','sz',-.011,0,1,1); c.onda('corpo','rz',1.5,.1); c.onda('coroa','rz',2.6,.2); c.onda('coroa','rx',1.6,.1,2); c.onda('folhaE','rz',1.8,.15); c.onda('folhaD','rz',-1.8,.2)
c.k('corpo','rz',[0,2.3,2.36,2.42,2.48,2.54,2.6,2.66,2.72,3],[0,0,1.3,-1.3,1.3,-1.3,1.1,-.8,0,0])
# ---- congelar: encolhe, treme fechando as folhas e, em 0,35 s, estoura para fora
c=E=Clip('Congelar',.5); t=[0,.09,.20,.28,.35,.5]
massa(c,t,[1,.84,.86,.95,1.20,1.24]); c.k('raiz','s',t,[1,1,1,1.03,1.14,1.18]); abre(c,t,[0,-7,-8,2,24,28]); c.k('coroa','s',t,[1,.94,.94,1.05,1.25,1.3]); c.k('corpo','rz',[0,.09,.12,.15,.18,.21,.24,.28,.5],[0,0,3,-3,3,-3,2,0,0])
# ---- feliz: três quiques, com as folhas batendo palma
c=H=Clip('Feliz',1.5); t=[0,.12,.30,.48,.62,.80,.98,1.14,1.5]
massa(c,t,[1,.88,1.10,.92,.88,1.10,.92,1.03,1]); c.k('corpo','py',t,[0,0,.05,0,0,.05,0,0,0]); c.k('corpo','rz',t,[0,0,-7,-2,0,7,2,0,0]); abre(c,t,[0,-6,13,-5,-6,13,-5,2,0]); c.k('coroa','rz',t,[0,4,-11,6,4,11,-6,2,0])
# ---- dano
c=D=Clip('Dano',.7); t=[0,.07,.2,.36,.52,.7]
massa(c,t,[1,.88,1.05,.97,1.02,1]); c.k('corpo','rx',t,[0,-9,4,-2,1,0]); c.k('coroa','rx',t,[0,-13,9,-5,2,0]); abre(c,t,[0,9,-5,3,-1,0])
# ---- plantar: a neve se espalha, a bola sobe fechada e as folhas abrem por último
c=Q=Clip('Plantar',1.2); t=[0,.3,.5,.68,.86,1.02,1.2]
for a,v in(('sy',[.02,.02,1.15,.94,1.03,1,1]),('sx',[.02,.02,.95,1.04,.99,1,1]),('sz',[.02,.02,.95,1.04,.99,1,1])): c.k('raiz',a,t,v)
c.k('corpo','py',t,[-.25,-.25,-.14,.03,-.01,0,0]); massa(c,t,[.8,.8,.9,1.10,.96,1.02,1]); abre(c,t,[-12,-12,-13,10,-4,2,0]); c.k('coroa','rz',t,[12,12,14,-12,6,-2,0])
json.dump([c.out() for c in(P,E,H,D,Q)],open(X+'clips.json','w')); print('ok')
