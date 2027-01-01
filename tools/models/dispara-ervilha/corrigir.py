"""Corrige o modelo do Meshy da Dispara-ervilha sem mudar o jeito dele: a boca, as pintas, as folhas e
as proporções são as do original.

O modelo tem três olhos porque o do meio serve para os dois lados. O jogo olha sempre de meio lado, com
ela virada para a direita: aparecem o olho desse lado (x negativo) e o do meio. O terceiro, do outro
lado, escapava pela borda da cabeça; ele sai da malha e da pintura. Os outros dois perdem o sulco que os
cercava: ficam planos, só na pintura. O brilho dos olhos também sai da
pintura, porque o jogo desenha um que acompanha o olhar. Por cima de tudo vai uma sombra leve de volume.

    blender -b -P corrigir.py -- <original.glb> <pasta de trabalho>
"""
import bpy,sys,json,numpy as np
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree
ENTRADA,X=sys.argv[-2],sys.argv[-1]+'/'
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=ENTRADA)
o=[o for o in bpy.context.scene.objects if o.type=='MESH'][0]; bpy.context.view_layer.objects.active=o; o.select_set(True)
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
m=o.data; n=len(m.vertices); ler=lambda c,a,q,t=np.float32:(lambda v:(c.foreach_get(a,v),v)[1])(np.empty(q,t))
V=ler(m.vertices,'co',n*3).reshape(-1,3).astype(float); F=ler(m.loops,'vertex_index',len(m.loops),np.int32).reshape(-1,3)
u=ler(m.uv_layers[0].data,'uv',len(m.loops)*2).reshape(-1,2); U=np.zeros((n,2)); U[F.ravel()]=u
base=[k for k in m.materials[0].node_tree.nodes if k.type=='TEX_IMAGE' and any(l.to_socket.name=='Base Color' for s in k.outputs for l in s.links)][0].image
S=base.size[0]; P=np.array(base.pixels[:],np.float32).reshape(S,S,4)[...,:3]
q=np.clip((U*S).astype(int),0,S-1); C=P[q[:,1],q[:,0]]
_,um,inv=np.unique(np.round(V,6),axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); W=V[um]; k=len(W); T=inv[F]
e=np.unique(np.sort(np.concatenate([T[:,:2],T[:,1:],T[:,[0,2]]]),1),axis=0)
ss=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
EIXO=.0205 # o modelo é simétrico em volta deste x
BOCA=np.array([EIXO,-.88,.09]); DIR=np.array([0,.98,.2]); DIR/=np.linalg.norm(DIR) # para dentro do tubo

# ---- peças escuras: dois olhos, o olho a mais e o fundo da boca
escuro=np.zeros(k,bool); escuro[inv]|=C.max(1)<.16
def ligado(semente,livre):
    dentro=np.zeros(k,bool); dentro[semente]=True
    while True:
        a=dentro[e]; novo=np.zeros(k,bool); novo[e[a[:,0]&~a[:,1],1]]=True; novo[e[a[:,1]&~a[:,0],0]]=True; novo&=livre&~dentro
        if not novo.any(): return dentro
        dentro|=novo
perto=lambda p:np.where(escuro)[0][np.argmin(((W[escuro]-p)**2).sum(1))]
terceiro=ligado(perto((.018,-.514,.45)),escuro); olhoE=ligado(perto((-.40,-.40,.24)),escuro); olhoD=ligado(perto((.43,-.40,.24)),escuro)
print('olho a mais',terceiro.sum(),'olhos',olhoE.sum(),olhoD.sum())
def distancia(pts,cand,maximo):
    kd=KDTree(len(pts)); [kd.insert(p,i) for i,p in enumerate(pts)]; kd.balance(); d=np.full(len(cand),9.)
    for i in np.where(((cand>pts.min(0)-maximo)&(cand<pts.max(0)+maximo)).all(1))[0]: d[i]=kd.find(cand[i])[2]
    return d

# ---- malha: a cabeça fica lisa onde estava o olho que sobra
d3=distancia(W[terceiro][::4],W,.1); de_=distancia(W[olhoE][::4],W,.1); dt=distancia(W[olhoD][::4],W,.18); do=np.minimum(np.minimum(d3,de_),dt)
cor=np.zeros((k,3)); cor[inv]=C; pele=(cor[:,0]>.4)&(cor[:,1]>.6)&(cor[:,2]<.5)
c0=np.array([EIXO,-.09,.205]); rel=W-c0
def termos(p): x,y,z=(p/np.linalg.norm(p,axis=1)[:,None]).T; return np.c_[np.ones_like(x),x,y,z,x*x,y*y,x*y,x*z,y*z,x**3,y**3,z**3,x*x*z,y*y*z,x*x*y,z*z*y]
R=np.linalg.norm(rel,axis=1); casca=pele&(W[:,2]>-.12)&(W[:,1]<.2)&(do>.05)&(R<.56)&~((W[:,1]<-.45)&(W[:,2]<.36))
coef=np.linalg.lstsq(termos(rel[casca]),R[casca],rcond=None)[0]; print('cabeca: desvio medio',np.abs(termos(rel[casca])@coef-R[casca]).mean().round(4),'pontos',casca.sum())
alvo=termos(rel)@coef; tubo=np.linalg.norm((W-BOCA)-((W-BOCA)@DIR)[:,None]*DIR,axis=1)
w3=(1-ss(dt,.055,.1))*(1-ss(R-alvo,.035,.07)*(tubo<.3)); N0=W.copy(); W=c0+rel*(1+w3*(alvo/R-1))[:,None]
mexe=(dt<.11)&(d3>.02); e3=e[mexe[e].any(1)]; g=np.maximum(np.bincount(e3.ravel(),minlength=k),1)
for it in range(260):
    s=np.stack([np.bincount(e3[:,0],W[e3[:,1],i],k)+np.bincount(e3[:,1],W[e3[:,0],i],k) for i in range(3)],1)/g[:,None]; W=np.where(mexe[:,None],W+(.6 if it%2==0 else -.61)*(s-W),W)
# ---- olhos planos: o sulco em volta deles sai da forma, e cada olho segue a curva da cabeça que o cerca
altura={}
for nome,mk in (('lado',olhoE),('meio',terceiro)):
    d=distancia(W[mk][::4],W,.16); rel=W-c0; R=np.linalg.norm(rel,axis=1); h=R-termos(rel)@coef; ce=W[mk].mean(0); nr=ce-c0; nr/=np.linalg.norm(nr); dr=np.cross([0,0,1],nr); dr/=np.linalg.norm(dr); up=np.cross(nr,dr)
    anel=pele&(d>.05)&(d<.13)&(np.abs(h)<.012); base=lambda p:(lambda x,y:np.c_[np.ones_like(x),x,y,x*x,y*y,x*y])((p-ce)@dr/.2,(p-ce)@up/.2); a_=base(W[anel]); cf=np.linalg.solve(a_.T@a_+np.diag([0,1,1,30,30,30])*len(a_)*1e-3,a_.T@h[anel])
    w_=(1-ss(d,.025,.06))*(1-ss(h,.012,.04)) # o que sobe da cabeça é o tubo da boca, e fica como está
    viz2=e[(w_[e]>0).any(1)]; gr=np.maximum(np.bincount(viz2.ravel(),minlength=k),1)
    for _ in range(12): w_=np.where(w_>0,(np.bincount(viz2[:,0],w_[viz2[:,1]],k)+np.bincount(viz2[:,1],w_[viz2[:,0]],k))/gr,w_)
    print('olho',nome,'anel',anel.sum(),'altura no olho',np.percentile(h[mk],[5,50,95]).round(4),'nova',np.percentile((base(W)@cf)[mk],[5,50,95]).round(4)); W=W+rel/R[:,None]*(w_*(base(W)@cf-h))[:,None]
    altura[nome]=lambda p,cf=cf,base=base:(termos((p-c0)[None])@coef+base(p[None])@cf)[0]
    for _ in range(160): # desdobra as paredes do sulco, sem sair da curva
        s=np.stack([np.bincount(viz2[:,0],W[viz2[:,1],i],k)+np.bincount(viz2[:,1],W[viz2[:,0],i],k) for i in range(3)],1)/gr[:,None]; W=W+(s-W)*(.7*w_)[:,None]
    rel=W-c0; R=np.linalg.norm(rel,axis=1); W=W+rel/R[:,None]*(w_*(termos(rel)@coef+base(W)@cf-R))[:,None]
print('pontos movidos',(np.linalg.norm(W-N0,axis=1)>1e-4).sum(),'maior',np.linalg.norm(W-N0,axis=1).max().round(3))
V=W[inv]; fn=np.cross(W[T[:,1]]-W[T[:,0]],W[T[:,2]]-W[T[:,0]]); vn=np.stack([sum(np.bincount(T[:,j],fn[:,i],k) for j in range(3)) for i in range(3)],1); vn/=np.linalg.norm(vn,axis=1)[:,None]+1e-12; Nn=vn[inv]

goela=ligado(perto((-.004,-.56,.1)),(tubo<.25)&((N0-BOCA)@DIR>0)); print('dentro da boca',goela.sum())

# ---- olhos: plano, elipse e brilho de cada um. O da direita só aparece quando ela olha para a esquerda
olhos=[]
for c,rr_,t_ in(((-.368,-.380,.300),(.180,.161),-.524),((.018,-.514,.407),(.205,.18),0.),((.409,-.382,.292),(.187,.157),.5326)):
    c=np.array(c); nr=c-c0; nr/=np.linalg.norm(nr); nome=('lado','meio')[len(olhos)] if len(olhos)<2 else None; c=c0+nr*altura[nome](c) if nome else c; dr=np.cross([0,0,1],nr); dr/=np.linalg.norm(dr); up=np.cross(nr,dr); olhos.append(dict(c=c.tolist(),n=nr.tolist(),dir=dr.tolist(),up=up.tolist(),r=rr_,t=t_))
def elipse(o_,p):
    d_=p-np.array(o_['c']); x,y,z=[d_@np.array(o_[q_]) for q_ in('dir','up','n')]; s_,c_=np.sin(o_['t']),np.cos(o_['t']); return np.where(np.abs(z)<.1,np.hypot((x*s_+y*c_)/o_['r'][0],(x*c_-y*s_)/o_['r'][1]),9.)

# ---- volume: quanto cada ponto fica escondido da luz, e onde a malha tem sulco ou dobra
rng=np.random.default_rng(4); arv=BVHTree.FromPolygons(W.tolist(),T.tolist()); am=rng.choice(k,9000,replace=False); esc=np.zeros(len(am)); RAIOS=40
raios=rng.normal(size=(RAIOS,3)); raios/=np.linalg.norm(raios,axis=1)[:,None]
for i,a in enumerate(am):
    n_=vn[a]; d_=raios+n_*1.02; d_/=np.linalg.norm(d_,axis=1)[:,None]; o_=W[a]+n_*.006
    for d__ in d_.tolist():
        h_=arv.ray_cast(o_.tolist(),d__,.7)[3]
        if h_ is not None: esc[i]+=1-h_/.7
esc/=RAIOS; kd=KDTree(len(am)); [kd.insert(q__,i) for i,q__ in enumerate((W[am]+vn[am]*.06).tolist())]; kd.balance(); sombra=np.zeros(k)
for i,q__ in enumerate((W+vn*.06).tolist()):
    a=kd.find_n(q__,5); s0=s1=0.
    for _,j,d_ in a: p_=1/(d_+.012)**2; s0+=p_*esc[j]; s1+=p_
    sombra[i]=s0/s1
grau=np.maximum(np.bincount(e.ravel(),minlength=k),1); viz=lambda v:(np.bincount(e[:,0],v[e[:,1]],k)+np.bincount(e[:,1],v[e[:,0]],k))/grau
for _ in range(25): sombra=viz(sombra)
liso=W.copy()
for _ in range(90): liso=np.stack([viz(liso[:,i]) for i in range(3)],1)
sulco=((W-liso)*vn).sum(1)
for _ in range(4): sulco=viz(sulco)
print('sombra',np.percentile(sombra,[5,50,95,99]).round(3),'sulco',np.percentile(sulco,[1,10,50,90,99]).round(4)); atr=np.c_[vn,sombra,sulco,W]

# ---- pintura: posição e normal de cada pixel
pos=np.full((S,S,3),np.nan,np.float32); den=np.zeros((S,S),np.float32); at_=np.zeros((S,S,8),np.float32); A=U[F]*S-.5; lo=np.ceil(A.min(1)-.02).astype(int); hi=np.floor(A.max(1)+.02).astype(int); tam=(hi-lo).max(1)
det=(A[:,1,0]-A[:,0,0])*(A[:,2,1]-A[:,0,1])-(A[:,2,0]-A[:,0,0])*(A[:,1,1]-A[:,0,1]); V0=N0[inv]
for dx in range(tam.max()+1):
    for dy in range(tam.max()+1):
        i=np.where((lo[:,0]+dx<=hi[:,0])&(lo[:,1]+dy<=hi[:,1])&(np.abs(det)>1e-9))[0]
        if not len(i): continue
        x,y=lo[i,0]+dx,lo[i,1]+dy; a=A[i]; D_=det[i]; l1=((x-a[:,0,0])*(a[:,2,1]-a[:,0,1])-(a[:,2,0]-a[:,0,0])*(y-a[:,0,1]))/D_; l2=((a[:,1,0]-a[:,0,0])*(y-a[:,0,1])-(x-a[:,0,0])*(a[:,1,1]-a[:,0,1]))/D_; l0=1-l1-l2
        ok=(l0>-.02)&(l1>-.02)&(l2>-.02)&(x>=0)&(x<S)&(y>=0)&(y<S); i,x,y,l=i[ok],x[ok],y[ok],np.stack([l0,l1,l2],1)[ok]
        pos[y,x]=(V0[F[i]]*l[...,None]).sum(1); den[y,x]=(goela[T[i]]*l).sum(1); at_[y,x]=(atr[T[i]]*l[...,None]).sum(1)
tem=~np.isnan(pos[...,0]); print('pixels com lugar',tem.mean().round(3))
p=pos[tem].astype(float); c=P[tem].astype(float); q=p-BOCA; fundo=q@DIR; rad=q-fundo[:,None]*DIR; rr=np.linalg.norm(rad,axis=1); pr=p-c0
nx,ny,nz,oc,su=at_[tem][:,:5].astype(float).T; agora=at_[tem][:,5:].astype(float); tubo_dentro=den[tem]>.5
def perto_de(mk,d):
    r_=np.full(len(p),9.); a=np.where(((p>N0[mk].min(0)-d)&(p<N0[mk].max(0)+d)).all(1))[0]; r_[a]=distancia(N0[mk][::3],p[a],d); return r_
mistura=lambda a,b,w_:a*(1-w_[:,None])+np.asarray(b)*w_[:,None]
novo=c.copy(); alto=ss(p[:,2],.05,.5)[:,None]; verde=np.array([.565,.782,.325])*(1-alto)+np.array([.656,.837,.345])*alto
sobra=np.where(perto_de(olhoD,.05)<.03,1.,0.); sobra=np.maximum(sobra,1-ss(elipse(olhos[2],p),1.06,1.16)); novo=mistura(novo,verde,sobra)
# olhos lisos, sem brilho: escuros na beirada e um pouco marrons no miolo
no_olho=np.zeros(len(p),bool); cinza=c[:,1]-c[:,2]
for o_ in olhos[:2]:
    l_=elipse(o_,agora); na_cabeca=np.linalg.norm(agora-c0,axis=1)-termos(agora-c0)@coef<.02; novo=mistura(novo,verde,(l_<1.25)*na_cabeca*(1-ss(c[:,1],.5,.68))) # a beirada escura do sulco vira pele
    k_=(l_<1.02)&na_cabeca; no_olho|=k_; olho=mistura(np.tile([.050,.043,.036],(k_.sum(),1)),[.085,.052,.043],1-ss(l_[k_],.2,.9)); b_=ss(l_[k_],.98,1.02)[:,None]; novo[k_]=olho*(1-b_)+novo[k_]*b_
# sombra leve de volume: embaixo, nos encontros e nos sulcos. A cor continua a do original
luz=.80*nz-.42*ny; s_=.62*(1-ss(luz,-.85,.45)); s_=np.maximum(s_,.85*ss(oc,.14,.6)); s_=np.clip(s_+.30*ss(-su,.0015,.006),0,1); s_[tubo_dentro|no_olho]=0
novo=novo*(1-s_[:,None]*(1-np.array([.52,.68,.50]))); claro=.08*ss(luz,.45,.95)*~(tubo_dentro|no_olho); novo=np.clip(novo*(1+claro[:,None]),0,1)
print('olho que sai',(sobra>.5).sum(),'olhos',no_olho.sum())
out=P.copy(); out[tem]=novo; cheio=tem.copy()
for _ in range(10): # sobra de tinta em volta de cada ilha, para as costuras não aparecerem
    soma=np.zeros_like(out); ct=np.zeros((S,S))
    for dy,dx in((0,1),(0,-1),(1,0),(-1,0),(1,1),(1,-1),(-1,1),(-1,-1)): b=np.roll(cheio,(dy,dx),(0,1)); soma+=np.roll(out,(dy,dx),(0,1))*b[...,None]; ct+=b
    borda=~cheio&(ct>0); out[borda]=soma[borda]/ct[borda][:,None]; cheio|=borda
im=bpy.data.images.new('nova',S,S); im.pixels.foreach_set(np.concatenate([out,np.ones((S,S,1))],2).astype(np.float32).ravel()); sc=bpy.context.scene; sc.render.image_settings.file_format='JPEG'; sc.render.image_settings.quality=92; sc.view_settings.view_transform='Standard'
im.filepath_raw=X+'pintura.jpg'; im.file_format='JPEG'; im.save(filepath=X+'pintura.jpg',quality=92)
np.savez(X+'partes.npz',V=V,Nn=Nn,U=U,F=F,C=C,inv=inv); json.dump(olhos,open(X+'olhos.json','w'))

# ---- foto para conferir
if '--foto' in sys.argv:
    import math; from mathutils import Vector
    me=bpy.data.meshes.new('novo'); me.from_pydata(V.tolist(),[],F.tolist()); uv=me.uv_layers.new(); uv.data.foreach_set('uv',U[F.ravel()].astype(np.float32).ravel()); me.normals_split_custom_set_from_vertices(Nn.tolist()); me.materials.append(m.materials[0]); base2=[k_ for k_ in m.materials[0].node_tree.nodes if k_.type=='TEX_IMAGE' and k_.image==base][0]; base2.image=im; m.materials[0].node_tree.nodes.active=base2
    bpy.data.objects.remove(o); ob=bpy.data.objects.new('novo',me); sc.collection.objects.link(ob)
    sc.render.engine='BLENDER_WORKBENCH'; sc.render.resolution_x=sc.render.resolution_y=700; sc.render.image_settings.file_format='PNG'; cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.type='ORTHO'
    for nome,az,el,luz,co in(('a',0,5,'FLAT','TEXTURE'),('b',-40,8,'FLAT','TEXTURE'),('c',-55,8,'FLAT','TEXTURE'),('d',-68,8,'FLAT','TEXTURE'),('e',45,8,'FLAT','TEXTURE'),('f',-50,35,'STUDIO','SINGLE')):
        r,el=math.radians(az),math.radians(el); d=Vector((math.sin(r)*math.cos(el),-math.cos(r)*math.cos(el),math.sin(el))); sc.display.shading.light=luz; sc.display.shading.color_type=co; cam.data.ortho_scale=2.; cam.location=d*5; cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=X+nome+'.png'; bpy.ops.render.render(write_still=True)
