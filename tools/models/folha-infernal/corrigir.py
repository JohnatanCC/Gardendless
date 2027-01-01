"""Dá volume ao modelo do Meshy da Folha Infernal sem mudar o jeito dela: contorno, caracóis, rosto e cores são os do
original.

O original é um desenho em relevo, com as costas planas. Aqui cada folha é separada pelo degrau do relevo, ganha
espessura e se curva em volta de um corpo redondo. Como são peças soltas, elas se abrem no ataque e mostram um miolo em
brasa. A pintura é a do original, vista de frente e de costas; só o que ficava escondido é pintado aqui.

    blender -b -P corrigir.py -- <original.glb> <pasta de trabalho> [--foto]
"""
import os,sys,json; sys.dont_write_bytecode=True; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from pintura import *
ARG=[a for a in sys.argv[sys.argv.index('--')+1:] if a[:2]!='--']; ENTRADA,X=ARG[0],ARG[1]+'/'; M=Modelo(ENTRADA); W=M.W; N=900; g=np.linspace(-1,1,N); GX,GZ=np.meshgrid(g,g)
def borra(a,s):
    r=int(3*s)+1; k=np.exp(-.5*(np.arange(-r,r+1)/s)**2); k/=k.sum(); a=np.asarray(a,float)
    for ax in(0,1): a=sum(k[i+r]*np.roll(a,i,ax) for i in range(-r,r+1))
    return a
def cresce(m,n):
    for _ in range(n): m=m|np.roll(m,1,0)|np.roll(m,-1,0)|np.roll(m,1,1)|np.roll(m,-1,1)
    return m
def enche(semente,livre):
    """As células de `livre` ligadas a `semente`."""
    d=semente&livre
    while True:
        a=d.copy()
        for ax in(0,1):
            for s in(1,-1): # corre a linha inteira de uma vez, até bater numa parede
                for _ in range(12): a|=np.roll(a,s,ax)&livre
        if (a==d).all(): return d
        d=a
ponto=lambda x,z:(np.abs(GX-x)<.01)&(np.abs(GZ-z)<.01)
# ---- relevo visto de frente
bv=BVHTree.FromPolygons(W.tolist(),M.T.tolist()); Z=np.zeros((N,N)); tem=np.zeros((N,N),bool)
for b,z in enumerate(g.tolist()):
    for a,x in enumerate(g.tolist()):
        h=bv.ray_cast((x,-1,z),(0,1,0),3)[0]
        if h is not None: Z[b,a]=.2585-h[1]; tem[b,a]=True
# ---- o original de frente e de costas, em fotos sem luz: é a pintura das peças
def foto(nome,az,lado=2048):
    M.fotografar(X,[],2); sc=bpy.context.scene; sc.render.resolution_x=sc.render.resolution_y=lado; sc.render.film_transparent=True; sc.camera.data.ortho_scale=2
    d=Vector((math.sin(az),-math.cos(az),0)); sc.camera.location=d*5; sc.camera.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=X+nome+'.png'; bpy.ops.render.render(write_still=True); i=bpy.data.images.load(X+nome+'.png'); q=np.array(i.pixels[:],np.float32).reshape(lado,lado,4); return q if az==0 else q[:,::-1]
frente,costas=foto('frente',0),foto('costas',math.pi)
# ---- separa as folhas
degrau=np.zeros((N,N))
for ax in(0,1): d=np.abs(np.diff(Z,axis=ax,append=0)); degrau=np.maximum(degrau,np.maximum(d,np.roll(d,1,ax)))
livre=tem&~cresce(degrau>.0045,2); F=enche(ponto(.1,-.5)|ponto(.1,.25),livre); E=enche(ponto(-.72,-.45)|ponto(-.55,0),livre); D=enche(ponto(.72,-.45)|ponto(.55,0)|ponto(.385,.075),livre)
print('folhas',F.sum(),E.sum(),D.sum(),'repetidas',(F&E).sum()+(F&D).sum()+(E&D).sum()); assert not ((F&E)|(F&D)|(E&D)).any()
L=np.where(F,1,np.where(E,2,np.where(D,3,0)))
while (tem&(L==0)).any(): # o degrau é de quem estiver mais perto
    for ax in(0,1):
        for s in(1,-1): v=np.roll(L,s,ax); L=np.where(tem&(L==0),v,L)
# ---- o corpo redondo: meia largura e centro em cada altura
ZS=[-.96,-.933,-.867,-.778,-.644,-.42,-.244,-.067,.067,.18,.33,.47,.62,.76]; zf=np.linspace(-1.4,1.4,1401); kz=np.exp(-.5*(np.arange(-120,121)*.002/.055)**2); kz/=kz.sum(); macio=lambda v:np.convolve(np.interp(zf,ZS,v),kz,'same'); meia=np.interp(GZ,zf,macio([0,.155,.43,.63,.79,.84,.80,.70,.59,.48,.37,.25,.12,0])); meio=np.interp(GZ,zf,macio([0]*9+[-.005,-.02,-.10,-.2,-.25]))
corpo=borra(.82*np.sqrt(np.maximum(meia**2-(GX-meio)**2,0)),7)
def arvore(m):
    b=m&~(np.roll(m,1,0)&np.roll(m,-1,0)&np.roll(m,1,1)&np.roll(m,-1,1)); p=np.stack([GX[b],GZ[b]],1); k=KDTree(len(p)); [k.insert((a,0,c),i) for i,(a,c) in enumerate(p.tolist())]; k.balance(); return lambda q:np.array([k.find((a,0,c))[2] for a,c in q.tolist()])
le=lambda a,q:(lambda u,v:(lambda i,j,s,t:a[j,i]*(1-s)*(1-t)+a[j,i+1]*s*(1-t)+a[j+1,i]*(1-s)*t+a[j+1,i+1]*s*t)(*(lambda i,j:(i,j,u-i,v-j))(np.clip(u.astype(int),0,N-2),np.clip(v.astype(int),0,N-2))))((q[:,0]+1)/2*(N-1),(q[:,1]+1)/2*(N-1))
# ---- as dobras do relevo, folha por folha. Olhos e sobrancelhas são desenho: ali a superfície fica lisa
cor=frente[...,:3][np.ix_(((g+1)/2*2047).astype(int),((g+1)/2*2047).astype(int))]; rosto=cresce((GZ<-.1)&(np.abs(GX-.03)<.55)&((cor[...,0]<.28)|(cor[...,1]>.62)),9)&(L==1); dobra=np.zeros((N,N))
for l in(1,2,3): m=(L==l)*1.; suave=borra(Z*m,13)/np.maximum(borra(m,13),1e-6); dobra+=(Z-suave)*m
dobra=borra(np.clip(dobra,-.003,.02)*(1-borra(rosto,5)),2.4) # os sulcos ficam só na pintura: fundos, deixavam vazar o contorno
# ---- malha de um desenho: a grade cortada bem no contorno
def recorta(m,n=400,s=1.1):
    f=borra(m,s)-.5; u=np.linspace(-1,1,n); q=np.stack(np.meshgrid(u,u),-1).reshape(-1,2); v=le(f,q); dentro=v>0; id_=np.arange(n*n).reshape(n,n); a,b,c,d=id_[:-1,:-1].ravel(),id_[:-1,1:].ravel(),id_[1:,1:].ravel(),id_[1:,:-1].ravel(); T=np.concatenate([np.stack([a,b,c],1),np.stack([a,c,d],1)]); k=dentro[T].sum(1); cheio=T[k==3].tolist(); pts=q.tolist(); corte={}
    def em(i,j):
        ch=(min(i,j),max(i,j))
        if ch not in corte: w=v[i]/(v[i]-v[j]); corte[ch]=len(pts); pts.append((q[i]*(1-w)+q[j]*w).tolist())
        return corte[ch]
    for t in T[(k==1)|(k==2)].tolist():
        p=[]
        for i,j in zip(t,t[1:]+t[:1]):
            if dentro[i]: p.append(i)
            if dentro[i]!=dentro[j]: p.append(em(i,j))
        cheio+=[[p[0],p[i],p[i+1]] for i in range(1,len(p)-1)]
    T=np.array(cheio); us,inv=np.unique(T,return_inverse=True); return np.array(pts)[us],inv.reshape(-1,3),us>=n*n
redondo=lambda d,r:1-(1-np.clip(d/r,0,1))**2
pecas=[] # (nome, lugares, triângulos, quadro da pintura, lugar no quadro)
def une(P): _,inv=np.unique(np.round(P,6),axis=0,return_inverse=True); return inv.ravel()
def normais(P,T,inv):
    fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); I=inv[T]; k=inv.max()+1; v=np.stack([sum(np.bincount(I[:,j],fn[:,i],k) for j in range(3)) for i in range(3)],1); v/=np.linalg.norm(v,axis=1)[:,None]+1e-12; return v[inv]
dsil=arvore(tem)
def lamina(nome,m,lado,sobe,fora,dentro):
    """Uma folha solta por cima do corpo: duas faces que se encontram na beirada. lado -1 é a da frente."""
    q,T,_=recorta(m); d=arvore(m)(q); d[_]=0; c=le(corpo,q)*np.sqrt(np.clip(dsil(q)/.05,0,1)); fina=1-ss(c,.05,.3); p=redondo(d,.065)*(.030+.030*fina); y=c+sobe; r=le(dobra,q)*redondo(d,.03)*(lado<0)
    a=np.stack([q[:,0],lado*(y+p+r),q[:,1]],1); b=np.stack([q[:,0],lado*(y-p),q[:,1]],1); pecas.append((nome,a,T if lado<0 else T[:,::-1],fora,q)); pecas.append((nome,b,T[:,::-1] if lado<0 else T,dentro,q))
def bolsa(nome,m):
    """Uma folha lateral: abraça o corpo da frente às costas, e a grossura vai para dentro."""
    q,T,b=recorta(m); d=dsil(q); d[b&(d<.006)]=0; c=np.hypot(le(corpo,q)*np.sqrt(np.clip(d/.05,0,1)),.055*redondo(d,.06)); r=le(dobra,q)*redondo(d,.03)*(le((L!=1)*1.,q)>.5); P=np.concatenate([np.stack([q[:,0],-(c+r),q[:,1]],1),np.stack([q[:,0],c,q[:,1]],1)]); n=len(q); A=np.concatenate([T,T[:,::-1]+n]); inv=une(P); nn=normais(P,A,inv); I=P-nn*(np.minimum(.05,.35*np.r_[c,c])*ss(np.r_[c,c],0,.09))[:,None]; qq=np.r_[q,q]
    pecas.append((nome,P[:n],T,'sob',q)); pecas.append((nome,P[n:],T[:,::-1],'sobcostas',q)); pecas.append((nome,I,A[:,::-1],'dentro',qq))
    e=np.concatenate([A[:,[0,1]],A[:,[1,2]],A[:,[2,0]]]); s=np.sort(inv[e],1); _,i,ct=np.unique(s,axis=0,return_inverse=True,return_counts=True); e=e[ct[i.ravel()]==1]; e=e[inv[e[:,0]]!=inv[e[:,1]]]; u,w=np.unique(e,return_inverse=True); w=w.reshape(-1,2); k=len(u) # a beirada do corte
    pecas.append((nome,np.concatenate([P[u],I[u]]),np.concatenate([np.stack([w[:,1],w[:,0],w[:,0]+k],1),np.stack([w[:,1],w[:,0]+k,w[:,1]+k],1)]),'dentro',np.r_[qq[u],qq[u]]))
sob=(L==1)&(corpo>.13); lamina('frente',L==1,-1,.030,'frente','dentro'); bolsa('esquerda',(L==2)|(sob&(GX<meio))); bolsa('direita',(L==3)|(sob&(GX>=meio)))
cc=costas[...,:3][np.ix_(((g+1)/2*2047).astype(int),((g+1)/2*2047).astype(int))]; laranja=(cc[...,1]>.27)&(cc[...,0]>.7)&(GZ<.60)&(GZ>-.4)&(np.abs(GX)<.5); tras=cresce(borra(laranja,5)>.35,5)|((GZ<-.12)&(np.abs(GX-.02)<.46*np.sqrt(np.clip(1-((GZ+.25)/.66)**2,0,1)))); tras=(borra(tras,6)>.5)&tem&(corpo>.11); tras=enche(ponto(0,-.3),tras); lamina('tras',tras,1,.022,'costas','dentro')
# ---- o miolo: um monte de carvão em brasa
nu,nv=72,40; a,b=np.meshgrid(np.linspace(0,2*np.pi,nu+1),np.linspace(0,1,nv+1)); rr=np.sin(b*np.pi*.5); zc=-.72+.60*np.cos(b*np.pi*.5); gr=.045*np.sin(3*a+1)*np.sin(b*6)+.03*np.sin(7*a+2)*np.sin(b*11+1); gr*=np.sin(b*np.pi); R_=rr*(1+gr*1.2); P=np.stack([(.62*R_*np.cos(a)).ravel(),(.50*R_*np.sin(a)).ravel(),(zc+gr*.8).ravel()],1); i=np.arange((nu+1)*(nv+1)).reshape(nv+1,nu+1); a_,b_,c_,d_=i[:-1,:-1].ravel(),i[1:,:-1].ravel(),i[1:,1:].ravel(),i[:-1,1:].ravel(); pecas.append(('miolo',P,np.concatenate([np.stack([a_[nu:],b_[nu:],d_[nu:]],1),np.stack([d_,b_,c_],1)]),'brasa',np.stack([(rr*np.cos(a)).ravel()*.9,(rr*np.sin(a)).ravel()*.9],1)))
# ---- pintura: seis quadros lado a lado
Q=1600; qs=np.linspace(-1,1,Q); QX,QZ=np.meshgrid(qs,qs); plano=np.stack([QX,QZ],-1).reshape(-1,2); pega=lambda im:im[np.ix_(((qs+1)/2*2047).round().astype(int),((qs+1)/2*2047).round().astype(int))]
def espalha(c,m,voltas):
    """A tinta passa da beirada, para a costura não mostrar o fundo."""
    c,m=c*m[...,None],m.copy()
    for _ in range(voltas):
        s=sum(np.roll(c,k,ax) for ax in(0,1) for k in(1,-1)); n=sum(np.roll(m*1.,k,ax) for ax in(0,1) for k in(1,-1)); b=~m&(n>0); c[b]=s[b]/n[b][:,None]; m|=b
    return c
fr,co=pega(frente),pega(costas); mf,mc=fr[...,3]>.98,co[...,3]>.98; rot=L[np.ix_(((qs+1)/2*(N-1)).round().astype(int),((qs+1)/2*(N-1)).round().astype(int))]; rt=cresce(tras,3)[np.ix_(((qs+1)/2*(N-1)).round().astype(int),((qs+1)/2*(N-1)).round().astype(int))]
def cobre(c,m,tapa):
    """Pinta o que ficava embaixo de outra folha com o vermelho vivo das vizinhas."""
    bom=m&~tapa&(c[...,0]>.62); w=bom*1.; s=45; n=borra(w,s); cheio=np.stack([borra(c[...,i]*w,s) for i in range(3)],-1)/np.maximum(n,1e-9)[...,None]; medio=c[bom].mean(0); cheio=mistura(np.tile(medio,(Q*Q,1)),cheio.reshape(-1,3),ss(n.ravel(),1e-4,2e-2)).reshape(Q,Q,3); t=borra(cresce(tapa,1),1.5)[...,None]; return c*(1-t)+cheio*.92*t
quadro={'frente':espalha(fr[...,:3],mf,14),'costas':espalha(co[...,:3],mc,14),'sob':cobre(espalha(fr[...,:3],mf,14),mf,rot==1),'sobcostas':cobre(espalha(co[...,:3],mc,14),mc,rt)}
nerv=np.zeros(Q*Q); x,z=plano.T; cx=np.interp(z,ZS,[0]*9+[-.005,-.02,-.10,-.2,-.25]); t=np.abs(x-cx); nerv=np.maximum(1-ss(t,.008,.022),(1-ss(np.abs(((z-t*.9)*9)%1-.5),.03,.10))*(1-ss(t,.25,.5))*.55); quente=ss(z,-.55,.30)
d_=mistura(np.tile([.20,.022,.020],(Q*Q,1)),(.80,.13,.04),quente); d_=mistura(d_,(1.,.50,.10),ss(z,-.05,.42)*.75); d_=mistura(d_,(1.,.62,.16),nerv*.55*quente); alto=ss(z,.30,.44); quadro['dentro']=mistura(d_,quadro['costas'].reshape(-1,3),alto).reshape(Q,Q,3)
rng=np.random.default_rng(5); sem=rng.uniform(-1,1,(75,2)); dd=np.full(len(plano),9.); d2=dd.copy(); torto=plano+.03*np.stack([np.sin(z*23),np.cos(x*19)],1)
for s_ in sem: q=np.hypot(*(torto-s_).T); d2=np.minimum(d2,np.maximum(dd,q)); dd=np.minimum(dd,q)
racha=1-ss(d2-dd,.010,.045); centro=1-ss(np.hypot(x,z),.15,.95); b_=mistura(np.tile([.085,.045,.045],(Q*Q,1)),(.30,.06,.03),centro); b_=mistura(b_,(.95,.24,.03),racha*(.45+.55*centro)); b_=mistura(b_,(1.,.80,.25),(1-ss(d2-dd,.004,.016))*centro); quadro['brasa']=b_.reshape(Q,Q,3)
ordem=['frente','costas','sob','sobcostas','dentro','brasa']; A=np.concatenate([np.concatenate([quadro[k] for k in ordem[:3]],1),np.concatenate([quadro[k] for k in ordem[3:]],1)],0); im=bpy.data.images.new('pintura',Q*3,Q*2); im.pixels.foreach_set(np.concatenate([np.clip(A,0,1),np.ones(A.shape[:2]+(1,))],2).astype(np.float32).ravel()); im.filepath_raw=X+'pintura.jpg'; im.file_format='JPEG'; im.save(filepath=X+'pintura.jpg',quality=94)
# ---- junta tudo
V,Nn,U,F_,G,inv=[],[],[],[],[],[]; n=0; nomes=['frente','esquerda','direita','tras','miolo']
for nome in nomes:
    meu=[p for p in pecas if p[0]==nome]; P=np.concatenate([p[1] for p in meu]); o=np.cumsum([0]+[len(p[1]) for p in meu]); T=np.concatenate([p[2]+a for p,a in zip(meu,o)]); i=une(P); T=T[(i[T[:,0]]!=i[T[:,1]])&(i[T[:,1]]!=i[T[:,2]])&(i[T[:,0]]!=i[T[:,2]])]; V.append(P); Nn.append(normais(P,T,i)); F_.append(T+n); inv.append(i+(inv[-1].max()+1 if inv else 0)); G.append(np.full(len(P),nomes.index(nome))); n+=len(P)
    for _,_,_,k,q in meu: j=ordem.index(k); U.append(np.stack([((q[:,0]+1)/2*(Q-1)+.5+Q*(j%3))/(3*Q),((q[:,1]+1)/2*(Q-1)+.5+Q*(j//3))/(2*Q)],1))
V,Nn,U,F_,G,inv=[np.concatenate(a) for a in(V,Nn,U,F_,G,inv)]; np.savez(X+'partes.npz',V=V,Nn=Nn,U=U,F=F_,G=G,inv=inv,corpo=corpo); print('pontos',len(V),'triangulos',len(F_),'tamanho',V.min(0).round(2),V.max(0).round(2))
if '--foto' in sys.argv:
    me=bpy.data.meshes.new('novo'); me.from_pydata(V.tolist(),[],F_.tolist()); uv=me.uv_layers.new(); uv.data.foreach_set('uv',U[F_.ravel()].astype(np.float32).ravel()); me.normals_split_custom_set_from_vertices(Nn.tolist()); ob=bpy.data.objects.new('novo',me); bpy.context.collection.objects.link(ob); me.materials.append(M.material); M.no.image=im; M.objeto.hide_render=True; bpy.context.scene.render.film_transparent=False
    M.fotografar(X,[('a',0,0),('b',-30,20),('c',30,20),('d',-60,15),('e',180,10),('f',-20,50)],2.1); sc=bpy.context.scene; sc.display.shading.light='STUDIO'; sc.display.shading.color_type='SINGLE'
    for nome,az in(('g',-30),('h',-75),('i',150)): r=math.radians(az); dd=Vector((math.sin(r),-math.cos(r),.3)).normalized(); sc.camera.location=dd*5; sc.camera.rotation_euler=(-dd).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=X+nome+'.png'; bpy.ops.render.render(write_still=True)
