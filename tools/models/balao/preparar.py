"""Prepara o zumbi do balão a partir do original do Meshy. A inclinação do corpo é proposital e fica como veio.

- Uma das pernas veio como um terceiro braço, com o cinto na coxa. Ela sai, e o quadril, o cinto e as duas pernas são
  refeitos com a perna boa como molde.
- O rosto do balão veio cavado. O balão vira uma esfera lisa, com o mesmo desenho pintado.
- A mão de trás perde as manchas azuis. A cabeça e o antebraço da frente viram peças soltas.

    blender -b -P preparar.py -- <original.glb> <pasta de trabalho>"""
import os,sys; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','zumbi'))
from corpo import *
C=Corpo(*sys.argv[sys.argv.index('--')+1:][:2],giro=40,escala=1.05,base=(.07,.17,-.952),tintas={}); M=C.M; W,cor=C.W,C.cor; x,y,z=W.T; r,g,b=cor.T; k=len(W); S=M.S; R=C.R
gira=lambda p:np.asarray(p,float)@R.T

# ---- balão: a esfera que melhor passa pela borracha, e o desenho como se vê de fora
CE=np.array([.0032,.1328,.4382]); RA=.4782; ce=gira(CE); d=np.linalg.norm(W-ce,axis=1); corda=(g>.3)&(r>.45)&(r<.9)&(r-b>.25)
helice=(g>.3)&(r-b>.2); balao=(d<RA+.035)&(z>.0)&~(helice&(z<.27))|(d<RA+.014)&(z>-.06)&(g<.3)&(r>.6); balao&=~((y<-.24)&(z<.27)&(d>RA+.004)) # a hélice do boné passa rente; print('balao',balao.sum())
arv=BVHTree.FromPolygons(M.W.tolist(),M.T.tolist()); N=560; LIM=math.radians(95); frente=np.array([-.12,-1.,-.02]); frente/=np.linalg.norm(frente); dx=np.cross((0,0,1.),frente); dx/=np.linalg.norm(dx); dy=np.cross(frente,dx); foto=np.full((N,N,3),np.nan)
for j in range(N):
    for i in range(N):
        u,v=(i+.5)/N*2-1,(j+.5)/N*2-1; t=math.hypot(u,v)
        if t>1: continue
        di=frente*math.cos(t*LIM)+(u*dx+v*dy)/(t+1e-9)*math.sin(t*LIM); loc,_,f,_=arv.ray_cast((CE+di*(RA+.03)).tolist(),(-di).tolist(),.3)
        if loc is None or not balao[M.T[f]].all(): continue
        a,b_,c=M.W[M.T[f]]; w=np.linalg.lstsq(np.c_[b_-a,c-a],np.array(loc)-a,rcond=None)[0]; q=M.U[M.F[f]]; q=q[0]*(1-w.sum())+q[1]*w[0]+q[2]*w[1]; px,py=np.clip((q*S).astype(int),0,S-1); foto[j,i]=M.P[py,px]

# ---- pintura nova: o corpo em um canto, o rosto do balão no outro
LB=1472; LD=S-LB; velha=M.P.copy(); esc=LB/S; g_=(np.arange(LB)+.5)/esc-.5; i0=np.clip(np.floor(g_).astype(int),0,S-2); f_=(g_-i0)[:,None]
linhas=velha[i0]*(1-f_[...,None])+velha[i0+1]*f_[...,None]; pequena=linhas[:,i0]*(1-f_[None])+linhas[:,i0+1]*f_[None]; VERM=np.array([.86,.10,.115]); M.P=np.zeros_like(velha); M.P[:LB,:LB]=pequena; M.U=M.U*esc
def suave(m,n):
    for _ in range(n): m=(np.roll(m,1,0)+np.roll(m,-1,0)+np.roll(m,1,1)+np.roll(m,-1,1)+4*m)/8
    return m
vazio=np.isnan(foto[...,0]); foto[vazio]=VERM; preto=suave((foto.max(2)<.40)*1.,3); branco=suave((foto[...,1]>.42)*1.,3)
def amplia(m): q=np.clip((np.arange(LD)+.5)/LD*N-.5,0,N-1.001); a=q.astype(int); t=q-a; m=m[a]*(1-t[:,None])+m[a+1]*t[:,None]; return m[:,a]*(1-t)+m[:,a+1]*t
disco=np.ones((LD,LD,3))*VERM
for m,c in((branco,(.93,.92,.90)),(preto,(.075,.03,.04))): w=ss(amplia(m),.38,.62)[...,None]; disco=disco*(1-w)+np.array(c)*w
M.P[:LD,LB:]=disco
for i,(nome,c) in enumerate({**TINTAS,'verm':VERM,'jeans':(.055,.195,.315),'cinto':(.45,.235,.06),'fio':(.22,.10,.03),'corda':(.72,.45,.17),'metal':(.93,.93,.92)}.items()): X0=LB+20+(i%4)*130; Y0=LD+40+(i//4)*130; M.P[Y0:Y0+110,X0:X0+110]=c; C.lugar[nome]=((X0+55)/S,(Y0+55)/S); C.raio[nome]=30/S

# ---- perna que virou braço: sai tudo o que nasce da barra da camisa
camisa=(cor.max(1)-cor.min(1)<.16)&(g<r+.012)&(cor.max(1)>.30)&(cor.max(1)<.80)&(z>-.72)&(z<-.02); zona=(y>.02)&(z<-.17)&(x>-.12)|(z<-.50)&(y>-.08); extra=C.acha((.1,.2,-.93),zona&~camisa&~(corda&(z>-.42)&(y<.115)&(x<.3)))
azul=(b>r+.07)&(b>g+.02); sobra=(x>.19)&(y>-.02)&(z<-.42)|(z<-.30)&(y>.27)&(z>-.42); extra|=sobra&~camisa
perna=extra&(z<-.425); perna=C.acha((.1,.2,-.93),perna&~((x>.215)&(z>-.72))); resto=~(balao|extra); extra|=resto&~C.acha((-.10,.0,-.25),resto); print('extra',extra.sum(),'perna',perna.sum(),W[perna].min(0).round(3),W[perna].max(0).round(3))

# ---- peças
pele=~camisa&~balao&~extra; cabeca=C.acha((.0,-.5,-.2),pele&(y<-.08)&(z>-.56)); maoE=C.acha((.38,-.35,-.80),pele&(z<-.47)&(x>.12)&(y<.1)); maoD=C.acha((.1,-.45,-.85),pele&(z<-.58)&(y<.02)&~maoE)
for n,m in(('cabeca',cabeca),('maoE',maoE),('maoD',maoD)): print(n,m.sum(),W[m].min(0).round(2),W[m].max(0).round(2))
C.separa(cabeca,1); C.separa(maoE,2); C.migalhas(1,(.0,-.5,-.2),0); C.migalhas(2,(.38,-.35,-.80),0); v=C.partes.copy(); v[maoD&(v==0)]=3; v[extra]=4; v[perna]=5; v[balao]=6; C.mapa(v,'pecas')
# manchas azuis da mão de trás
tem,q=M.pixels(maoD[:,None]*1.); p=M.P[tem]; m=(q[:,3]>.5)*ss(p[:,2]-p[:,1],-.03,.03); PELE=np.array([.40,.56,.50]); lum=p.mean(1)/.42; M.P[tem]=p*(1-m[:,None])+PELE*np.clip(lum,.55,1.15)[:,None]*m[:,None]; print('manchas',int((m>.5).sum()))
FP,TP=M.F.copy(),M.T.copy(); fica=~(balao|extra)[M.T].any(1); M.F,M.T=M.F[fica],M.T[fica]

# ---- ossos
G=-.952; XE,XD=.172,-.034; J={'raiz':(None,(.07,.17,G)),'quadril':('raiz',(.07,.20,-.33)),'tronco':('quadril',(.07,.17,-.30)),'cabeca':('tronco',(.03,-.14,-.30)),'queixo':('cabeca',(.06,-.30,-.36)),'balao':('tronco',tuple(ce-(0,0,RA+.01))),
'bracoE':('tronco',(.20,-.12,-.29)),'antebracoE':('bracoE',(.25,-.24,-.52)),'bracoD':('tronco',(-.12,-.12,-.33)),'antebracoD':('bracoD',(-.02,-.30,-.62)),
'coxaE':('quadril',(XE,.18,-.40)),'canelaE':('coxaE',(XE,.17,-.61)),'peE':('canelaE',(XE,.20,-.84)),'coxaD':('quadril',(XD,.18,-.40)),'canelaD':('coxaD',(XD,.17,-.61)),'peD':('canelaD',(XD,.20,-.84))}
C.corta(); x,y,z=C.PW.T; N_={o:i for i,o in enumerate(J)}; w=np.zeros((C.k,len(J))); corpo=C.pp==0; r,g,b=C.CW.T
def poe(m,**p): w[m]=0; [w.__setitem__((m,N_[o]),v[m] if np.ndim(v) else v) for o,v in p.items()]
poe(corpo,tronco=1); frenteb=(1-ss(y,-.12,-.04))
tE=frenteb*ss(x,.12,.20)*(1-ss(z,-.34,-.26)); poe(corpo&(x>.10)&(y<0),tronco=1-tE,bracoE=tE)
tD=frenteb*np.maximum(ss(-x,.06,.13),1-ss(z,-.56,-.48))*(1-ss(z,-.38,-.30)); poe(corpo&(x<=.10)&(y<0),tronco=1-tD,bracoD=tD)
mD=corpo&(z<-.60)&(y<.05); t=1-ss(z,-.68,-.60); poe(mD,bracoD=1-t,antebracoD=t); poe(C.pp==2,antebracoE=1)
q=(1-ss(z,-.42,-.34))*ss(-y,.18,.32); poe(C.pp==1,cabeca=1-q,queixo=q)
C.tampa(1,'cabeca',(0,.03,-.01),('carne','pele')); C.tampa(2,'antebracoE',(0,.02,.02),('carne','pele'))
for l in C.bordas(0):
    p=C.PW[l]; c=p.mean(0); largo=np.linalg.norm(p-c,axis=1).mean(); print('buraco',len(l),c.round(3),largo.round(3))
    if c[2]>-.12 and c[1]>-.05: C.fecha(p,(0,0,.005),'tronco','corda')
    elif c[1]>.03: continue # barra da camisa: o quadril entra por ela
    elif c[0]>.12 and c[2]<-.4 and len(l)>100: C.fecha(p,(-.01,.02,.05),'bracoE','carne'); C.toco(c+(-.01,.02,.05),c+(.012,-.010,-.028),.016,'bracoE')
    elif largo>.04: C.fecha(p,(0,.05,0),'tronco','carne'); C.toco(c+(0,.05,0),c+(0,-.09,.02),.04,'tronco')
    else: C.fecha(p,(0,0,0),'tronco','pele')
C.pesos(J,w,14)
def liso(ps,fs): n=np.zeros_like(ps); fn=np.cross(ps[fs[:,1]]-ps[fs[:,0]],ps[fs[:,2]]-ps[fs[:,0]]); [np.add.at(n,fs[:,j],fn) for j in range(3)]; return n/(np.linalg.norm(n,axis=1)[:,None]+1e-12)
def novo(ps,ns,uv,fs,peso): C.pontos.append(ps); C.normais.append(ns); C.uv.append(uv); C.faces.append(fs+C.n); C.extra.append((len(ps),peso)); C.n+=len(ps)

# ---- pernas: a boa, copiada para os dois lados e um pouco virada para o rumo do passo
fp=perna[TP].all(1); F1=FP[fp]; usa,F1=np.unique(F1,return_inverse=True); F1=F1.reshape(-1,3); P1=W[M.inv[usa]]; N1=C.vn[M.inv[usa]]; eixo=np.array([.135,.17,0]); a=math.radians(-20); Q=np.array([[math.cos(a),-math.sin(a),0],[math.sin(a),math.cos(a),0],[0,0,1]]); P1=(P1-eixo)@Q.T; N1=N1@Q.T
topo=P1[P1[:,2]>-.45]; print('topo da perna',topo.mean(0).round(3),np.abs(topo[:,:2]-topo[:,:2].mean(0)).max(0).round(3)); P1[:,:2]-=topo[:,:2].mean(0)*ss(P1[:,2],-.75,-.45)[:,None]
for lado,cx in(('E',XE),('D',XD)):
    ps=P1+(cx,.18,0)+np.array([1e-4,0,0]); zz=ps[:,2]; c=1-ss(zz,-.68,-.55); pe=1-ss(zz,-.865,-.80); w1=np.zeros((len(ps),len(J))); w1[:,N_['coxa'+lado]]=1-c; w1[:,N_['canela'+lado]]=c*(1-pe); w1[:,N_['pe'+lado]]=c*pe; novo(ps,N1,M.U[usa],F1,w1)

# ---- quadril: uma peça só, lisa, que entra pela barra da camisa e desce até o topo das pernas
bpy.ops.object.select_all(action='DESELECT'); ob=[]
def bola(c,raios,rot=(0,0,0)): bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=32,location=c,rotation=rot); o=bpy.context.object; o.scale=raios; ob.append(o)
bola((.069,.165,-.305),(.150,.135,.112),(math.radians(-25),0,0))
for cx in(XE,XD):
    for t in np.linspace(0,1,14): bola((cx*(.55+.45*min(1,t*1.6))+.069*(.45-.45*min(1,t*1.6)),.18,-.33-.125*t),(.066-.008*t,)*2+(.055,))
for o in ob: o.select_set(True)
bpy.ops.object.join(); o=bpy.context.object; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); m_=o.modifiers.new('r','REMESH'); m_.mode='VOXEL'; m_.voxel_size=.0055; m_=o.modifiers.new('s','SMOOTH'); m_.factor=.5; m_.iterations=14; m_=o.modifiers.new('t','TRIANGULATE'); me=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); ps=np.array([v.co[:] for v in me.vertices]); fs=np.array([p.vertices[:] for p in me.polygons]); ns=liso(ps,fs)
# cinto: uma faixa em volta da cintura, no mesmo rumo da barra da camisa
rumo=np.array([.12,.80,-.59]); rumo/=np.linalg.norm(rumo); meio=np.array([.069,.205,-.312])-.012*rumo; h=(ps-meio)@rumo; A,B=-.022,.022
for lim in(A,B): i=np.abs(h-lim)<.0032; ps[i]+=(lim-h[i])[:,None]*rumo
h=(ps-meio)@rumo; faixa=(h>A-1e-6)&(h<B+1e-6); hf=h[fs]; dentro=(hf>A-1e-6).all(1)&(hf<B+1e-6).all(1); alto=ps+ns*.009
cz=ps[:,2]; tq=1-ss(cz,-.44,-.36); esq=ss(ps[:,0],.045,.093); w1=np.zeros((len(ps),len(J))); w1[:,N_['quadril']]=1-tq; w1[:,N_['coxaE']]=tq*esq; w1[:,N_['coxaD']]=tq*(1-esq)
uvc=lambda t,n:np.repeat(np.array(C.lugar[t])[None],n,0)
novo(ps,ns,uvc('jeans',len(ps)),fs,w1); us,f2=np.unique(fs[dentro],return_inverse=True); f2=f2.reshape(-1,3); novo(alto[us],ns[us],uvc('cinto',len(us)),f2,w1[us])
t2=fs[dentro]; ar=np.concatenate([t2[:,:2],t2[:,1:],t2[:,[2,0]]]); ch=ar[:,0].astype(np.int64)*len(ps)+ar[:,1]; ar=ar[~np.isin(ch,ar[:,1].astype(np.int64)*len(ps)+ar[:,0])]; n=len(ar); q=np.vstack([alto[ar[:,0]],alto[ar[:,1]],ps[ar[:,0]],ps[ar[:,1]]]); i=np.arange(n); f3=np.vstack([np.stack([i,i+2*n,i+n],1),np.stack([i+n,i+2*n,i+3*n],1)]); novo(q,liso(q,f3),uvc('fio',4*n),f3,np.vstack([w1[ar[:,0]],w1[ar[:,1]]]*2)); fv=np.array([.75,-.42,-.50]); fv-=rumo*(fv@rumo); fv/=np.linalg.norm(fv); lt=np.cross(rumo,fv); i=np.argmax((ps-meio)@fv-3*np.abs((ps-meio)@lt)-3*np.abs(h)); c=ps[i]
for la,al,fo,ti in((.034,.030,.016,'metal'),(.019,.015,.020,'fio')):
    cx_=np.array([[sx*la,sy*al,sz*fo] for sx in(-1,1) for sy in(-1,1) for sz in(-.6,1)]); q=c+cx_@np.stack([lt,rumo,fv]); f4=np.array([(0,1,3),(0,3,2),(4,6,7),(4,7,5),(0,4,5),(0,5,1),(2,3,7),(2,7,6),(1,5,7),(1,7,3),(0,2,6),(0,6,4)]); q=q[f4].reshape(-1,3); f4=np.arange(36).reshape(-1,3); nn=liso(q,f4)
    if (nn[24]@fv)<0: f4=f4[:,::-1]; nn=-nn
    novo(q,nn,uvc(ti,36),f4,'quadril')
print('quadril',len(ps),'cinto',dentro.sum(),'borda',n)

# ---- balão novo
fr,ex,ey=gira(frente),gira(dx),gira(dy); GT=np.radians(np.r_[np.arange(0,95,6.35)[:15],95.]); GS=44; ps,uv=[],[]
def anel(t,pinta):
    for i in range(GS): a=2*np.pi*i/GS; h=ex*math.cos(a)+ey*math.sin(a); ps.append(fr*math.cos(t)+h*math.sin(t)); q=t/LIM*.992; uv.append(((LB+LD/2+math.cos(a)*q*LD/2)/S,(LD/2+math.sin(a)*q*LD/2)/S) if pinta else C.lugar['verm'])
aneis=[(t,True) for t in GT]+[(math.radians(95),False)]+[(t,False) for t in np.radians(np.linspace(102,180,11))]
for t,p in aneis: anel(max(t,1e-4),p)
fs=[]
for j in range(len(aneis)-1):
    if j==len(GT)-1: continue
    for i in range(GS): a,b_=j*GS+i,j*GS+(i+1)%GS; fs+=[(a,b_,a+GS),(b_,b_+GS,a+GS)]
fs=np.array(fs); n=np.array(ps); pt=ce+n*RA; 
if (np.cross(pt[fs[200,1]]-pt[fs[200,0]],pt[fs[200,2]]-pt[fs[200,0]])*n[fs[200,0]]).sum()<0: fs=fs[:,::-1]
fs=fs[np.linalg.norm(np.cross(pt[fs[:,1]]-pt[fs[:,0]],pt[fs[:,2]]-pt[fs[:,0]]),axis=1)>1e-7]; novo(pt,n,np.array(uv),fs,'balao')
C.grava(); print('centro do balao',C.jogo(ce).round(3),'raio',round(RA*1.05,3)); print('mao',C.jogo((.25,-.24,-.52)).round(3))
