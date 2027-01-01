"""Curvas de animação feitas em código. Cada canal é um osso e um eixo: rx, ry e rz em graus; px, py e pz
em unidades do jogo; sx, sy, sz e s como escala; e 'e' como quanto o osso se afasta do pai (1 = normal)."""
import numpy as np
FPS=30
def pchip(t,v,x):
    t,v=np.array(t,float),np.array(v,float); h=np.diff(t); d=np.diff(v)/h; m=np.zeros(len(t))
    for i in range(1,len(t)-1):
        if d[i-1]*d[i]>0: a,b=2*h[i]+h[i-1],h[i]+2*h[i-1]; m[i]=(a+b)/(a/d[i-1]+b/d[i])
    i=np.clip(np.searchsorted(t,x,'right')-1,0,len(h)-1); s=np.clip((x-t[i])/h[i],0,1); return (2*s**3-3*s**2+1)*v[i]+(s**3-2*s**2+s)*h[i]*m[i]+(-2*s**3+3*s**2)*v[i+1]+(s**3-s**2)*h[i]*m[i+1]
class Clip:
    ossos={}
    def __init__(s,nome,dur): s.nome,s.dur=nome,dur; s.t=np.linspace(0,dur,round(dur*FPS)+1); s.c={}
    def add(s,osso,canal,v): k=(osso,canal); s.c[k]=s.c.get(k,(1. if canal[0]=='s' else 0.))+(np.asarray(v)-(1. if canal[0]=='s' else 0.)) if k in s.c else np.asarray(v)*np.ones_like(s.t)
    def k(s,osso,canal,t,v): s.add(osso,canal,pchip(t,v,s.t))
    def onda(s,osso,canal,amp,fase=0,n=1,base=0): s.add(osso,canal,base+amp*np.sin(2*np.pi*(n*s.t/s.dur-fase)))
    def out(s):
        g=lambda o,c,d: s.c.get((o,c),np.full_like(s.t,d)); r=[]
        for o in s.ossos:
            if any((o,c) in s.c for c in('rx','ry','rz')):
                x,y,z=[np.radians(g(o,c,0.))/2 for c in('rx','ry','rz')]; q=lambda a,i:np.stack([np.sin(a) if j==i else np.zeros_like(a) for j in range(3)]+[np.cos(a)],1)
                def mul(a,b): ax,ay,az,aw=a.T; bx,by,bz,bw=b.T; return np.stack([aw*bx+ax*bw+ay*bz-az*by,aw*by-ax*bz+ay*bw+az*bx,aw*bz+ax*by-ay*bx+az*bw,aw*bw-ax*bx-ay*by-az*bz],1)
                r.append([o,'rotation',mul(mul(q(y,1),q(x,0)),q(z,2))])
            if any((o,c) in s.c for c in('px','py','pz','e')): p=np.array(s.ossos[o]['pos']); r.append([o,'translation',p*g(o,'e',1.)[:,None]+np.stack([g(o,c,0.) for c in('px','py','pz')],1)])
            if any((o,c) in s.c for c in('sx','sy','sz','s')): r.append([o,'scale',g(o,'s',1.)[:,None]*np.stack([g(o,c,1.) for c in('sx','sy','sz')],1)])
        return dict(nome=s.nome,t=s.t.tolist(),canais=[[a,b,c.ravel().round(6).tolist()] for a,b,c in r])
_add=Clip.add
def add(s,osso,canal,v):
    if canal=='e' and (osso,canal) not in s.c: s.c[(osso,canal)]=np.asarray(v)*np.ones_like(s.t)
    else: _add(s,osso,canal,v)
Clip.add=add
