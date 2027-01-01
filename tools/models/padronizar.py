"""Deixa a pintura de um modelo no padrão do jogo: 1024 por 1024, sem o fundo preto do Meshy (que de longe
vaza para dentro do desenho) e sem chuvisco. Uso, por último, com a pasta que tem model.glb e body.jpg:

  blender -b --factory-startup -P tools/models/padronizar.py -- <pasta> [liso=0] [luz=1] [vivo=1]

`liso` é quantas vezes o chuvisco é alisado sem passar por cima das bordas, `luz` clareia o que é escuro e
`vivo` reforça a cor. As outras pinturas com o mesmo recorte (cracks.jpg) também ficam menores."""
import bpy,sys,os,numpy as np
pasta,*resto=sys.argv[sys.argv.index('--')+1:]; pasta=os.path.abspath(pasta); op={'liso':0,'luz':1,'vivo':1}; op.update((k,float(v)) for k,v in (r.split('=') for r in resto)); L=1024
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=pasta+'/model.glb')
def ler(f): i=bpy.data.images.load(f); w,h=i.size; return np.array(i.pixels[:],np.float32).reshape(h,w,4)[...,:3]
def gravar(p,f):
    n=bpy.data.images.new('n',p.shape[1],p.shape[0]); n.pixels=np.dstack([np.clip(p,0,1),np.ones(p.shape[:2],np.float32)]).astype(np.float32).ravel(); n.filepath_raw=f; n.file_format='JPEG'; bpy.context.scene.render.image_settings.quality=92; n.save(quality=92)
P=ler(pasta+'/body.jpg'); S=P.shape[0]; tem=np.zeros((S,S),bool)
for o in bpy.context.scene.objects:
    if o.type!='MESH' or 'Icosphere' in o.name or not o.data.uv_layers: continue
    m=o.data; m.calc_loop_triangles(); u=np.zeros(len(m.loops)*2,np.float32); m.uv_layers[0].data.foreach_get('uv',u); t=np.zeros(len(m.loop_triangles)*3,np.int32); m.loop_triangles.foreach_get('loops',t); A=u.reshape(-1,2)[t.reshape(-1,3)]*S-.5
    lo=np.floor(A.min(1)).astype(int); hi=np.ceil(A.max(1)).astype(int); det=(A[:,1,0]-A[:,0,0])*(A[:,2,1]-A[:,0,1])-(A[:,2,0]-A[:,0,0])*(A[:,1,1]-A[:,0,1]); tam=(hi-lo).max(1)
    for i in np.where((np.abs(det)>1e-9)&(tam>24))[0]: # os grandes, um a um
        y,x=np.mgrid[lo[i,1]:hi[i,1]+1,lo[i,0]:hi[i,0]+1]; a=A[i]; l1=((x-a[0,0])*(a[2,1]-a[0,1])-(a[2,0]-a[0,0])*(y-a[0,1]))/det[i]; l2=((a[1,0]-a[0,0])*(y-a[0,1])-(x-a[0,0])*(a[1,1]-a[0,1]))/det[i]; k=(l1>-.01)&(l2>-.01)&(l1+l2<1.01); tem[y[k]%S,x[k]%S]=True
    q=np.where((np.abs(det)>1e-9)&(tam<=24))[0]
    for dx in range(26):
        for dy in range(26):
            i=q[(lo[q,0]+dx<=hi[q,0])&(lo[q,1]+dy<=hi[q,1])]
            if not len(i): continue
            x,y=lo[i,0]+dx,lo[i,1]+dy; a=A[i]; l1=((x-a[:,0,0])*(a[:,2,1]-a[:,0,1])-(a[:,2,0]-a[:,0,0])*(y-a[:,0,1]))/det[i]; l2=((a[:,1,0]-a[:,0,0])*(y-a[:,0,1])-(x-a[:,0,0])*(a[:,1,1]-a[:,0,1]))/det[i]; k=(l1>-.06)&(l2>-.06)&(l1+l2<1.06); tem[y[k]%S,x[k]%S]=True
print('PADRAO',os.path.basename(pasta),S,'usado',round(float(tem.mean()),2))
viz=[(1,0),(-1,0),(0,1),(0,-1),(1,1),(1,-1),(-1,1),(-1,-1)]
for _ in range(int(op['liso'])): # só mistura vizinhos de cor parecida: as linhas do desenho ficam
    soma,peso=P.copy(),np.ones((S,S,1),np.float32)
    for dy,dx in viz: v=np.roll(P,(dy,dx),(0,1)); w=(np.exp(-((v-P)**2).sum(2)/.012)*np.roll(tem,(dy,dx),(0,1)))[...,None]; soma+=v*w; peso+=w
    P=np.where(tem[...,None],soma/peso,P)
if op['luz']!=1: g=P.max(2,keepdims=True); P=P*(np.maximum(g,1e-4)**(1/op['luz'])/np.maximum(g,1e-4))
if op['vivo']!=1: g=(P@np.array([.3,.59,.11],np.float32))[...,None]; P=np.clip(g+(P-g)*op['vivo'],0,1)
def encher(P,tem):
    """O que não é usado recebe a cor do pedaço mais perto, do menor tamanho para o maior."""
    if P.shape[0]==1 or tem.all(): return P
    n=P.shape[0]//2; w=tem.reshape(n,2,n,2).sum((1,3)).astype(np.float32); c=(P*tem[...,None]).reshape(n,2,n,2,3).sum((1,3))/np.maximum(w,1)[...,None]; f=encher(c,w>0).repeat(2,0).repeat(2,1); return np.where(tem[...,None],P,f)
def menor(P):
    while P.shape[0]>L: n=P.shape[0]//2; P=P.reshape(n,2,n,2,3).mean((1,3))
    return P
gravar(menor(encher(P,tem)),pasta+'/body.jpg')
if os.path.exists(pasta+'/cracks.jpg'): gravar(menor(ler(pasta+'/cracks.jpg')),pasta+'/cracks.jpg')
