"""Corrige o modelo do Meshy do Cacto sem mudar o jeito dele: silhueta, braços, espinhos, flor, rosto e cores são
os do original.

Os gomos vieram cavados no corpo. Os sulcos são preenchidos e viram uma linha pintada, como no desenho. A flor e
as pedras, que eram de uma cor só, ganham a sombra das dobras e das faces. Os olhos, que ficavam no fundo de um vão, passam
para uma pele lisa. As íris borradas saem, porque o jogo
desenha as que acompanham o olhar, e somem os respingos de tinta: laranja nas pétalas e branco na faixa dos olhos.

    blender -b -P corrigir.py -- <original.glb> <pasta de trabalho> [--foto]
"""
import os,sys,json; sys.dont_write_bytecode=True; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from pintura import *
ARG=[a for a in sys.argv[sys.argv.index('--')+1:] if a[:2]!='--']; ENTRADA,X=ARG[0],ARG[1]+'/'
M=Modelo(ENTRADA); M.S//=2; M.P=M.P.reshape(M.S,2,M.S,2,3).mean((1,3)); W,cor,k,e=M.W,M.cor,M.k,M.e; W0=W.copy(); r,g,b=cor.T; x,y,z=W0.T
def cresce(m,n):
    m=m.copy()
    for _ in range(n): a=m[e]; m[e[a.any(1)].ravel()]=True
    return m
def borra(v,n):
    for _ in range(n): v=M.media(v)
    return v
def pedacos(m,menor):
    """Os pedaços ligados de `m` com pelo menos `menor` pontos, do maior para o menor."""
    a=e[m[e].all(1)]; rot=np.arange(k)
    while True:
        x_,y_=rot[a[:,0]],rot[a[:,1]]; dif=x_!=y_
        if not dif.any(): break
        np.minimum.at(rot,np.maximum(x_,y_)[dif],np.minimum(x_,y_)[dif])
        while True:
            n2=rot[rot]
            if (n2==rot).all(): break
            rot=n2
    ct=np.bincount(rot[m],minlength=k); return [m&(rot==i) for i in np.argsort(-ct) if ct[i]>=menor]
junta=lambda l:np.any(l,axis=0)
def distancia(m,q,ate):
    p=W0[m]; kd=KDTree(len(p)); [kd.insert(a,i) for i,a in enumerate(p.tolist())]; kd.balance(); d=np.full(len(q),9.); i=np.where(((q>p.min(0)-ate)&(q<p.max(0)+ate)).all(1))[0]; d[i]=[kd.find(a)[2] for a in q[i].tolist()]; return d

# ---- peças, achadas pela cor
face=(y<.1)&(z>.2)&(z<.42)&(np.abs(x)<.34); branco=junta(pedacos((cor.min(1)>.75)&face,1000)); faixa=junta(pedacos((cor.max(1)<.2)&face,2000)); tinta=face&~((g>.55)&(g-b>.3)); iris=tinta&(r-g>.25)&(z<.41)&(y>-.21); iris&=distancia(branco,W0,.03)<.02
espinhos=[m for m in pedacos((r>.55)&(g<.32)&(r-b>.35)&~iris,500)]; print('espinhos',len(espinhos)); esp=junta(espinhos)
bolas=junta(pedacos((r>.8)&(g>.4)&(g<.75)&(b<.3)&(z>.6),600)); hastes=junta(pedacos((cor.max(1)<.2)&(y>.3)&(z>.45),1000)); flor=(z>.3)&(r<.75)&(g<.3)&~esp&~face&(y>-.15)&~hastes; flor=junta(pedacos(flor,5000))
pele0=(g>.45)&(g-b>.25)&(g-r>.04); pedra=(z<-.58)&~cresce(pele0,1)&~esp; pele=~(pedra|flor|bolas|hastes|esp|branco|faixa|iris)
for nome,m in(('branco',branco),('faixa',faixa),('iris',iris),('flor',flor),('pedra',pedra),('pele',pele)): print(nome,m.sum(),W0[m].min(0).round(2),W0[m].max(0).round(2))

# ---- gomos: o sulco é preenchido por cima, e o lugar dele fica guardado para a pintura
W1=W.copy()
for _ in range(90): W1=W1+.5*(np.stack([M.media(W1[:,c]) for c in range(3)],1)-W1)
fundo=((W1-W)*M.vn).sum(1); print('fundo',np.percentile(fundo[pele],[2,50,80,90,95,98]).round(4))
boca=(y<-.22)&(np.abs(x)<.21)&(z>-.02)&(z<.45); olhos_=distancia(branco|faixa|iris,W0,.08)<.022; fora=cresce(esp|flor|pedra,5)|boca|olhos_|~pele
sulco=pele&~fora&(fundo>.0009); sulco=junta(pedacos(cresce(sulco,1)&~fora,250)); faixa_=cresce(sulco,15)&~fora; print('sulco',sulco.sum(),faixa_.sum())
linha=np.where(cresce(sulco,4),fundo,0.)*pele
def acomoda(m,vezes,passo=.8):
    eb=e[cresce(m,1)[e].any(1)]; gb=np.maximum(np.bincount(eb.ravel(),minlength=k),1)[:,None]; i=np.where(m)[0]
    for _ in range(vezes): s=np.stack([np.bincount(eb[:,0],W[eb[:,1],c],k)+np.bincount(eb[:,1],W[eb[:,0],c],k) for c in range(3)],1)/gb; W[i]+=passo*(s[i]-W[i])
acomoda(faixa_,1300); acomoda(cresce(faixa_,8)&~fora,40,.6); print('maior mudanca',np.linalg.norm(W-W0,axis=1).max().round(3)); M.normais()
vs=np.stack([borra(M.vn[:,c],14) for c in range(3)],1); vs/=np.linalg.norm(vs,axis=1)[:,None]+1e-9; w=borra(faixa_.astype(float),5)[:,None]; M.vn=M.vn*(1-w)+vs*w; M.vn/=np.linalg.norm(M.vn,axis=1)[:,None]+1e-9

# ---- pintura
sombra=M.sombra(amostras=6000,raios=28); n1=np.stack([borra(M.vn[:,c],3) for c in range(3)],1); LUZ=np.array([-.38,-.42,.82]); LUZ/=np.linalg.norm(LUZ); dobra=borra(fundo,2)
tem,a=M.pixels(W0,sombra[:,None],(n1@LUZ)[:,None],borra(linha,2)[:,None],dobra[:,None],pedra[:,None]*1.,flor[:,None]*1.,pele[:,None]*1.); p=a[:,3:6]; oc,luz,li,do,pe,fl,sk=a[:,6:13].T; novo=M.P[tem].astype(float); R,G,B2=novo.T.copy(); PELE=np.array([.69,.865,.25])
# respingos
rosto=(p[:,1]<.1)&(p[:,2]>.2)&(p[:,2]<.42)&(np.abs(p[:,0])<.34); novo[(sk>.6)&~rosto&((novo.min(1)>.45)|(B2>.42))]=PELE; atras=(sk>.6)&~rosto&(p[:,2]>.3)&(R>G); novo[atras&(distancia(esp,p,.06)>.03)]=PELE; db=distancia(branco|iris,p,.05); novo[rosto&(novo.min(1)>.25)&(np.abs(G-R)<.12)&(db>.006)]=(.045,.040,.050)
no_olho=rosto&(db<.022)&(((db<.006)&~((G-B2>.3)&(G-R>.05))&(novo.max(1)>.3))|((R-G>.02)&(R>.25))); novo[no_olho]=(.985,.985,.965)
laranja=(R>.7)&(G>.33)&(B2<.35)&(p[:,2]>.4)&(p[:,1]>.2); novo[laranja&(distancia(bolas,p,.03)>.008)]=(.52,.088,.040); ha=(distancia(hastes,p,.03)<.006)&(np.abs(R-G)<.12)&(fl<.5); novo[ha]=(.045,.040,.040)
# linha dos gomos, fina e mais forte no fundo
w_=ss(li,.0016,.0034)*(sk>.5); novo=mistura(novo,(.34,.47,.07),.82*w_)
# flor: dobras escuras, bordas mais claras; pedras: cada face com o seu tom
f_=fl*(fl>.5); s_=np.clip(.75*ss(oc,.22,.7)+.55*ss(do,.002,.010)+.35*(1-ss(luz,-.3,.5)),0,1)*f_; novo=novo*(1-s_[:,None]*(1-np.array([.40,.28,.40]))); novo=mistura(novo,(.70,.17,.085),.55*f_*ss(-do,.002,.009))
bege=(np.abs(R-G)<.12)&(R>.45); claro=ss(luz,.45,.62)[:,None]; tom=np.where(bege[:,None],novo,np.array([.40,.185,.165])*(1-claro)+np.array([.53,.275,.235])*claro)*(.72+.28*ss(luz,-.05,.15))[:,None]; fa=pe[:,None]; novo=novo*(1-fa)+tom*fa
# boca: fica mais escura para dentro
da=np.hypot(p[:,0]-0,p[:,2]-.205); den=(p[:,1]<-.30)&(da<.15)&(sk>.5)&(G<.76)&(R<.5); novo=np.where(den[:,None],novo*(1-(.62*ss(oc,.42,.85))[:,None]*(1-np.array([.45,.55,.5]))),novo)
s_=.42*ss(oc,.22,.75)*(1-pe)*(1-f_)*~(no_olho|den); novo=np.clip(novo*(1-s_[:,None]*(1-np.array([.58,.72,.45]))),0,1)

# ---- olhos: vieram no fundo de um vão entre a testa e a boca. O vão é fechado com uma pele lisa, e o que se via lá
# dentro, do ângulo do jogo, é pintado nela
arv=BVHTree.FromPolygons(W0.tolist(),M.T.tolist()); perto=np.where((distancia(branco|faixa|iris,W0,.13)<.13)&~esp&~flor)[0]; rng=np.random.default_rng(2); raio=rng.normal(size=(48,3)); raio/=np.linalg.norm(raio,axis=1)[:,None]; M.W,vn_=W0,M.vn.copy(); M.normais(); esc=np.zeros(k)
for i in perto:
    q=raio+M.vn[i]*1.02; q/=np.linalg.norm(q,axis=1)[:,None]; o=(W0[i]+M.vn[i]*.004).tolist(); esc[i]=np.mean([arv.ray_cast(o,s,.22)[0] is not None for s in q.tolist()])
M.W,M.vn=W,vn_; tinta=branco|faixa|iris; vao=tinta|(borra(esc,4)>.36); vao=M.ligado(np.where(tinta)[0],vao); vao=(borra(vao.astype(float),12)>.4)&~esp&~flor; vao=M.ligado(np.where(tinta&vao)[0],vao); print('vao',vao.sum(),W0[vao].min(0).round(2),W0[vao].max(0).round(2))
def pele_lisa(m):
    """Estica uma pele sobre a borda de `m`, como bolha de sabão (gradiente conjugado)."""
    i=np.where(m)[0]; eb=e[m[e].any(1)]; soma=lambda v:np.stack([np.bincount(eb[:,0],v[eb[:,1],c],k)+np.bincount(eb[:,1],v[eb[:,0],c],k) for c in range(3)],1)[i]; g=np.bincount(eb.ravel(),minlength=k)[i][:,None]
    def A(v): t=np.zeros((k,3)); t[i]=v; return g*v-soma(t)
    fixo=W.copy(); fixo[i]=0; s=W[i].copy(); res=soma(fixo)-A(s); z_=res/g; d=z_.copy(); rz=(res*z_).sum(0)
    for _ in range(900): Ad=A(d); al=rz/((d*Ad).sum(0)+1e-30); s+=al*d; res-=al*Ad; z_=res/g; nz=(res*z_).sum(0); d=z_+d*(nz/(rz+1e-30)); rz=nz
    W[i]=s; print('pele lisa: resto',np.abs(res).max())
vao=cresce(vao,16)&~cresce(esp|flor,2)&~(boca&(y<-.27)); pele_lisa(vao); volta=cresce(vao,14)&~cresce(esp|flor,1)&~(boca&(y<-.30)); acomoda(volta,160,.6); M.normais(); vs=np.stack([borra(M.vn[:,c],10) for c in range(3)],1); vs/=np.linalg.norm(vs,axis=1)[:,None]+1e-9; w=borra(volta.astype(float),5)[:,None]; M.vn=vn_*(1-w)+vs*w; M.vn/=np.linalg.norm(M.vn,axis=1)[:,None]+1e-9
# a pintura dali vinha em muitos retalhos, e a redução de triângulos rasgava o olho nas emendas: o rosto ganha um
# retalho só, em uma tira nova no alto da textura, e o resto encolhe um pouco para caber
M.salvar(X,tem,novo,sobra=30); S=M.S; tela=np.array(M.no.image.pixels[:],np.float32).reshape(S,S,4)[...,:3]; U0,F0=M.U.copy(),M.F.copy(); H=S*7//8
l=(np.arange(H)+.5)*S/H-.5; l0=np.clip(np.floor(l).astype(int),0,S-2); fr=np.clip(l-l0,0,1)[:,None,None]; M.P=M.P.copy(); M.P[:H]=tela[l0]*(1-fr)+tela[l0+1]*fr; M.P[H:]=PELE; M.U[:,1]*=H/S
cima=np.radians(20); alto_=np.array([0,np.sin(cima),np.cos(cima)]); olha=np.array([0,-np.cos(cima),np.sin(cima)]); T=M.T
um=volta&~cresce(esp|flor,9)&(borra(M.vn@olha,12)>.25); um=borra(um.astype(float),25)>.55; um=pedacos(um,500)[0]; um=~pedacos(~um,500)[0]; um=M.ligado(np.where(tinta&um)[0],um) # uma peça só, de borda lisa e sem furos
tira=um[T].all(1); pt=np.unique(T[tira]); novo_i=np.full(k,-1); novo_i[pt]=len(M.inv)+np.arange(len(pt)); q=np.stack([W[pt,0],W[pt]@alto_],1); mi,ma=q.min(0),q.max(0); esc_=min((S-24)/(ma-mi)[0],(S-H-24)/(ma-mi)[1]); print('tira',tira.sum(),'fora',(tinta&~um).sum(),'pixels por unidade',round(esc_))
M.U=np.r_[M.U,((q-mi)*esc_+np.array([12,H+12]))/S]; M.F[tira]=novo_i[T[tira]]; M.inv=np.r_[M.inv,pt]; M.C=np.r_[M.C,M.cor[pt]]
# ponto sem uso na mesma posição de outro trava a redução de triângulos
usa,F_=np.unique(M.F,return_inverse=True); M.F=F_.reshape(-1,3).astype(M.F.dtype); M.U,M.inv,M.C=M.U[usa],M.inv[usa],M.C[usa]
tem,a=M.pixels(vao[:,None]*1.); p,va=a[:,:3],a[:,3]; novo=M.P[tem].astype(float); va=np.where(np.where(tem)[0]>=H,1.,va); i=np.where(va>.02)[0]; az,el=np.radians(-25),np.radians(7); dentro=-np.array([np.sin(az)*np.cos(el),-np.cos(az)*np.cos(el),np.sin(el)])
viu=[arv.ray_cast(q,dentro.tolist(),.6) for q in (p[i]-dentro*.075).tolist()]; chifre=cresce(esp,9); ok=np.array([v[0] is not None and not chifre[M.T[v[2]]].any() for v in viu]); i=i[ok]; viu=[v for v,s in zip(viu,ok) if s]; f=np.array([v[2] for v in viu]); q=np.array([v[0] for v in viu])
A,Bb,Cc=[W0[M.T[f,c]] for c in range(3)]; u,v,s=Bb-A,Cc-A,q-A; uu,uv,vv,su,sv=[(l*r_).sum(1) for l,r_ in((u,u),(u,v),(v,v),(s,u),(s,v))]; de=uu*vv-uv*uv+1e-20; b1=(vv*su-uv*sv)/de; b2=(uu*sv-uv*su)/de; lugar=U0[F0[f]]; lugar=lugar[:,0]*(1-b1-b2)[:,None]+lugar[:,1]*b1[:,None]+lugar[:,2]*b2[:,None]
xy=np.clip(lugar*M.S-.5,0,M.S-1.001); c0=xy.astype(int); fr=xy-c0; pega=lambda dx,dy:tela[c0[:,1]+dy,c0[:,0]+dx]; achou=(pega(0,0)*(1-fr[:,:1])+pega(1,0)*fr[:,:1])*(1-fr[:,1:])+(pega(0,1)*(1-fr[:,:1])+pega(1,1)*fr[:,:1])*fr[:,1:]; verm=achou[:,0]-achou[:,1]>.06; achou[verm]=(.985,.985,.965); achou[faixa[M.T[f]].all(1)&(achou.min(1)>.15)]=(.045,.040,.050); novo[i]=mistura(novo[i],achou,ss(va[i],.02,.3))
# o traço da pálpebra e uma sombra leve por cima do olho, onde havia a beira da testa
def abre(g,n):
    """Tira de uma máscara o que tem menos de 2n pontos de largura."""
    for f_ in(np.logical_and,np.logical_or):
        for _ in range(n): b_=g.copy(); [b_.__setitem__(slice(None),f_(b_,np.roll(g,d_,x_))) for d_ in(-1,1) for x_ in(0,1)]; g=b_
    return g
chapa=np.zeros(tem.shape,bool); onde=np.where(tem.ravel())[0]; escuro=(achou.min(1)>.7)|(achou.max(1)<.2); chapa.ravel()[onde[i[escuro]]]=True; firme=abre(chapa,4).ravel()[onde[i]]&escuro; novo[i[escuro&~firme&(p[i][:,2]<.335)]]=PELE; olho_=i[firme]; kd=KDTree(len(olho_)); [kd.insert(c,n) for n,c in enumerate(p[olho_].tolist())]; kd.balance(); em=np.where(((p>p[olho_].min(0)-.05)&(p<p[olho_].max(0)+.05)).all(1)&(novo[:,1]-novo[:,2]>.25))[0]; dist=np.array([kd.find(c)[2] for c in p[em].tolist()]); acima=np.array([c[2]-kd.find(c.tolist())[0][2] for c in p[em]])>0
novo[em]=mistura(novo[em],novo[em]*[.62,.76,.5],.55*(1-ss(dist,.004,.045))*acima); novo[em]=mistura(novo[em],(.05,.06,.03),1-ss(dist,.004,.0085))
M.salvar(X,tem,novo,sobra=30)
olhos=[]; dono=M.T[f,0]
for lado in(-1,1):
    m=(branco|iris)[dono]&((x[dono]+.025)*lado>0); q=p[i[m]]; q2=p[i[m&iris[dono]]] if (m&iris[dono]).any() else q; o=dict(centro=q.mean(0).tolist(),iris=q2.mean(0).tolist(),raio=[float(np.ptp(q[:,0])/2),float(np.ptp(q[:,2])/2)],alto=q[q[:,2].argmax()].tolist(),baixo=q[q[:,2].argmin()].tolist()); olhos.append(o); print('olho',m.sum(),{a_:np.round(v_,3).tolist() for a_,v_ in o.items()})
json.dump(olhos,open(X+'olhos.json','w')); num=np.zeros(k,int)
for i,m in enumerate(espinhos): num[m]=i+1
np.savez(X+'pecas.npz',flor=(flor|bolas|hastes)[M.inv],pedra=pedra[M.inv],esp=num[M.inv])
if '--foto' in sys.argv:
    me=bpy.data.meshes.new('novo'); me.from_pydata(M.W[M.inv].tolist(),[],M.F.tolist()); me.uv_layers.new().data.foreach_set('uv',M.U[M.F.ravel()].astype(np.float32).ravel()); me.materials.append(M.material); M.objeto.data=me; M.fotografar(X,[('a',-25,10)]); M.fotografar(X,[('b',-35,4)],.9,(0,-.3,.3)); M.fotografar(X,[('c',150,20)])
