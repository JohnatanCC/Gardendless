"""Animações do Repolho-pulta. Cada linha é: osso, eixo, tempos em segundos, valores."""
import os,sys,json; X=sys.argv[-1]+'/'; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from clipes import Clip; Clip.ossos=json.load(open(X+'bones.json'))
# rx positivo inclina para a frente: é o sentido em que o cabo passa por cima da cabeça
VAZIA=-.55 # a bola virada para dentro forra a concha vazia
def corpo(c,t,v):
    c.k('corpo','sy',t,v)
    for a in('sx','sz'): c.k('corpo',a,t,[1+(1-k)*.5 for k in v])
def lados(c,t,v): c.k('folhaE','rz',t,[-k for k in v]); c.k('folhaD','rz',t,v)
def cabo(c,t,a,b,d,e):
    for o,v in(('cabo1',a),('cabo2',b),('cabo3',d),('concha',e)): c.k(o,'rx',t,v)
# ---- parada: respira, e o peso da concha balança o cabo
c=P=Clip('Parada',2.4)
c.onda('corpo','sy',.022,0,1,1); c.onda('corpo','sx',-.012,0,1,1); c.onda('corpo','sz',-.012,0,1,1); c.onda('corpo','rz',1.3,.1); c.onda('folhas','rx',2.4,.15); c.onda('folhaE','rz',-3.5,.1); c.onda('folhaD','rz',3.5,.16)
c.onda('cabo1','rx',2.2,.12); c.onda('cabo2','rx',3.2,.2); c.onda('cabo3','rx',3.6,.28); c.onda('concha','rx',3,.36); c.onda('cabo1','rz',1.6,.2); c.onda('concha','rz',2,.35)
# ---- arremesso: arma, solta em 0,62 s e o repolho brota de novo em 1,33 s
c=A=Clip('Arremesso',1.9); t=[0,.42,.52,.62,.70,.86,1.1,1.5,1.9]
c.k('corpo','rx',t,[0,-8,-9,6,13,10,-3,1,0]); corpo(c,t,[1,.89,.88,1.05,1.09,1.03,.97,1.01,1]); c.k('folhas','rx',t,[0,-6,-7,10,14,5,-5,1,0]); lados(c,t,[0,-6,-8,14,18,5,-4,1,0])
cabo(c,t,[0,-5,-6,25,36,30,6,-2,0],[0,-7,-9,55,78,62,12,-5,0],[0,-7,-10,-8,-14,-4,6,-5,0],[0,-9,-12,2,14,10,-6,4,0])
c.k('repolho','sy',[0,.6,.6334,1.33,1.52,1.64,1.9],[1,1,VAZIA,VAZIA,1.12,.96,1])
# ---- dano
c=D=Clip('Dano',.7); t=[0,.07,.2,.36,.52,.7]
c.k('corpo','rx',t,[0,-11,5,-3,1,0]); corpo(c,t,[1,.86,1.08,.96,1.01,1]); c.k('folhas','rx',t,[0,-12,9,-4,2,0]); lados(c,t,[0,14,-8,5,-2,0]); cabo(c,t,[0,6,-4,2,-1,0],[0,10,-7,4,-2,0],[0,10,-8,5,-2,0],[0,12,-10,5,-2,0])
# ---- plantar: brota de baixo e a concha chega por último
c=Q=Clip('Plantar',1.2); t=[0,.3,.5,.68,.86,1.02,1.2]
for a,v in(('sy',[.02,.02,1.16,.92,1.04,.99,1]),('sx',[.02,.02,.92,1.05,.98,1,1]),('sz',[.02,.02,.92,1.05,.98,1,1])): c.k('raiz',a,t,v)
cabo(c,t,[26,26,-5,8,-3,1,0],[40,40,-6,12,-5,1,0],[30,30,-6,12,-5,1,0],[26,26,-8,12,-5,1,0]); c.k('folhas','rx',t,[14,14,-10,5,-2,0,0]); lados(c,t,[34,34,-12,8,-3,1,0])
# ---- feliz: dois pulinhos com a concha atrás do ritmo
c=H=Clip('Feliz',1.6); t=[0,.14,.34,.54,.68,.88,1.08,1.22,1.6]
c.k('raiz','py',t,[0,0,.12,0,0,.10,0,0,0]); corpo(c,t,[1,.87,1.08,.92,.88,1.07,.94,1.02,1]); c.k('corpo','rz',t,[0,0,-7,-3,0,7,3,0,0]); c.k('folhas','rx',t,[0,6,-12,6,6,-12,6,-3,0]); lados(c,t,[0,-8,20,-4,-8,18,-4,2,0])
cabo(c,t,[0,-4,8,-3,-4,8,-3,2,0],[0,-5,14,-6,-5,13,-6,3,0],[0,-5,12,-8,-6,12,-8,3,0],[0,-6,10,-8,-6,10,-8,3,0])
json.dump([c.out() for c in(P,A,H,D,Q)],open(X+'clips.json','w')); print('ok')
