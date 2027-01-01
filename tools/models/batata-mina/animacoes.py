"""Animações da Batata-mina. Cada linha é: osso, eixo, tempos em segundos, valores."""
import os,sys,json; sys.dont_write_bytecode=True; X=sys.argv[-1]+'/'; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from clipes import Clip; Clip.ossos=json.load(open(X+'bones.json'))
def corpo(c,t,v,osso='corpo'):
    c.k(osso,'sy',t,v)
    for a in('sx','sz'): c.k(osso,a,t,[1+(1-k)*.5 for k in v])
def bola(c,t,v,q,tam=None):
    """Desfaz no botão o amassado do corpo (`v`) e da haste (`q`), para ele continuar redondo."""
    tam=tam or [1]*len(t); c.k('botao','sy',t,[m/(a*b) for m,a,b in zip(tam,v,q)])
    for a in('sx','sz'): c.k('botao',a,t,[m/(1+(1-k)*.5) for m,k in zip(tam,v)])
# ---- parada: respira, e o botão balança como uma antena
c=P=Clip('Parada',2.2)
c.onda('corpo','sy',.028,0,1,1); c.onda('corpo','sx',-.014,0,1,1); c.onda('corpo','sz',-.014,0,1,1); c.onda('topo','rz',1.6,.1); c.onda('haste','rz',5,.2); c.onda('haste','rx',3,.1,2); c.onda('botao','rz',4,.3); c.onda('botao','s',.018,.1,2,1)
# ---- explodir: afunda o botão, incha e, em 0,3 s, estoura
c=E=Clip('Explodir',.5); t=[0,.10,.20,.30,.5]
v,q=[1,.88,.92,1.12,1.16],[1,.35,.45,.95,1]; corpo(c,t,v); c.k('raiz','s',t,[1,1,1.03,1.14,1.18]); c.k('haste','sy',t,q); bola(c,t,v,q,[1,1.04,1.12,1.3,1.35])
# ---- feliz: três quiques, com o botão rodando atrás
c=H=Clip('Feliz',1.5); t=[0,.12,.30,.48,.62,.80,.98,1.14,1.5]
v=[1,.89,1.14,.92,.89,1.14,.92,1.03,1]; c.k('corpo','py',t,[0,0,.03,0,0,.03,0,0,0]); corpo(c,t,v); bola(c,t,v,[1]*9); c.k('topo','rz',t,[0,0,-7,-2,0,7,2,0,0]); c.k('haste','rz',t,[0,8,-24,10,6,24,-10,4,0]); c.k('botao','rz',t,[0,8,-18,12,6,18,-12,4,0])
# ---- dano
c=D=Clip('Dano',.7); t=[0,.07,.2,.36,.52,.7]
v,q=[1,.88,1.06,.97,1.02,1],[1,.7,1.1,.95,1,1]; corpo(c,t,v); c.k('haste','sy',t,q); bola(c,t,v,q); c.k('topo','rx',t,[0,-9,4,-2,1,0]); c.k('haste','rx',t,[0,-26,18,-10,4,0]); c.k('botao','rx',t,[0,-18,14,-8,3,0])
# ---- plantar: as pedras se ajeitam, o corpo sai do chão e o botão chicoteia por último
c=Q=Clip('Plantar',1.2); t=[0,.3,.5,.68,.86,1.02,1.2]
for a,v in(('sy',[.02,.02,1.15,.94,1.03,1,1]),('sx',[.02,.02,.95,1.04,.99,1,1]),('sz',[.02,.02,.95,1.04,.99,1,1])): c.k('raiz',a,t,v)
c.k('corpo','py',t,[-.3,-.3,-.18,.02,-.01,0,0]); corpo(c,t,[.8,.8,.9,1.12,.96,1.02,1]); c.k('haste','rz',t,[30,30,34,-26,14,-5,0]); c.k('botao','rz',t,[20,20,24,-22,14,-5,0])
json.dump([c.out() for c in(P,E,H,D,Q)],open(X+'clips.json','w')); print('ok')
