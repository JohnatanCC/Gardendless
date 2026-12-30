"""Animações da Carnívora. Cada linha é: osso, eixo, tempos em segundos, valores em graus (ou escala)."""
import sys,json,numpy as np; X=sys.argv[-1]+'/'; bones=json.load(open(X+'bones.json')); FPS=30
def pchip(t,v,x):
    t,v=np.array(t,float),np.array(v,float); h=np.diff(t); d=np.diff(v)/h; m=np.zeros(len(t))
    for i in range(1,len(t)-1):
        if d[i-1]*d[i]>0: a,b=2*h[i]+h[i-1],h[i]+2*h[i-1]; m[i]=(a+b)/(a/d[i-1]+b/d[i])
    i=np.clip(np.searchsorted(t,x,'right')-1,0,len(h)-1); s=np.clip((x-t[i])/h[i],0,1); return (2*s**3-3*s**2+1)*v[i]+(s**3-2*s**2+s)*h[i]*m[i]+(-2*s**3+3*s**2)*v[i+1]+(s**3-s**2)*h[i]*m[i+1]
class Clip:
    def __init__(s,nome,dur): s.nome,s.dur=nome,dur; s.t=np.linspace(0,dur,round(dur*FPS)+1); s.c={}
    def add(s,osso,canal,v): k=(osso,canal); s.c[k]=s.c.get(k,(1. if canal[0]=='s' else 0.))+(np.asarray(v)-(1. if canal[0]=='s' else 0.)) if k in s.c else np.asarray(v)*np.ones_like(s.t)
    def k(s,osso,canal,t,v): s.add(osso,canal,pchip(t,v,s.t))
    def onda(s,osso,canal,amp,fase=0,n=1,base=0): s.add(osso,canal,base+amp*np.sin(2*np.pi*(n*s.t/s.dur-fase)))
    def out(s):
        g=lambda o,c,d: s.c.get((o,c),np.full_like(s.t,d)); r=[]
        for o in bones:
            if any((o,c) in s.c for c in('rx','ry','rz')):
                x,y,z=[np.radians(g(o,c,0.))/2 for c in('rx','ry','rz')]; q=lambda a,i:np.stack([np.sin(a) if j==i else np.zeros_like(a) for j in range(3)]+[np.cos(a)],1)
                def mul(a,b): ax,ay,az,aw=a.T; bx,by,bz,bw=b.T; return np.stack([aw*bx+ax*bw+ay*bz-az*by,aw*by-ax*bz+ay*bw+az*bx,aw*bz+ax*by-ay*bx+az*bw,aw*bw-ax*bx-ay*by-az*bz],1)
                r.append([o,'rotation',mul(mul(q(y,1),q(x,0)),q(z,2))])
            if any((o,c) in s.c for c in('px','py','pz','e')): p=np.array(bones[o]['pos']); r.append([o,'translation',p*g(o,'e',1.)[:,None]+np.stack([g(o,c,0.) for c in('px','py','pz')],1)])
            if any((o,c) in s.c for c in('sx','sy','sz','s')): r.append([o,'scale',g(o,'s',1.)[:,None]*np.stack([g(o,c,1.) for c in('sx','sy','sz')],1)])
        return dict(nome=s.nome,t=s.t.tolist(),canais=[[a,b,c.ravel().round(6).tolist()] for a,b,c in r])
E_=('e',)
# 'e' = quanto o pescoco estica (1 = normal). rx positivo inclina para a frente; na testa, fecha a boca.
_add=Clip.add
def add(s,osso,canal,v):
    if canal=='e' and (osso,canal) not in s.c: s.c[(osso,canal)]=np.asarray(v)*np.ones_like(s.t)
    else: _add(s,osso,canal,v)
Clip.add=add
FECHADA,QUEIXO=11,-3
def folhinhas(c,t,v):
    for o,x,sg in(('golaE','rz',-1),('golaD','rz',1)): c.k(o,x,t,[sg*k for k in v])
def folhas(c,t,v):
    for o,x,sg in(('folhaE','rz',-1),('folhaD','rz',1),('folhaF','rx',-1),('folhaT','rx',1)): c.k(o,x,t,[sg*k for k in v])
# ---- parada: respira, balanca, lambe os beicos
c=P=Clip('Parada',3.2)
c.onda('caule1','rx',2.2); c.onda('caule1','rz',2.6,.12); c.onda('caule2','rx',2.6,.1); c.onda('caule2','rz',2.2,.24); c.onda('caule3','rx',2.4,.2); c.onda('cabeca','rx',-4.2,.18); c.onda('cabeca','rz',-3,.34); c.onda('cabeca','ry',3,.05)
c.k('testa','rx',[0,.8,1.6,2.05,2.25,2.6,3.2],[0,-4,1,5,-2,2,0]); c.k('mandibula','rx',[0,.8,1.6,2.05,2.25,2.6,3.2],[0,2,0,-2,2,0,0])
c.onda('lingua1','ry',7,.1,2); c.onda('lingua1','rx',4,.3,2); c.onda('lingua2','ry',12,.25,2); c.onda('lingua2','rx',8,.4,2)
c.onda('golaE','rz',-5,.3); c.onda('golaD','rz',5,.38); c.onda('folhaE','rz',-1.6,.1); c.onda('folhaD','rz',1.6,.2); c.onda('folhaF','rx',-1.4,.15); c.onda('folhaT','rx',1.4,.05)
# ---- bote: encolhe, abre a bocarra, dispara e fecha
c=B=Clip('Morder',1.2); t=[0,.16,.40,.52,.58,.74,1.2]
c.k('caule1','rx',t,[0,-8,-15,24,27,20,3]); c.k('caule2','rx',t,[0,-10,-20,24,28,18,3]); c.k('caule3','rx',t,[0,-6,-12,6,8,4,1]); c.k('cabeca','rx',t,[0,6,16,-42,-40,-26,-3])
for o in('caule2','caule3','cabeca'): c.k(o,'e',t,[1,.95,.86,1.36,1.38,1.2,1])
c.k('testa','rx',[0,.16,.40,.50,.56,.62,.74,.9,1.2],[0,-14,-34,-38,17,13,14,11,FECHADA]); c.k('mandibula','rx',[0,.16,.40,.50,.56,.62,1.2],[0,5,13,15,-7,-3,QUEIXO])
c.k('cabeca','rz',[0,.58,.66,.75,.84,.94,1.04,1.2],[0,0,9,-9,7,-5,2,0])
c.k('raiz','sy',t,[1,.97,.92,1.04,1.02,1,1]); c.k('raiz','sx',t,[1,1.015,1.04,.985,1,1,1]); c.k('raiz','sz',t,[1,1.015,1.04,.985,1,1,1])
folhinhas(c,t,[0,8,18,-26,-20,-6,0]); folhas(c,t,[0,-3,-6,9,6,2,0])
c.k('lingua1','rx',[0,.4,.5,.56,.9,1.2],[0,-18,-26,8,3,0]); c.k('lingua2','rx',[0,.4,.5,.56,.9,1.2],[0,-26,-34,20,6,0])
# ---- mastigar: duas mordidas por volta, bochecha cheia
c=M=Clip('Mastigar',1.0); q=[0,.13,.25,.38,.5,.63,.75,.88,1.]
c.k('testa','rx',q,[FECHADA,3,-2,8,FECHADA,3,-2,8,FECHADA]); c.k('mandibula','rx',q,[QUEIXO,1,3,-1,QUEIXO,1,3,-1,QUEIXO])
c.k('mandibula','ry',q,[0,5,7,4,0,-5,-7,-4,0]); c.k('mandibula','rz',q,[0,3,4,2,0,-3,-4,-2,0]); c.k('testa','rz',q,[0,-2,-3,-1,0,2,3,1,0])
c.k('mandibula','sx',[0,.25,.5,.75,1],[1,1.07,1,1.07,1]); c.k('cabeca','rx',q,[-3,-1,1,-2,-3,-1,1,-2,-3]); c.onda('cabeca','rz',3.5); c.k('caule1','rx',[0,.25,.5,.75,1],[3,4.5,3,4.5,3]); c.k('caule2','rx',[0,.25,.5,.75,1],[3,5,3,5,3]); c.k('caule3','rx',[0,1],[1,1])
c.k('raiz','sy',[0,.25,.5,.75,1],[1,.985,1,.985,1]); c.onda('golaE','rz',-4,.1,2); c.onda('golaD','rz',4,.1,2); c.onda('lingua2','ry',9,0,2); c.onda('lingua1','ry',5,.1,2)
# ---- engolir: joga a cabeca para tras e o bocado desce pelo cabo
c=G=Clip('Engolir',1.7); t=[0,.25,.45,.95,1.2,1.45,1.7]
c.k('cabeca','rx',t,[-3,-24,-30,-14,6,-2,0]); c.k('caule3','rx',t,[1,-8,-10,-4,3,0,0]); c.k('caule2','rx',t,[3,-7,-9,-3,2,0,0]); c.k('caule1','rx',t,[3,-4,-5,-1,3,-1,0])
c.k('testa','rx',[0,.25,.45,1.05,1.18,1.30,1.45,1.7],[FECHADA,13,12,FECHADA,-16,-12,3,0]); c.k('mandibula','rx',[0,.45,1.05,1.18,1.3,1.7],[QUEIXO,-4,-3,8,6,0])
for o,x in(('gomo3',.42),('gomo2',.62),('gomo1',.84)):
    for a in('sx','sy','sz'): c.k(o,a,[0,x-.16,x,x+.2,1.7],[1,1,1.05 if a=='sy' else 1.42,1,1])
c.k('raiz','sy',[0,.84,1.0,1.18,1.4,1.7],[1,1,.94,1.05,.99,1]); c.k('raiz','sx',[0,.84,1.0,1.18,1.7],[1,1,1.05,.98,1]); c.k('raiz','sz',[0,.84,1.0,1.18,1.7],[1,1,1.05,.98,1])
c.k('lingua1','rx',[0,1.05,1.2,1.45,1.7],[0,0,-14,-4,0]); c.k('lingua2','ry',[0,1.1,1.25,1.4,1.55,1.7],[0,0,26,-24,10,0]); folhinhas(c,[0,.45,1.0,1.2,1.7],[0,-8,0,14,0]); folhas(c,[0,.84,1.0,1.2,1.7],[0,0,-4,5,0])
# ---- feliz: dois pulinhos com a lingua de fora
c=H=Clip('Feliz',1.6); t=[0,.14,.34,.54,.68,.88,1.08,1.22,1.6]
c.k('raiz','py',t,[0,0,.12,0,0,.10,0,0,0]); c.k('raiz','sy',t,[1,.86,1.08,.92,.88,1.07,.94,1.02,1])
for a in('sx','sz'): c.k('raiz',a,t,[1,1.08,.95,1.04,1.07,.96,1.03,.99,1])
c.k('caule1','rz',t,[0,0,-9,-3,0,9,3,0,0]); c.k('caule2','rz',t,[0,0,-9,-5,0,9,5,0,0]); c.k('cabeca','rz',t,[0,0,12,9,0,-12,-9,0,0]); c.k('cabeca','rx',t,[0,8,-14,0,8,-14,0,-3,0])
c.k('testa','rx',t,[0,9,-20,-6,8,-20,-6,-3,0]); c.k('mandibula','rx',t,[0,-2,9,3,-2,9,3,1,0]); c.k('lingua1','ry',t,[0,0,18,-10,0,-18,10,0,0]); c.k('lingua2','ry',t,[0,0,30,-22,0,-30,20,-6,0]); folhinhas(c,t,[0,-14,24,4,-14,24,4,-4,0]); folhas(c,t,[0,-5,13,2,-5,12,2,0,0])
# ---- dano: tranco para tras, dentes cerrados
c=D=Clip('Dano',.7); t=[0,.08,.2,.36,.52,.7]
c.k('caule1','rx',t,[0,-17,-10,5,-2,0]); c.k('caule2','rx',t,[0,-15,-9,5,-2,0]); c.k('caule3','rx',t,[0,-8,-4,2,0,0]); c.k('cabeca','rx',t,[0,16,2,-6,2,0]); c.k('cabeca','rz',[0,.08,.17,.26,.36,.48,.7],[0,8,-9,7,-4,2,0]); c.k('testa','rx',t,[0,15,14,10,-3,0]); c.k('mandibula','rx',t,[0,-5,-4,-3,1,0]); c.k('raiz','sy',t,[1,.90,1.04,.98,1.01,1]); c.k('raiz','sx',t,[1,1.06,.98,1,1,1]); folhinhas(c,t,[0,26,-12,8,-3,0]); folhas(c,t,[0,8,-3,2,0,0]); c.k('lingua2','rx',t,[0,-30,14,-6,2,0])
# ---- plantar: brota enrolada, desenrola e estala a boca duas vezes
c=Q=Clip('Plantar',1.2); t=[0,.34,.56,.74,.92,1.05,1.2]
sy=[.02,.02,1.16,.92,1.04,.99,1]; c.k('raiz','sy',t,sy); 
for a in('sx','sz'): c.k('raiz',a,t,[.02,.02,.9,1.06,.98,1,1])
c.k('caule1','rx',t,[30,30,-10,5,-2,0,0]); c.k('caule2','rx',t,[40,40,-12,6,-2,0,0]); c.k('caule3','rx',t,[30,30,-6,3,-1,0,0]); c.k('cabeca','rx',t,[35,35,-16,8,-4,1,0]); c.k('testa','rx',[0,.34,.56,.70,.80,.90,1.02,1.2],[14,14,-26,13,-15,12,-3,0]); c.k('mandibula','rx',[0,.34,.56,.70,.80,.90,1.2],[-4,-4,11,-4,6,-3,0]); folhinhas(c,t,[-40,-40,26,-10,5,-2,0]); folhas(c,t,[70,70,-10,7,-3,1,0]); c.k('lingua2','rx',t,[30,30,-30,16,-6,2,0])
json.dump([c.out() for c in(P,B,M,G,H,D,Q)],open(X+'clips.json','w')); print('ok')
