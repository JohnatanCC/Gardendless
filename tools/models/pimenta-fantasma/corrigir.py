"""Corrige o modelo do Meshy da Pimenta-fantasma sem mudar o jeito dela: forma, cabo, folhas, babado, cauda e cores
são os do original.

Olhos e boca vieram cavados no corpo. O rosto vira uma superfície lisa, com o sorriso na pintura. Os olhos não são
pintados: o jogo os desenha com as cores do original, no lugar medido aqui, porque eles mudam quando ela ataca.

    blender -b -P corrigir.py -- <original.glb> <pasta de trabalho> [--foto]
"""
import os,sys,json; sys.dont_write_bytecode=True; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from pintura import *
ARG=[a for a in sys.argv[sys.argv.index('--')+1:] if a[:2]!='--']; ENTRADA,X=ARG[0],ARG[1]+'/'; M=Modelo(ENTRADA); W,cor,k,e=M.W,M.cor,M.k,M.e; W0=W.copy(); r,g,b=cor.T
def cresce(m,n):
    m=m.copy()
    for _ in range(n): a=m[e]; m[e[a.any(1)].ravel()]=True
    return m
def distancia(m,q,ate):
    kd=KDTree(int(m.sum())); [kd.insert(a,i) for i,a in enumerate(W0[m].tolist())]; kd.balance(); lo,hi=W0[m].min(0)-ate,W0[m].max(0)+ate; d=np.full(len(q),9.); i=np.where(((q>lo)&(q<hi)).all(1))[0]; d[i]=[kd.find(a)[2] for a in q[i].tolist()]; return d
def perto(m,c): i=np.where(m)[0]; return i[np.argmin(((W0[i]-c)**2).sum(1))]
# ---- olhos e boca, achados pela cor
frente=W0[:,1]<-.1; tinta=frente&(r<.5)&(b>g)&(b-r>.14)&(W0[:,2]>-.42)&(W0[:,2]<.25)
olho=[M.ligado(perto(tinta,np.array(c)),tinta) for c in((-.08,-.35,-.06),(.19,-.33,-.02))]; boca=M.ligado(perto(tinta,np.array((-.12,-.33,-.31))),tinta)
for n,m in(('olho E',olho[0]),('olho D',olho[1]),('boca',boca)): q=W0[m]; print(n,m.sum(),q.min(0).round(3),q.max(0).round(3),'cor',np.median(cor[m],0).round(2))
cara=olho[0]|olho[1]|boca
# ---- rosto liso: a profundidade do corpo ali, sem os buracos
verde=(g>b+.05); d=distancia(cara,W0,.2); x,z=W0[:,0],W0[:,2]; zona=frente&(M.vn[:,1]<-.25)&~cresce(verde,10)&(np.abs(x)<.42)&(z>-.45)&(z<.42); bom=np.where(zona&(d>.06))[0]; am=np.random.default_rng(1).choice(bom,min(len(bom),40000),replace=False)
termos=lambda i:np.stack([(W0[i,0]*2)**a*(W0[i,2]*2)**c for a in range(6) for c in range(6-a)],1); ok=np.ones(len(am),bool)
for _ in range(5): cf=np.linalg.lstsq(termos(am[ok]),W0[am[ok],1],rcond=1e-7)[0]; res=W0[am,1]-termos(am)@cf; ok=np.abs(res)<2.5*np.std(res[ok])+1e-4
print('erro da curva',np.std(res[ok]).round(4)); j=np.where(frente&(d<.14)&~cresce(verde,3))[0]; dif=W0[j,1]-termos(j)@cf; w=1-ss(d[j],.035,.13); print('relevo do rosto',np.percentile(dif[d[j]<.02],[1,50,99]).round(3)); W[j,1]-=w*dif; M.W=W
M.normais(); h=1e-3; lugar=lambda dx,dz:np.stack([(( W0[j,0]+dx)*2)**a*((W0[j,2]+dz)*2)**c for a in range(6) for c in range(6-a)],1)@cf; nl=np.stack([(lugar(h,0)-lugar(-h,0))/(2*h),-np.ones(len(j)),(lugar(0,h)-lugar(0,-h))/(2*h)],1); nl/=np.linalg.norm(nl,axis=1)[:,None]; w=w[:,None]; n_=M.vn[j]*(1-w)+nl*w; M.vn[j]=n_/np.linalg.norm(n_,axis=1)[:,None]
# ---- medidas: cada olho é uma oval
olhos=[]
for m in olho:
    n=M.vn[m].mean(0); n/=np.linalg.norm(n); dr=np.cross([0,0,1],n); dr/=np.linalg.norm(dr); up=np.cross(n,dr); q=W[m]; c=q.mean(0); s,t=(q-c)@dr,(q-c)@up; best=None
    for a in np.radians(np.arange(-30,31,1.)): # a inclinação em que a oval fica mais justa
        u_,v_=s*math.cos(a)-t*math.sin(a),s*math.sin(a)+t*math.cos(a); ar=np.ptp(u_)*np.ptp(v_)
        if best is None or ar<best[0]: best=(ar,a,u_,v_)
    _,a,u_,v_=best; cu,cv=(u_.max()+u_.min())/2,(v_.max()+v_.min())/2; c=c+dr*(cu*math.cos(a)+cv*math.sin(a))+up*(-cu*math.sin(a)+cv*math.cos(a)); olhos.append(dict(c=c.tolist(),n=n.tolist(),dir=dr.tolist(),up=up.tolist(),r=(float(np.ptp(v_)/2),float(np.ptp(u_)/2)),t=float(a))); print('olho',np.round(c,3),'raios',np.round(olhos[-1]['r'],3),'giro',round(math.degrees(a),1))
# ---- pintura
oc=M.sombra(amostras=5000,raios=28); tem,a=M.pixels(W0,oc[:,None]); p,oc=a[:,3:6],a[:,6]; novo=M.P[tem].astype(float); verde_=novo[:,1]>novo[:,2]+.05
s_=.42*ss(oc,.25,.8); novo=novo*(1-s_[:,None]*(1-np.where(verde_[:,None],[.5,.66,.52],[.62,.76,.9])))
pele=p[:,1]<-.1; dc=distancia(cara,p,.07); halo=np.where(pele&(dc<.06)&~verde_)[0]; am=np.random.default_rng(2).choice(np.where(zona&(d>.06)&(d<.13))[0],1500,replace=False) # as paredes do buraco eram cinza: levam o tom da pele em volta
for i in np.array_split(halo,max(1,len(halo)//4000)): w_=1/(((p[i,None,::2]-W0[am][None,:,::2])**2).sum(2)+4e-4)**2; t_=(w_@cor[am])/w_.sum(1)[:,None]; novo[i]=mistura(novo[i],t_,1-ss(dc[i],.045,.06))
# a boca: azul bem escuro em cima e à direita, e a língua clara embaixo
plano=W0[boca]*[1,0,1]; kd=KDTree(len(plano)); [kd.insert(q,i) for i,q in enumerate(plano.tolist())]; kd.balance(); longe=lambda q:np.array([kd.find((u,0,v))[2] for u,_,v in q.tolist()])
i=np.where(pele&(dc<.03))[0]; dentro=1-ss(longe(p[i]),.003,.006); lingua=(1-ss(longe(p[i]+[.014,0,.030]),.003,.008))*(1-ss(longe(p[i]+[-.008,0,-.008]),.003,.007)); novo[i]=mistura(novo[i],mistura(np.tile([.085,.20,.37],(len(i),1)),(.33,.80,.93),lingua),dentro)
M.salvar(X,tem,np.clip(novo,0,1),sobra=20); json.dump(olhos,open(X+'olhos.json','w'))
if '--foto' in sys.argv:
    M.objeto.data.vertices.foreach_set('co',M.W[M.inv].astype(np.float32).ravel()); M.objeto.data.update(); M.fotografar(X,[('a',0,8),('b',-20,15),('c',40,10)],2.1); M.fotografar(X,[('d',0,5)],.9,(.03,-.3,-.1))
    sc=bpy.context.scene; sc.display.shading.light='STUDIO'; sc.display.shading.color_type='SINGLE'
    for nome,az in(('e',0),('f',40)): M.fotografar(X,[],2); rr=math.radians(az); dd=Vector((math.sin(rr),-math.cos(rr),.1)); sc.display.shading.light='STUDIO'; sc.display.shading.color_type='SINGLE'; sc.camera.data.ortho_scale=.9; sc.camera.location=Vector((.03,-.3,-.1))+dd*5; sc.camera.rotation_euler=(-dd).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=X+nome+'.png'; bpy.ops.render.render(write_still=True)
