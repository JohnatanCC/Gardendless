"""Animações do Cacto. Cada linha é: osso, eixo, tempos em segundos, valores."""
import os,sys,json; sys.dont_write_bytecode=True; X=sys.argv[-1]+'/'; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from clipes import Clip; Clip.ossos=json.load(open(X+'bones.json'))
# rx positivo inclina para a frente. Braços: v positivo levanta as mãos.
def bracos(c,t,v,mao=.6):
    for o,s in(('E',-1),('D',1)): c.k('braco'+o,'rz',t,[s*k for k in v]); c.k('mao'+o,'rz',t,[s*mao*k for k in v])
def corpo(c,t,v):
    c.k('base','sy',t,v)
    for a in('sx','sz'): c.k('base',a,t,[1+(1-k)*.5 for k in v])
# ---- parada: pesado, de poucos amigos, com os braços marcando o balanço
c=P=Clip('Parada',2.4)
c.onda('base','rz',1.6); c.onda('base','sy',.012,.1,2,1); c.onda('cabeca','rz',2.2,.12); c.onda('cabeca','rx',1.6,.2,2); c.onda('flor','rx',4,.3,2); c.onda('flor','rz',4,.25); c.onda('boca','s',.014,.2,2,1)
for o,s,f in(('E',-1,.1),('D',1,.22)): c.onda('braco'+o,'rz',s*4,f,2); c.onda('mao'+o,'rz',s*4,f+.12,2)
# ---- atirar: enche a bochecha, segura e cospe o espinho em 0,46 s, jogado para a frente
c=A=Clip('Atirar',1.15); t=[0,.16,.38,.46,.54,.72,.92,1.15]
c.k('base','rx',t,[0,-4,-8,7,9,2,-1,0]); c.k('cabeca','rx',t,[0,-3,-6,5,7,1,-1,0]); c.k('cabeca','sx',t,[1,1.05,1.12,.96,.96,1.02,1,1]); c.k('cabeca','sz',t,[1,1.03,1.07,.99,.99,1.01,1,1])
c.k('boca','e',t,[1,.92,.80,1.14,1.10,.96,1.01,1]); c.k('boca','sz',t,[1,.85,.62,1.34,1.24,.94,1.02,1]); c.k('boca','sx',t,[1,1.05,1.10,.96,.98,1.02,1,1]); c.k('boca','sy',t,[1,1.05,1.10,.96,.98,1.02,1,1])
corpo(c,t,[1,.97,.93,1.05,1.03,.98,1.01,1]); bracos(c,t,[0,5,11,-16,-14,4,-2,0]); c.k('flor','rx',t,[0,4,10,-22,-16,8,-4,0])
# ---- feliz: dois pulinhos de braços para cima
c=H=Clip('Feliz',1.6); t=[0,.14,.34,.54,.68,.88,1.08,1.22,1.6]
c.k('base','py',t,[0,0,.05,0,0,.045,0,0,0]); corpo(c,t,[1,.9,1.08,.95,.91,1.07,.96,1.01,1]); c.k('base','rz',t,[0,0,-5,-2,0,5,2,0,0]); c.k('cabeca','rz',t,[0,0,-5,-2,0,5,2,0,0])
bracos(c,t,[0,-8,20,4,-8,20,4,-2,0]); c.k('flor','rx',t,[0,8,-18,8,8,-18,6,-3,0])
# ---- dano: tranco para trás
c=D=Clip('Dano',.7); t=[0,.08,.2,.36,.52,.7]
c.k('base','rx',t,[0,-8,-4,3,-1,0]); c.k('cabeca','rx',t,[0,-6,3,-3,1,0]); c.k('cabeca','rz',[0,.08,.17,.26,.36,.48,.7],[0,6,-6,5,-3,1,0]); corpo(c,t,[1,.92,1.04,.98,1.01,1]); bracos(c,t,[0,16,-8,5,-2,0]); c.k('flor','rx',t,[0,16,-12,7,-3,0]); c.k('boca','sz',t,[1,.8,1.08,.97,1.01,1])
# ---- plantar: brota apertado e estica, abrindo os braços por último
c=Q=Clip('Plantar',1.2); t=[0,.34,.56,.74,.92,1.05,1.2]
c.k('raiz','sy',t,[.02,.02,1.14,.93,1.03,.99,1])
for a in('sx','sz'): c.k('raiz',a,t,[.02,.02,.92,1.05,.99,1,1])
for o in 'ED': c.k('braco'+o,'s',t,[.3,.3,.55,1.12,.95,1.02,1])
bracos(c,t,[-30,-30,-24,14,-5,2,0]); c.k('flor','rx',t,[26,26,-18,9,-4,1,0]); c.k('boca','sz',t,[.6,.6,1.14,.92,1.03,1,1])
json.dump([c.out() for c in(P,A,H,D,Q)],open(X+'clips.json','w')); print('ok')
