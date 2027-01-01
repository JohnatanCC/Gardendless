"""Corrige o modelo do Meshy da Gelevilha sem mudar o jeito dela: cabeça, cristais, folhas e cores são os do
original.

Os olhos e as pintas da cabeça eram relevo; aqui ficam planos, só na pintura. As bolinhas soltas dentro da boca
saem. O brilho dos olhos sai da pintura, porque o jogo desenha um que acompanha o olhar. Por cima de tudo vai uma
sombra leve de volume.

    blender -b -P corrigir.py -- <original.glb> <pasta de trabalho> [--foto]
"""
import os,sys,json; sys.dont_write_bytecode=True; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from pintura import *
ARG=[a for a in sys.argv[sys.argv.index('--')+1:] if a[:2]!='--']; ENTRADA,X=ARG[0],ARG[1]+'/'; M=Modelo(ENTRADA); W,cor=M.W.copy(),M.cor; k=M.k; x,y,z=W.T
C0=np.array([0,-.12,.085])
# ---- a boca: o plano da beirada do tubo
lip=(y<-.60)&(np.hypot(x,z+.056)<.34); ang=((np.arctan2(z+.056,x)+np.pi)/(2*np.pi)*48).astype(int)%48; topo=[]
for i in range(48):
    m=np.where(lip&(ang==i))[0]; topo.append(W[m[np.argmin(y[m])]])
topo=np.array(topo); BOCA=topo.mean(0); DIR=np.linalg.svd(topo-BOCA)[2][2]; DIR*=-np.sign(DIR[1]); RAIO=np.linalg.norm(topo-BOCA,axis=1).mean(); print('boca',BOCA.round(3),DIR.round(3),'raio',RAIO.round(3))
q=W-BOCA; fora=q@DIR; tubo=np.linalg.norm(q-fora[:,None]*DIR,axis=1)
escuro=cor.max(1)<.13; perto=lambda p,m:np.where(m)[0][np.argmin(((W[m]-p)**2).sum(1))]
olhos_=[M.ligado(perto(p,escuro),cor.max(1)<.42) for p in((-.356,-.527,.315),(-.065,-.641,.412))]; print('olhos',[int(o.sum()) for o in olhos_],[(W[o].min(0).round(3).tolist(),W[o].max(0).round(3).tolist()) for o in olhos_])
# ---- a cabeça lisa: a distância do centro como função da direção
def termos(p):
    a,b,c=(p/np.linalg.norm(p,axis=1)[:,None]).T; return np.stack([a**i*b**j*c**(g-i-j) for g in range(6) for i in range(g+1) for j in range(g+1-i)],1)
rel=W-C0; R=np.linalg.norm(rel,axis=1); T_=termos(rel); casca=(R<.56)&(R>.38)&(z>-.28)&~((tubo<.40)&(y<-.38))&(y<.22)
for lim in(.05,.03,.015,.008,.008):
    i=np.where(casca)[0]; i=i[::max(1,len(i)//30000)]; A=T_[i]; coef=np.linalg.solve(A.T@A+np.eye(A.shape[1])*len(i)*1e-7,A.T@R[i]); h=R-T_@coef; casca&=np.abs(h)<lim
print('cabeca',casca.sum(),'desvio',np.abs(h[casca]).mean().round(4))
def membrana(livre,v):
    """Em `livre`, troca `v` pelo que passa mais liso entre os pontos presos em volta."""
    e=M.e[livre[M.e].any(1)]; g=np.bincount(e.ravel(),minlength=k)[:,None].astype(float); v=v.reshape(k,-1).copy(); L=livre[:,None]
    viz=lambda u:np.stack([np.bincount(e[:,0],u[e[:,1],j],k)+np.bincount(e[:,1],u[e[:,0],j],k) for j in range(u.shape[1])],1); A=lambda u:(g*u-viz(u*L))*L
    for j in range(v.shape[1]): v[livre,j]=v[~livre&(M.media(livre*1.)>0),j].mean()
    res=(viz(v)-g*v)*L; d=res.copy(); rr=(res*res).sum(0)
    for _ in range(1500):
        q=A(d); al=rr/np.maximum((d*q).sum(0),1e-30); v+=al*d; res-=al*q; n=(res*res).sum(0)
        if (n<1e-13).all(): break
        d=res+n/np.maximum(rr,1e-30)*d; rr=n
    return v
# ---- olhos: plano, elipse e brilho de cada um
olhos=[]
for o,livre in zip(olhos_,(lambda p:p[:,1]>-9,lambda p:p[:,1]>-.02)): # no do meio o tubo tapa um canto: a elipse vem da parte de cima
    c=W[o].mean(0); n=c-C0; n/=np.linalg.norm(n); d=np.cross([0,0,1],n); d/=np.linalg.norm(d); u=np.cross(n,d); p=(W[o]-c)@np.stack([d,u],1); an=np.arctan2(p[:,1],p[:,0]); b=[]
    for t in np.arange(-np.pi,np.pi-.13,.13):
        a=np.where((an>=t)&(an<t+.13))[0]
        if len(a): b.append(p[a[np.argmax((p[a]**2).sum(1))]])
    b=np.array(b); b=b[livre(b)]; s=np.linalg.lstsq(np.c_[b[:,0]**2,b[:,0]*b[:,1],b[:,1]**2,b],np.ones(len(b)),rcond=None)[0]; Q=np.array([[s[0],s[1]/2],[s[1]/2,s[2]]]); m_=-np.linalg.solve(Q,s[3:])/2; v,E=np.linalg.eigh(Q/(1+m_@Q@m_)); r=1/np.sqrt(v); alto=int(abs(E[1,1])>=abs(E[1,0])); e1=E[:,alto]*np.sign(E[1,alto]); print('elipse',m_.round(3),r.round(3),'em pe',e1.round(3))
    olhos.append(dict(c=c+m_[0]*d+m_[1]*u,n=n,dir=d,up=u,r=(float(r[1-alto]),float(r[alto])),t=float(np.arctan2(e1[0],e1[1]))))
def elipse(o,p):
    d=p-o['c']; a,b=d@o['dir'],d@o['up']; s_,c_=np.sin(o['t']),np.cos(o['t']); return np.where(np.abs(d@o['n'])<.13,np.hypot((a*c_-b*s_)/o['r'][0],(a*s_+b*c_)/o['r'][1]),9.),(a*s_+b*c_)/o['r'][1]
# ---- olhos e pintas no nível da pele em volta
livre=(np.abs(h)>.0035)&(tubo>.40)&(y<.15)&(z>-.25)&(R<.56)
for _ in range(5): livre=M.media(livre*1.)>.01
for o in olhos: livre|=(elipse(o,W)[0]<1.2)&(tubo>.25)
h2=membrana(livre,h)[:,0]; print('alisados',livre.sum()); W=W+rel/R[:,None]*(h2-h)[:,None]
for i in range(80): W=np.where(livre[:,None],W+(.6 if i%2==0 else -.59)*(np.stack([M.media(W[:,j]) for j in range(3)],1)-W),W)
for o in olhos: p=W[np.argsort(((W-o['c'])**2).sum(1))[:30]]; o['c']=o['c']+((p-o['c'])@o['n']).mean()*o['n']
# ---- o fundo da boca: uma cavidade lisa, sem as bolinhas
dentro=M.ligado(np.where((tubo<.05)&(fora<-.10)&(fora>-.6))[0][:1],(tubo<.16)&(fora<-.10)&(fora>-.6)); D=membrana(dentro,W); qd=D-BOCA; fd=qd@DIR; rd=np.linalg.norm(qd-fd[:,None]*DIR,axis=1); r0=np.percentile(rd[dentro],99.5); D=D-DIR*(.20*(1-np.clip(rd/r0,0,1)**5))[:,None]; W=np.where(dentro[:,None],D,W); print('dentro da boca',dentro.sum(),'raio',r0.round(3)); M.W=W; M.normais(); tubo=np.linalg.norm((W-BOCA)-((W-BOCA)@DIR)[:,None]*DIR,axis=1)
# ---- pintura
som=M.sombra(); tem,at=M.pixels(M.vn,som,dentro*1.); p,(nx,ny,nz),oc,den=at[:,:3],at[:,3:6].T,at[:,6],at[:,7]; fu=-((p-BOCA)@DIR); rr=np.linalg.norm(p-BOCA+fu[:,None]*DIR,axis=1); c=M.P[tem].astype(float); novo=c.copy()
goela=((rr<.155)&(fu>.03)&(fu<.5)&(nz*0==0)&((c[:,1]<.5)|(den>.3))); novo[goela]=mistura(np.tile([.045,.36,.52],(goela.sum(),1)),[.012,.045,.075],ss(fu[goela],.07,.20))
goela|=den>.5; no=np.zeros(len(p),bool); pele=np.array([.285,.62,.86])
for o in olhos:
    l,v=elipse(o,p); an=(l>=1.0)&(l<1.12)&(c.max(1)<.6)&(rr>.285); novo[an]=pele; m=(l<1.03)&((rr>.30)|((rr>.25)&(c.max(1)<.45))); no|=m; tinta=mistura(np.tile([.012,.020,.026],(m.sum(),1)),[.040,.235,.33],ss(-v[m],.15,1.05)); b=ss(l[m],.985,1.03)[:,None]; novo[m]=tinta*(1-b)+novo[m]*b
luz=.80*nz-.42*ny; s_=.55*(1-ss(luz,-.85,.35)); s_=np.maximum(s_,.8*ss(oc,.16,.62)); s_[goela|no]=0; novo=novo*(1-s_[:,None]*(1-np.array([.50,.62,.72]))); novo=np.clip(novo*(1+(.06*ss(luz,.45,.95)*~(goela|no))[:,None]),0,1)
M.salvar(X,tem,novo)
json.dump([dict(c=o['c'].tolist(),dir=o['dir'].tolist(),up=o['up'].tolist(),r=o['r'],t=o['t']) for o in olhos],open(X+'olhos.json','w')); rel=W-C0; R=np.linalg.norm(rel,axis=1); np.savez(X+'pecas.npz',h=(R-termos(rel)@coef),tubo=tubo,fora=fora,boca=BOCA,dir=DIR,cor=cor)
if '--foto' in sys.argv:
    me=bpy.data.meshes.new('n'); me.from_pydata(W[M.inv].tolist(),[],M.F.tolist()); me.uv_layers.new().data.foreach_set('uv',M.U[M.F.ravel()].astype(np.float32).ravel()); me.normals_split_custom_set_from_vertices(M.vn[M.inv].tolist()); me.materials.append(M.material); bpy.data.objects.remove(M.objeto); bpy.context.scene.collection.objects.link(bpy.data.objects.new('n',me)); M.fotografar(X,[('a',0,5),('b',-45,8),('c',-62,20)],2.0); sc=bpy.context.scene; sc.display.shading.light='STUDIO'; sc.display.shading.color_type='SINGLE'; cam=sc.camera; cam.data.ortho_scale=1.3
    for nome,az,el in(('d',0,5),('e',-45,8),('f',-62,20)): r,l=math.radians(az),math.radians(el); d=Vector((math.sin(r)*math.cos(l),-math.cos(r)*math.cos(l),math.sin(l))); cam.location=Vector((0,-.1,.25))+d*5; cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=X+nome+'.png'; bpy.ops.render.render(write_still=True)
    I=[np.array(bpy.data.images.load(X+a+'.png').pixels[:]).reshape(700,700,4) for a in'abcdef']; A=np.vstack([np.hstack(I[3:]),np.hstack(I[:3])]); f=bpy.data.images.new('f',2100,1400); f.pixels=A.astype(np.float32).ravel(); f.filepath_raw=X+'folha.png'; f.file_format='PNG'; f.save()
