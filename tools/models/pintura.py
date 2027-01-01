"""O que toda correção de modelo do Meshy precisa: abrir o original, saber que lugar do corpo cada pixel
da pintura cobre, medir a sombra de volume, salvar e fotografar no ângulo do jogo."""
import bpy,math,numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree
ss=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
mistura=lambda a,b,w:a*(1-w[:,None])+np.asarray(b)*w[:,None]
class Modelo:
    """V, F, U: pontos, triângulos e lugar na pintura. W, T: o mesmo com os pontos repetidos unidos (`inv`
    leva de um para o outro). e: arestas. C: cor em cada ponto. P: a pintura, S por S."""
    def __init__(s,entrada):
        bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=entrada)
        o=[o for o in bpy.context.scene.objects if o.type=='MESH'][0]; bpy.context.view_layer.objects.active=o; o.select_set(True)
        bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
        m=o.data; n=len(m.vertices); ler=lambda c,a,q,t=np.float32:(lambda v:(c.foreach_get(a,v),v)[1])(np.empty(q,t))
        s.V=ler(m.vertices,'co',n*3).reshape(-1,3).astype(float); s.F=ler(m.loops,'vertex_index',len(m.loops),np.int32).reshape(-1,3)
        u=ler(m.uv_layers[0].data,'uv',len(m.loops)*2).reshape(-1,2); s.U=np.zeros((n,2)); s.U[s.F.ravel()]=u
        s.no=[k for k in m.materials[0].node_tree.nodes if k.type=='TEX_IMAGE' and any(l.to_socket.name=='Base Color' for q in k.outputs for l in q.links)][0]
        base=s.no.image; S=s.S=base.size[0]; s.P=np.array(base.pixels[:],np.float32).reshape(S,S,4)[...,:3]; s.objeto,s.material=o,m.materials[0]
        q=np.clip((s.U*S).astype(int),0,S-1); s.C=s.P[q[:,1],q[:,0]]
        _,um,inv=np.unique(np.round(s.V,6),axis=0,return_index=True,return_inverse=True); s.inv=inv.ravel(); s.W=s.V[um]; s.k=len(s.W); s.T=s.inv[s.F]; s.cor=s.C[um]
        s.e=np.unique(np.sort(np.concatenate([s.T[:,:2],s.T[:,1:],s.T[:,[0,2]]]),1),axis=0); s.grau=np.maximum(np.bincount(s.e.ravel(),minlength=s.k),1); s.normais()
    def normais(s):
        W,T=s.W,s.T; fn=np.cross(W[T[:,1]]-W[T[:,0]],W[T[:,2]]-W[T[:,0]]); vn=np.stack([sum(np.bincount(T[:,j],fn[:,i],s.k) for j in range(3)) for i in range(3)],1); s.vn=vn/(np.linalg.norm(vn,axis=1)[:,None]+1e-12)
    def media(s,v): return (np.bincount(s.e[:,0],v[s.e[:,1]],s.k)+np.bincount(s.e[:,1],v[s.e[:,0]],s.k))/s.grau
    def ligado(s,semente,livre):
        """Os pontos de `livre` que se alcança a partir de `semente` sem sair dele."""
        d=np.zeros(s.k,bool); d[semente]=True
        while True:
            a=d[s.e]; novo=np.zeros(s.k,bool); novo[s.e[a[:,0]&~a[:,1],1]]=True; novo[s.e[a[:,1]&~a[:,0],0]]=True; novo&=livre&~d
            if not novo.any(): return d
            d|=novo
    def sombra(s,amostras=9000,raios=40,alcance=.7):
        """Quanto cada ponto fica escondido da luz pelo próprio corpo, de 0 a 1."""
        rng=np.random.default_rng(4); arv=BVHTree.FromPolygons(s.W.tolist(),s.T.tolist()); am=rng.choice(s.k,amostras,replace=False); esc=np.zeros(amostras); R=rng.normal(size=(raios,3)); R/=np.linalg.norm(R,axis=1)[:,None]
        for i,a in enumerate(am):
            d=R+s.vn[a]*1.02; d/=np.linalg.norm(d,axis=1)[:,None]; o=(s.W[a]+s.vn[a]*.006).tolist()
            for r in d.tolist():
                h=arv.ray_cast(o,r,alcance)[3]
                if h is not None: esc[i]+=1-h/alcance
        esc/=raios; kd=KDTree(amostras); [kd.insert(q,i) for i,q in enumerate((s.W[am]+s.vn[am]*.06).tolist())]; kd.balance(); r=np.zeros(s.k)
        for i,q in enumerate((s.W+s.vn*.06).tolist()):
            a=kd.find_n(q,5); p=[1/(d+.012)**2 for *_,d in a]; r[i]=sum(x*esc[j] for x,(_,j,_) in zip(p,a))/sum(p)
        for _ in range(25): r=s.media(r)
        return r
    def pixels(s,*atributos):
        """Máscara dos pixels usados e, para cada um, o lugar no corpo e os atributos dados por ponto."""
        S,F=s.S,s.F; at=np.c_[(s.W,)+atributos][s.inv]; val=np.zeros((S,S,at.shape[1]),np.float32); tem=np.zeros((S,S),bool); A=s.U[F]*S-.5; lo=np.ceil(A.min(1)-.02).astype(int); hi=np.floor(A.max(1)+.02).astype(int); tam=(hi-lo).max()
        det=(A[:,1,0]-A[:,0,0])*(A[:,2,1]-A[:,0,1])-(A[:,2,0]-A[:,0,0])*(A[:,1,1]-A[:,0,1])
        for dx in range(tam+1):
            for dy in range(tam+1):
                i=np.where((lo[:,0]+dx<=hi[:,0])&(lo[:,1]+dy<=hi[:,1])&(np.abs(det)>1e-9))[0]
                if not len(i): continue
                x,y=lo[i,0]+dx,lo[i,1]+dy; a=A[i]; D=det[i]; l1=((x-a[:,0,0])*(a[:,2,1]-a[:,0,1])-(a[:,2,0]-a[:,0,0])*(y-a[:,0,1]))/D; l2=((a[:,1,0]-a[:,0,0])*(y-a[:,0,1])-(x-a[:,0,0])*(a[:,1,1]-a[:,0,1]))/D; l0=1-l1-l2
                ok=(l0>-.02)&(l1>-.02)&(l2>-.02)&(x>=0)&(x<S)&(y>=0)&(y<S); i,x,y,l=i[ok],x[ok],y[ok],np.stack([l0,l1,l2],1)[ok]
                val[y,x]=(at[F[i]]*l[...,None]).sum(1); tem[y,x]=True
        return tem,val[tem].astype(float)
    def salvar(s,X,tem,novo,sobra=10):
        """Grava pintura.jpg, com sobra de tinta em volta de cada pedaço para as costuras não aparecerem."""
        S=s.S; out=s.P.copy(); out[tem]=novo; cheio=tem.copy()
        for _ in range(sobra):
            soma=np.zeros_like(out); ct=np.zeros((S,S))
            for dy,dx in((0,1),(0,-1),(1,0),(-1,0),(1,1),(1,-1),(-1,1),(-1,-1)): b=np.roll(cheio,(dy,dx),(0,1)); soma+=np.roll(out,(dy,dx),(0,1))*b[...,None]; ct+=b
            borda=~cheio&(ct>0); out[borda]=soma[borda]/ct[borda][:,None]; cheio|=borda
        im=bpy.data.images.new('nova',S,S); im.pixels.foreach_set(np.concatenate([out,np.ones((S,S,1))],2).astype(np.float32).ravel())
        im.filepath_raw=X+'pintura.jpg'; im.file_format='JPEG'; im.save(filepath=X+'pintura.jpg',quality=92); s.no.image=im
        np.savez(X+'partes.npz',V=s.W[s.inv],Nn=s.vn[s.inv],U=s.U,F=s.F,C=s.C,inv=s.inv)
    def fotografar(s,X,fotos,tamanho=2.1,centro=(0,0,0)):
        """fotos: (nome, giro, altura) em graus. Giro negativo é ela virada para a direita, como no jogo."""
        sc=bpy.context.scene; s.material.node_tree.nodes.active=s.no; sc.render.engine='BLENDER_WORKBENCH'; sc.render.resolution_x=sc.render.resolution_y=700; sc.render.image_settings.file_format='PNG'; sc.view_settings.view_transform='Standard'; sc.display.shading.light='FLAT'; sc.display.shading.color_type='TEXTURE'
        cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.type='ORTHO'; cam.data.ortho_scale=tamanho
        for nome,az,el in fotos:
            r,el=math.radians(az),math.radians(el); d=Vector((math.sin(r)*math.cos(el),-math.cos(r)*math.cos(el),math.sin(el))); cam.location=Vector(centro)+d*5; cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=X+nome+'.png'; bpy.ops.render.render(write_still=True)
