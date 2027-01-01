"""Animações da Pimenta-fantasma. Cada linha é: osso, eixo, tempos em segundos, valores."""
import os,sys,json; sys.dont_write_bytecode=True; X=sys.argv[-1]+'/'; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from clipes import Clip; Clip.ossos=json.load(open(X+'bones.json'))
def massa(c,t,v,osso='corpo',q=.5):
    c.k(osso,'sy',t,v)
    for a in('sx','sz'): c.k(osso,a,t,[1+(1-k)*q for k in v])
def babado(c,t,g):
    """As duas metades do babado abrem `g` graus."""
    c.k('babadoE','rz',t,[-k for k in g]); c.k('babadoD','rz',t,g)
# ---- parada: flutua, e tudo que é solto vem atrasado
c=P=Clip('Parada',3.2)
c.onda('corpo','py',.035,0); c.onda('corpo','rz',2.2,.25); c.onda('corpo','rx',1.5,.1); c.onda('cabo','rz',3,.12); c.onda('cabo','rx',2,.2); c.onda('babadoE','rz',-5,.3,2); c.onda('babadoD','rz',5,.42,2); c.onda('babadoE','rx',4,.1); c.onda('babadoD','rx',-4,.1); c.onda('cauda','rz',8,.15); c.onda('cauda','ry',10,.3); c.onda('ponta','rz',10,.0)
# ---- explodir: encolhe tremendo e incha de uma vez
c=E=Clip('Explodir',.5); t=[0,.10,.20,.30,.36,.5]
massa(c,t,[1,.86,.90,1.12,1.30,1.36],q=-.9); babado(c,t,[0,-10,-8,14,26,30]); c.k('cabo','s',t,[1,.92,.95,1.1,1.25,1.3]); c.k('corpo','rz',[0,.10,.14,.18,.22,.26,.30,.5],[0,0,5,-5,5,-4,0,0]); c.k('cauda','s',t,[1,.9,.9,1.1,1.2,1.2])
# ---- feliz: uma pirueta no ar
c=H=Clip('Feliz',1.5); t=[0,.16,.42,.72,.98,1.2,1.5]
massa(c,t,[1,.88,1.12,1.04,.92,1.03,1]); c.k('corpo','py',t,[0,-.05,.13,.12,-.03,.01,0]); c.k('corpo','ry',[0,.16,.42,.72,.98,1.5],[0,-14,150,330,360,360]); babado(c,t,[0,-5,18,16,-6,3,0]); c.k('cabo','rz',t,[0,4,-12,8,10,-4,0]); c.k('cauda','rz',t,[0,-8,22,14,-10,5,0]); c.k('ponta','rz',t,[0,-8,24,10,-12,6,0])
# ---- dano: some um pouco para trás, como quem levou um sopro
c=D=Clip('Dano',.7); t=[0,.07,.2,.36,.52,.7]
massa(c,t,[1,.88,1.06,.97,1.02,1]); c.k('corpo','rx',t,[0,-13,6,-3,1,0]); c.k('corpo','pz',t,[0,-.05,.02,-.01,0,0]); c.k('cabo','rx',t,[0,-16,10,-6,3,0]); babado(c,t,[0,13,-6,4,-2,0]); c.k('cauda','rx',t,[0,18,-10,6,-3,0])
# ---- plantar: sobe da terra girando, comprida e fina, e se ajeita no ar
c=Q=Clip('Plantar',1.25); t=[0,.26,.52,.72,.90,1.08,1.25]
for a,v in(('sy',[.02,.02,1.25,.93,1.04,1,1]),('sx',[.02,.02,.72,1.05,.98,1,1]),('sz',[.02,.02,.72,1.05,.98,1,1])): c.k('raiz',a,t,v)
c.k('corpo','py',t,[-.3,-.3,.12,.03,-.02,.01,0]); c.k('corpo','ry',[0,.26,.72,1.25],[-300,-300,0,0]); babado(c,t,[-14,-14,-16,16,-6,3,0]); c.k('cabo','rz',t,[10,10,14,-13,6,-2,0]); c.k('cauda','rz',t,[-10,-10,-16,18,-8,3,0])
json.dump([c.out() for c in(P,E,H,D,Q)],open(X+'clips.json','w')); print('ok')
