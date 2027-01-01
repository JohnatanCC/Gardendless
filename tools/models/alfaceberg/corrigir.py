"""Prepara o modelo do Meshy do Alfaceberg sem mudar o jeito dele: forma, folhas, neve e cores são as do original.

O modelo veio sem olhos e de costas. Aqui ele vira para a frente, a bola perde as ondulações só onde ficam os
olhos, e eles entram na pintura no lugar, no tamanho e na inclinação do desenho de referência. O brilho branco
não é pintado, porque o jogo desenha um que acompanha o olhar. As dobras ganham uma sombra leve de volume.

    blender -b -P corrigir.py -- <original.glb> <pasta de trabalho> [--foto]
"""
import os,sys,json; sys.dont_write_bytecode=True; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from pintura import *
ARG=[a for a in sys.argv[sys.argv.index('--')+1:] if a[:2]!='--']; ENTRADA,X=ARG[0],ARG[1]+'/'; M=Modelo(ENTRADA)
# ---- a frente: as duas folhas se encontram embaixo, entre os olhos, a 200 graus do lado de cá
g=math.radians(-200); M.W=M.W@np.array([[math.cos(g),math.sin(g),0],[-math.sin(g),math.cos(g),0],[0,0,1]]); W=M.W
# ---- a bola: a esfera que melhor acompanha o pedaço liso da frente
c,R=np.array([.024,-.030,-.2]),.669
for t in(.03,.015,.008): q=W[np.abs(np.linalg.norm(W-c,axis=1)-R)<t]; s=np.linalg.lstsq(np.c_[2*q,np.ones(len(q))],(q**2).sum(1),rcond=None)[0]; c=s[:3]; R=math.sqrt(s[3]+c@c)
print('bola',c.round(4),round(R,4))
# ---- os olhos, medidos no desenho: o lugar vale para ele visto a 20 graus, como no jogo. Tudo em raios da bola
def vista(az,el):
    a,e=math.radians(az),math.radians(el); d=np.array([math.sin(a)*math.cos(e),-math.cos(a)*math.cos(e),math.sin(e)]); r=np.array([math.cos(a),math.sin(a),0]); return r,np.cross(d,r),d
rx,uy,dz=vista(-20,15); olhos=[]
for (h,v),(alt,lar),inc,br,tb in(((.12,-.13),(.35,.225),-.14,(.05,.064),(.039,.047)),((.61,.13),(.415,.28),-.02,(-.04,.012),(.046,.057))):
    n=rx*h+uy*v+dz*math.sqrt(1-h*h-v*v); dr=np.cross([0,0,1],n); dr/=np.linalg.norm(dr); up=np.cross(n,dr)
    olhos.append(dict(c=(c+n*R).tolist(),n=n.tolist(),dir=dr.tolist(),up=up.tolist(),r=(alt*R,lar*R),t=inc,brilho=[b*R for b in br],tam=[b*R for b in tb]))
def local(o,p):
    """O ponto no olho: U e V vão de -1 a 1 dentro dele, e `borda` é 1 no contorno."""
    d=p-np.array(o['c']); x,y=d@np.array(o['dir']),d@np.array(o['up']); k,s=math.cos(o['t']),math.sin(o['t']); U,V=(x*k-y*s)/o['r'][1],(x*s+y*k)/o['r'][0]; return U,V,np.where(d@np.array(o['n'])>-.3*R,np.hypot(U,V),9.)
alto=np.linalg.norm(W-c,axis=1)-R
for o in olhos:
    b=local(o,W)[2]; w=(1-ss(b,1.1,1.45))*(1-ss(np.abs(alto),.012,.03)); d=W-c; M.W=W=W-d/np.linalg.norm(d,axis=1)[:,None]*(alto*w)[:,None]; alto=alto*(1-w)
M.normais()
# ---- pintura
oc=M.sombra(amostras=5000,raios=28); tem,a=M.pixels(oc[:,None],alto[:,None]); p,oc,al=a[:,:3],a[:,3],a[:,4]; novo=M.P[tem].astype(float)
s_=.55*ss(oc,.22,.75); novo=novo*(1-s_[:,None]*(1-np.array([.42,.66,.74])))
for o in olhos:
    U,V,b=local(o,p); pele=(np.abs(al)<.02)*1.; aa=.012
    novo=mistura(novo,(.47,.925,.90),(1-ss(b,1.05,1.24))*pele*.75) # o halo claro em volta
    azul=np.array([.075,.175,.27])+np.array([.065,.16,.20])*ss(-V,.25,.85)[:,None]; escuro=np.array([.043,.075,.105])
    dentro=(1-ss(b,.84-aa,.84+aa))*ss(np.hypot(U/1.0,(V-.27)/.72),1-aa*1.5,1+aa*1.5); tinta=escuro*(1-dentro[:,None])+azul*dentro[:,None]
    w=((1-ss(b,1-aa,1+aa))*pele)[:,None]; novo=novo*(1-w)+tinta*w
M.salvar(X,tem,np.clip(novo,0,1),sobra=20); json.dump(olhos,open(X+'olhos.json','w')); np.savez(X+'bola.npz',c=c,R=R,alto=alto[M.inv])
if '--foto' in sys.argv:
    M.objeto.data.vertices.foreach_set('co',M.W[M.inv].astype(np.float32).ravel()); M.objeto.data.update(); M.fotografar(X,[('a',-20,15),('b',0,10),('c',-50,15),('d',30,15),('e',-20,45),('f',160,15)],2.1)
