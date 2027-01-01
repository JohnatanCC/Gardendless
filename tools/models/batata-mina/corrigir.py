"""Corrige o modelo do Meshy da Batata-mina sem mudar o jeito dela: silhueta, olhos tortos, dente, manchas,
pedras, botão e cores são os do original.

Olhos, brilhos, boca, dente e manchas vieram cavados no corpo. O corpo vira uma superfície lisa e tudo isso fica
só na pintura; as manchas ganham uma sombra na borda de cima e um fio de luz na de baixo, que dão a mesma
impressão de fundo. O brilho dos olhos sai, porque o jogo desenha um que acompanha o olhar.

    blender -b -P corrigir.py -- <original.glb> <pasta de trabalho> [--foto]
"""
import os,sys,json; sys.dont_write_bytecode=True; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from pintura import *
ARG=[a for a in sys.argv[sys.argv.index('--')+1:] if a[:2]!='--']; ENTRADA,X=ARG[0],ARG[1]+'/'
M=Modelo(ENTRADA); M.S//=2; M.P=M.P.reshape(M.S,2,M.S,2,3).mean((1,3)); W,cor,k,e=M.W,M.cor,M.k,M.e; W0=W.copy(); r,g,b=cor.T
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
def arvore(q):
    kd=KDTree(len(q)); [kd.insert(a,i) for i,a in enumerate(q.tolist())]; kd.balance(); return kd
def conta(nome,m): q=W0[m]; print(nome,m.sum(),q.min(0).round(2),q.max(0).round(2),'cor',np.median(cor[m],0).round(3))

# ---- peças, achadas pela cor
vermelho=pedacos((r>.6)&(g<.3)&(W[:,2]>0),5000)[0]; vermelho=pedacos((W[:,2]>W[vermelho][:,2].min()-.004)&(np.linalg.norm(W-W[vermelho].mean(0),axis=1)<.45),5000)[0]; conta('botao',vermelho)
cinza=(cor.max(1)<.42)&(cor.max(1)-cor.min(1)<.05)&(W[:,2]>0); haste=pedacos(cinza&~vermelho,1000)[0]; conta('haste',haste)
pedra=np.any(pedacos((r<.45)&(r>.2)&(g<.2)&(W[:,2]<-.2),800),axis=0); conta('pedras',pedra)
corpo=pedacos(~vermelho&~haste&~pedra,20000)[0]; pedra=~vermelho&~haste&~corpo; branco=(cor.min(1)>.85)&corpo&(W[:,1]<-.2); preto=(r<.25)&corpo&(W[:,1]<-.2)&(W[:,2]>-.5); olho=pedacos(cresce(preto,2)|(branco&(W[:,2]>-.36)),3000)[:2]; olho.sort(key=lambda m:W[m][:,0].mean()); [conta('olho',m) for m in olho]
dente=pedacos(branco&(W[:,2]<-.2)&~olho[0]&~olho[1],300)[0]; conta('dente',dente)
manchas=pedacos((g<.53)&(r>.36)&(b<.36)&(r<.76)&corpo&~cresce(dente,14)&~cresce(olho[0]|olho[1],8),250); [conta('mancha',m) for m in manchas]

# ---- corpo liso: a curva que melhor acompanha o original, sem os buracos
MEIO=np.array([W[corpo][:,0].min()+W[corpo][:,0].max(),W[corpo][:,1].min()+W[corpo][:,1].max(),0])/2; MEIO[2]=-.62; print('meio',MEIO.round(3))
d=W-MEIO; raio=np.linalg.norm(d,axis=1); u=d/raio[:,None]; GRAU=4
exp=[(i,j,n-i-j) for n in(GRAU,GRAU-1) for i in range(n+1) for j in range(n+1-i)]
def termos(q):
    p=[np.stack([q[:,c]**i for i in range(GRAU+1)]) for c in range(3)]; return np.stack([p[0][i]*p[1][j]*p[2][l] for i,j,l in exp],1)
fundo=corpo&((W[:,2]<-.69)|(raio<.45)); buraco=olho[0]|olho[1]|dente|np.any(manchas,axis=0); bom=np.where(corpo&~fundo&~cresce(buraco,12)&~cresce(pedra|haste,14))[0]; am=np.random.default_rng(1).choice(bom,min(len(bom),60000),replace=False); ok=np.ones(len(am),bool)
for _ in range(5): coef=np.linalg.lstsq(termos(u[am[ok]]),raio[am[ok]],rcond=1e-6)[0]; res=raio[am]-termos(u[am])@coef; ok=np.abs(res)<2.5*np.std(res[ok])+1e-4
print('erro da curva',np.std(res[ok]).round(4)); livre=corpo&~fundo; longe=np.full(k,40.); anel=~livre; longe[anel]=0
for i in range(1,40): nv=cresce(anel,1); longe[nv&~anel]=i; anel=nv
j=np.where(livre)[0]; w=ss(longe[j],1,9); liso=termos(u[j])@coef; alto=raio[j]-liso; print('relevo tirado: de',alto.min().round(3),'a',alto.max().round(3)); W[j]=MEIO+u[j]*(raio[j]-w*alto)[:,None]
# a luz vem da superfície lisa, porque a malha dobra nas paredes dos buracos
M.normais(); ja=j[w>.02]; wa=w[w>.02]; lugar=lambda q:(lambda q:MEIO+q*(termos(q)@coef)[:,None])(q/np.linalg.norm(q,axis=1)[:,None]); aux=np.where(np.abs(u[ja,2:3])<.9,[[0,0,1.]],[[1.,0,0]]); t1=np.cross(u[ja],aux); t1/=np.linalg.norm(t1,axis=1)[:,None]; t2=np.cross(u[ja],t1)
nl=np.cross(lugar(u[ja]+.01*t1)-lugar(u[ja]-.01*t1),lugar(u[ja]+.01*t2)-lugar(u[ja]-.01*t2)); nl/=np.linalg.norm(nl,axis=1)[:,None]; nl*=np.sign((nl*u[ja]).sum(1))[:,None]; wa=ss(longe[ja],0,3); nl=M.vn[ja]*(1-wa[:,None])+nl*wa[:,None]; M.vn[ja]=nl/np.linalg.norm(nl,axis=1)[:,None]

# ---- pintura
sombra=M.sombra(amostras=5000,raios=28); n1=np.stack([borra(M.vn[:,i],3) for i in range(3)],1); LUZ=np.array([-.38,-.42,.82]); LUZ/=np.linalg.norm(LUZ)
tem,a=M.pixels(sombra[:,None],(n1@LUZ)[:,None],pedra.astype(float)[:,None],corpo.astype(float)[:,None]); p=a[:,:3]; oc,luz,pe,co=a[:,3:7].T; novo=M.P[tem].astype(float)
# manchas: sombra em meia-lua em cima, luz fina embaixo
sobe=np.cross(np.cross(p-MEIO,[0,0,1.]),p-MEIO); sobe/=np.linalg.norm(sobe,axis=1)[:,None]+1e-9; dir_=np.cross(sobe,p-MEIO); dir_/=np.linalg.norm(dir_,axis=1)[:,None]+1e-9; rumo=sobe*.9-dir_*.35
for m in manchas:
    q=W[m]; kd=arvore(q); ce=q.mean(0); R=np.linalg.norm(q-ce,axis=1).max(); f=min(.030,.28*R); i=np.where((np.linalg.norm(p-ce,axis=1)<R+.04)&(co>.5))[0]; dist=lambda v:np.array([kd.find(a_)[2] for a_ in v.tolist()])
    dentro=1-ss(dist(p[i]),.004,.008); novo[i]=mistura(novo[i],np.median(cor[m],0),dentro); s_=dentro*ss(dist(p[i]+rumo[i]*f),.004,.009); l_=(1-dentro)*(1-ss(dist(p[i]+rumo[i]*f*.45),.004,.009)); novo[i]=novo[i]*(1-s_[:,None]*(1-np.array([.74,.66,.60]))); novo[i]=mistura(novo[i],(1,.95,.68),l_*.8)
# marca rosada em volta da haste: uma só, no lugar das duas sobrepostas
topo_=np.median(cor[corpo&(W[:,2]>-.1)&(g>.85)],0); rosa=pedacos(corpo&(W[:,2]>-.2)&(np.hypot(W[:,0]+.2,W[:,1]+.1)<.3)&(g<.68)&(r>.78)&(b>.42)&~cresce(np.any(manchas,axis=0),4),300)[0]; conta('rosa',rosa); q=W[rosa][:,:2]; ce=q.mean(0); val,vec=np.linalg.eigh(np.cov(q.T)); rr=np.abs((q-ce)@vec).max(0); print('rosa raios',rr.round(3))
v=np.linalg.norm((p[:,:2]-ce)@vec/rr,axis=1); pele=novo[:,0]-novo[:,2]>.15; em=(co>.5)&(p[:,2]>-.14)&(v<1.7)&(novo[:,0]>.8)&(novo[:,1]<.83)&(novo[:,2]>.42); novo=mistura(novo,topo_,em*1.); novo=mistura(novo,np.median(cor[rosa],0),(1-ss(v,.97,1.03))*pele*(p[:,2]>-.2))
# botão: um brilho inteiro, no lugar do original
br=vermelho&(g>.3); ce=W[br].mean(0); n_=M.vn[br].mean(0); n_/=np.linalg.norm(n_); bo=(pe<.5)&(co<.5)&(p[:,2]>.18); dr=np.cross([0,0,1],n_); dr/=np.linalg.norm(dr); up=np.cross(n_,dr); q=p-ce; s,t=q@dr,q@up; s,t=s*.88+t*.47,t*.88-s*.47; bo&=novo[:,0]>.5
novo=mistura(novo,np.median(cor[vermelho],0),bo*1.); novo=mistura(novo,(1,.86,.84),(1-ss(np.hypot(s/.034,t/.052),.92,1.05))*bo*((q@n_)>-.05)); print('brilho do botao',ce.round(3))
olhos=[]
for m in olho:
    q=W[m]; ce=q.mean(0); n_=M.vn[m].mean(0); n_/=np.linalg.norm(n_); dr=np.cross([0,0,1],n_); dr/=np.linalg.norm(dr); dr*=np.sign(dr[0]); up=np.cross(n_,dr); up*=np.sign(up[2]); s,t=(q-ce)@dr,(q-ce)@up
    val,vec=np.linalg.eigh(np.cov(s,t)); ex=vec[:,1]*np.sign(vec[1,1]); inc=float(np.arctan2(ex[0],ex[1])); s_,c_=np.sin(inc),np.cos(inc); L,A=s*s_+t*c_,s*c_-t*s_; ce=ce+dr*((L.max()+L.min())/2*s_+(A.max()+A.min())/2*c_)+up*((L.max()+L.min())/2*c_-(A.max()+A.min())/2*s_); rai=((L.max()-L.min())/2,(A.max()-A.min())/2)
    br=m&branco; q=W[br]-ce; bl=[float((q@v).mean()) for v in(dr,up)]; bt=[float(np.ptp(q@v)/2) for v in(dr,up)]; olhos.append(dict(c=ce.tolist(),dir=dr.tolist(),up=up.tolist(),r=rai,t=inc,brilho=bl,tam=bt)); print('olho',ce.round(3),'raios',np.round(rai,3),'inclinacao',round(np.degrees(inc),1),'brilho',np.round(bl,3),np.round(bt,3))
    # sem o brilho: a tinta do olho cobre tudo o que está dentro dele
    kd=arvore(W[~cresce(~cresce(m,2),3)|cresce(br,4)&m]); i=np.where(np.linalg.norm(p-ce,axis=1)<.3)[0]; ds=np.array([kd.find(a_)[2] for a_ in p[i].tolist()]); novo[i]=mistura(novo[i],np.median(cor[m&preto],0),1-ss(ds,.005,.008))
# boca: um traço escuro no lugar do fio de luz do relevo, com as pontas mais finas e a pele em volta limpa
s=p[:,0]/.125; alt=-.372+.020*s*s; dz=p[:,2]-alt; pele=np.array([.905,.735,.470]); no_olho=np.any([np.hypot(((p-o['c'])@np.array(o['dir'])*np.cos(o['t'])-(p-o['c'])@np.array(o['up'])*np.sin(o['t']))/o['r'][1],((p-o['c'])@np.array(o['dir'])*np.sin(o['t'])+(p-o['c'])@np.array(o['up'])*np.cos(o['t']))/o['r'][0])<1.09 for o in olhos],axis=0)
suja=(co>.5)&(p[:,1]<-.3)&(np.abs(s)<1.45)&(dz<.035)&(dz>np.where(np.abs(s)>.74,-.045,-.004))&~no_olho&(np.abs(novo-pele).max(1)>.07); novo[suja]=pele
gro=.011*np.sqrt(np.clip(1-s*s,0,1)); novo=mistura(novo,(.20,.075,.045),(1-ss(np.abs(dz)-gro,-.002,.002))*(np.abs(s)<1)*(p[:,1]<-.3)*(co>.5))
# pedras: cada face com o seu tom, como o resto do desenho
fa=pe[:,None]; claro=ss(luz,.50,.60)[:,None]; tom=(np.array([.335,.140,.092])*(1-claro)+np.array([.435,.205,.130])*claro)*(.76+.24*ss(luz,-.05,.12))[:,None]; novo=novo*(1-fa)+tom*fa
s_=.5*ss(oc,.25,.75)*(1-.6*pe); novo=np.clip(novo*(1-s_[:,None]*(1-np.array([.72,.52,.45]))),0,1)
M.salvar(X,tem,novo,sobra=40); json.dump(olhos,open(X+'olhos.json','w')); np.savez(X+'pecas.npz',vermelho=vermelho[M.inv],haste=haste[M.inv],pedra=pedra[M.inv])
if '--foto' in sys.argv:
    M.objeto.data.vertices.foreach_set('co',M.W[M.inv].astype(np.float32).ravel()); M.objeto.data.update(); M.fotografar(X,[('a',0,8),('b',-50,10)],1.5,(0,-.1,-.35)); M.fotografar(X,[('c',-30,15)])
    sc=bpy.context.scene; sc.display.shading.light='STUDIO'; sc.display.shading.color_type='SINGLE'
    for nome,az,cen,tam in(('d',0,(0,-.1,-.35),1.5),('e',-75,(0,-.1,-.35),1.5),('f',-30,(0,0,0),2.1)):
        rr,el=math.radians(az),math.radians(8); dd=Vector((math.sin(rr)*math.cos(el),-math.cos(rr)*math.cos(el),math.sin(el))); sc.camera.data.ortho_scale=tam; sc.camera.location=Vector(cen)+dd*5; sc.camera.rotation_euler=(-dd).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=X+nome+'.png'; bpy.ops.render.render(write_still=True)
