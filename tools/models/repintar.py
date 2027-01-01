"""A parte do Blender de `repintar.mjs`: limpa as dobras da malha leve, abre um mapa de pintura novo e passa
para ele as cores do modelo cheio.

    blender -b --factory-startup -P repintar.py -- <pasta de trabalho>

A pasta tem pedido.json e, para cada peça, os arranjos P, N, G (a peça solta de cada ponto) e I (leve) e fP, fU e fI (cheio), como o glTF os
guarda. Saem, por peça, `novo.json` (de que ponto veio cada canto, lugar, normal e mapa) e as pinturas."""
import bpy,sys,json,time,numpy as np; T0=time.time(); hora=lambda o:print('TEMPO',o,round(time.time()-T0))
X=sys.argv[-1]+'/'; pedido=json.load(open(X+'pedido.json')); S=pedido['lado']
ler=lambda f,t,n:np.fromfile(X+f,t).reshape(-1,n)
zup=lambda p:np.stack([p[:,0],-p[:,2],p[:,1]],1); yup=lambda p:np.stack([p[:,0],p[:,2],-p[:,1]],1)
from mathutils.kdtree import KDTree
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene

def junta(P,G):
    _,um,inv=np.unique(np.c_[np.round(P.astype(float),5),G],axis=0,return_index=True,return_inverse=True); return um,inv.ravel()
def normais(W,T,k):
    fn=np.cross(W[T[:,1]]-W[T[:,0]],W[T[:,2]]-W[T[:,0]]); vn=np.stack([sum(np.bincount(T[:,j],fn[:,i],k) for j in range(3)) for i in range(3)],1); un=lambda v:v/(np.linalg.norm(v,axis=1)[:,None]+1e-12); return un(fn),un(vn)
def limpar(P,N,F,G,cP,cN):
    """Une os pontos repetidos e tira os triângulos virados ao contrário, por onde o contorno preto vazava: cada um
    some encolhendo a menor aresta dele, se isso não virar mais nenhum."""
    um,inv=junta(P,G); W=P[um].astype(float); k=len(W); T=inv[F]
    nr=np.stack([np.bincount(inv,N[:,i],k) for i in range(3)],1); nr/=np.linalg.norm(nr,axis=1)[:,None]+1e-12
    def inteiros(T): T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]; return T[np.sort(np.unique(np.sort(T,1),axis=0,return_index=True)[1])]
    def virado(T):
        """Ao contrário das normais; ou, onde as três normais concordam, de lado: o contorno preto aparece por ele."""
        fn=np.cross(W[T[:,1]]-W[T[:,0]],W[T[:,2]]-W[T[:,0]]); fn/=np.linalg.norm(fn,axis=1)[:,None]+1e-12; s=nr[T].sum(1); l=np.linalg.norm(s,axis=1); c=(fn*s).sum(1)/(l+1e-12)
        return (c<.05)|((l>2.85)&(c<.72))
    T=inteiros(T); usados=np.unique(T)
    lados,usos=np.unique(np.sort(np.concatenate([T[:,:2],T[:,1:],T[:,[0,2]]]),1),axis=0,return_counts=True); beira=np.zeros(k,bool); beira[lados[usos==1]]=True
    # a média de dezenas de normais do modelo cheio, sem as que destoam, diz onde a superfície é mesmo lisa
    passo=max(1,len(cP)//150000); cP,cN=cP[::passo],cN[::passo]; cN=cN/(np.linalg.norm(cN,axis=1)[:,None]+1e-12); arvore=KDTree(len(cP)); media=nr.copy(); liso=np.zeros(k,bool)
    for a,q in enumerate(cP.tolist()): arvore.insert(q,a)
    arvore.balance()
    for a in usados:
        perto=[h[1] for h in arvore.find_n(W[a].tolist(),60) if h[2]<.03]
        if len(perto)<20: continue # poucos pontos por aqui: os vizinhos já seriam de outra parte
        v=cN[perto]; m=np.median(v,0); bom=(v*m).sum(1)>.9*np.linalg.norm(m)
        if bom.any(): m=v[bom].mean(0); liso[a]=bom.mean()>.6 and np.linalg.norm(m)>.97
        media[a]=m/(np.linalg.norm(m)+1e-12)
    if pedido['vinco']==1: liso[:]=False
    ruim=liso&~beira&((nr*media).sum(1)<.9); nr[ruim]=media[ruim]
    # agulhas: pontos quase colados, ligados por uma aresta, viram um só
    for _ in range(8):
        E=np.unique(np.sort(np.concatenate([T[:,:2],T[:,1:],T[:,[0,2]]]),1),axis=0); d=np.linalg.norm(W[E[:,0]]-W[E[:,1]],axis=1); pode=(d<pedido['cola']*pedido['vinco'])|((d<pedido['cola'])&((nr[E[:,0]]*nr[E[:,1]]).sum(1)>.85)); o=np.argsort(d); E=E[o][pode[o]] # num vinco, só o que está colado mesmo
        if not len(E): break
        alvo=np.arange(k); preso=beira.copy()
        for a,b in E.tolist():
            if not (preso[a] or preso[b]): alvo[b]=a; preso[a]=preso[b]=True
        T=inteiros(alvo[T])
    if pedido['normais']=='lisas': nr[usados]=media[usados]
    else:
        for _ in range(3): _,vn=normais(W,T,k); torta=((nr*vn).sum(1)<.7)&~beira; nr[torta]=vn[torta] # normal errada já no original; na emenda de duas peças fica a do arquivo, igual nas duas
    antes=int(virado(T).sum())
    for volta in range(25):
        mal=np.where(virado(T))[0]; feitos=0
        if not len(mal): break
        dono=[[] for _ in range(k)]
        for a,tri in enumerate(T.tolist()):
            for q in tri: dono[q].append(a)
        tocado=np.zeros(k,bool); T2=T.copy()
        for a in mal:
            tri=T[a]
            if tocado[tri].any(): continue
            pares=sorted(((np.linalg.norm(W[x]-W[y]),x,y) for x,y in ((tri[0],tri[1]),(tri[1],tri[2]),(tri[2],tri[0]))))
            for _,x,y in pares+[(0,y,x) for _,x,y in pares]: # x some dentro de y
                if beira[x]: continue
                em=np.array(dono[x]); novo=T[em].copy(); novo[novo==x]=y; novo=novo[(novo[:,0]!=novo[:,1])&(novo[:,1]!=novo[:,2])&(novo[:,0]!=novo[:,2])]
                if len(novo) and virado(novo).sum()>=virado(T[em]).sum(): continue
                T2[em]=np.where(T[em]==x,y,T[em]); tocado[T[em].ravel()]=True; feitos+=1; break
        T=inteiros(T2)
    if pedido['normais']!='lisas': _,vn=normais(W,T,k); torta=((nr*vn).sum(1)<.5)&~beira; nr[torta]=vn[torta]
    return W,T,nr,um,(antes,int(virado(T).sum()))

peças=[]
for p in pedido['pecas']:
    n=p['nome']; P,N,F=ler(n+'.P','<f4',3),ler(n+'.N','<f4',3),ler(n+'.I','<u4',3); W,T,nr,um,virados=limpar(P,N,F,np.fromfile(X+n+'.G','<u4'),ler(n+'.fP','<f4',3),ler(n+'.fN','<f4',3)); print('LIMPO',n,len(F),'->',len(T),'dobrados',*virados)
    me=bpy.data.meshes.new(n); me.from_pydata(zup(W).tolist(),[],T.tolist()); me.normals_split_custom_set_from_vertices(zup(nr).tolist()); ob=bpy.data.objects.new(n,me); sc.collection.objects.link(ob); peças.append((n,ob,W,T,nr,um))

hora('limpeza')
# ---- um mapa só para todas as peças
bpy.ops.object.select_all(action='DESELECT')
for _,ob,*_ in peças: ob.select_set(True); ob.data.uv_layers.new(name='novo')
bpy.context.view_layer.objects.active=peças[0][1]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=np.radians(pedido['angulo']),island_margin=pedido['margem'],area_weight=.3,correct_aspect=False,scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(shape_method='CONVEX',margin_method='FRACTION',margin=pedido['margem'],rotate=True); bpy.ops.object.mode_set(mode='OBJECT')

hora('mapa')
# ---- o modelo cheio, com a pintura dele, e as cores de um para o outro
fontes=[]
for p in pedido['pecas']:
    n=p['nome']; P,U,F=ler(n+'.fP','<f4',3),ler(n+'.fU','<f4',2),ler(n+'.fI','<u4',3); me=bpy.data.meshes.new('f_'+n); me.from_pydata(zup(P).tolist(),[],F.tolist()); uv=me.uv_layers.new(); U=np.c_[U[:,0],1-U[:,1]]; uv.data.foreach_set('uv',U[F.ravel()].astype(np.float32).ravel()); ob=bpy.data.objects.new('f_'+n,me); sc.collection.objects.link(ob); fontes.append(ob)
sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=1; sc.cycles.use_denoising=False; sc.view_settings.view_transform='Standard'; sc.render.image_settings.quality=95
for entra,sai in pedido['pinturas']:
    fonte=bpy.data.images.load(entra); mt=bpy.data.materials.new('fonte'); mt.use_nodes=True; nt=mt.node_tree; nt.nodes.clear(); t=nt.nodes.new('ShaderNodeTexImage'); t.image=fonte; em=nt.nodes.new('ShaderNodeEmission'); out=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(t.outputs[0],em.inputs[0]); nt.links.new(em.outputs[0],out.inputs[0])
    liga=lambda de: nt.links.new(de,em.inputs[0]); cor=nt.nodes.new('ShaderNodeRGB'); cor.outputs[0].default_value=(1,1,1,1)
    def passa(nome,alcance,de):
        """As cores (ou, com `cor`, branco onde o raio achou o modelo cheio) vistas até essa distância."""
        liga(de); alvo=bpy.data.images.new(nome,S,S); ma=bpy.data.materials.new(nome); ma.use_nodes=True; ta=ma.node_tree.nodes.new('ShaderNodeTexImage'); ta.image=alvo; ma.node_tree.nodes.active=ta
        for k,((_,ob,*_),f) in enumerate(zip(peças,fontes)):
            f.data.materials.clear(); f.data.materials.append(mt); ob.data.materials.clear(); ob.data.materials.append(ma)
            for o in sc.objects: o.hide_render=o not in (ob,f)
            bpy.ops.object.select_all(action='DESELECT'); f.select_set(True); ob.select_set(True); bpy.context.view_layer.objects.active=ob
            bpy.ops.object.bake(type='EMIT',use_selected_to_active=True,cage_extrusion=alcance,max_ray_distance=alcance*3,margin=6,use_clear=k==0)
        q=np.empty(S*S*4,np.float32); alvo.pixels.foreach_get(q); return alvo,q.reshape(-1,4)
    # a malha leve se afasta da cheia em alguns pontos: onde o alcance curto não chega, valem as cores do longo
    alvo,perto=passa('alvo',pedido['alcance'],t.outputs[0]); _,achou=passa('achou',pedido['alcance'],cor.outputs[0]); _,longe=passa('longe',pedido['alcance']*5,t.outputs[0])
    falta=(achou[:,0]<.5).reshape(S,S)
    for _ in range(4): falta=falta|np.roll(falta,1,0)|np.roll(falta,-1,0)|np.roll(falta,1,1)|np.roll(falta,-1,1) # e a beirada, onde as duas se misturam
    falta=falta.ravel()&(longe[:,:3].max(1)>.004); perto[falta]=longe[falta]; alvo.pixels.foreach_set(perto.ravel()); alvo.update()
    alvo.filepath_raw=sai; alvo.file_format='JPEG'; alvo.save(filepath=sai,quality=95)

hora('cores')
# ---- cada canto de triângulo com mapa próprio vira um ponto
for n,ob,W,T,nr,um in peças:
    u=np.empty(len(ob.data.loops)*2,np.float32); ob.data.uv_layers['novo'].data.foreach_get('uv',u); u=u.reshape(-1,2); c=T.ravel(); chave=np.c_[c,np.round(u*65536)]; _,pr,iv=np.unique(chave,axis=0,return_index=True,return_inverse=True)
    json.dump(dict(de=um[c[pr]].tolist(),P=W[c[pr]].round(6).ravel().tolist(),N=nr[c[pr]].round(5).ravel().tolist(),U=np.c_[u[pr,0],1-u[pr,1]].round(6).ravel().tolist(),I=iv.ravel().tolist()),open(X+n+'.novo.json','w')); print('PECA',n,'pontos',len(pr),'triangulos',len(T))
