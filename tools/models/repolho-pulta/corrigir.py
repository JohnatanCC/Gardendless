"""Corrige o modelo do Meshy do Repolho-pulta sem mudar o jeito dele: folhas, franja, cabo, concha e cores são
os do original.

Olhos e sobrancelhas vieram em alto-relevo e o sorriso era um degrau esculpido. São desenho: a frente do corpo
vira uma superfície lisa e eles ficam só na pintura. O brilho dos olhos sai, porque o jogo desenha um que
acompanha o olhar. Riscos soltos que o Meshy deixou nas folhas também saem.

    blender -b -P corrigir.py -- <original.glb> <pasta de trabalho> [--foto]
"""
import os,sys,json; sys.dont_write_bytecode=True; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from pintura import *
ARG=[a for a in sys.argv[sys.argv.index('--')+1:] if a[:2]!='--']; ENTRADA,X=ARG[0],ARG[1]+'/'
M=Modelo(ENTRADA); W,cor,k,e=M.W,M.cor,M.k,M.e; W0=W.copy(); vn0=M.vn.copy(); r,g,b=cor.T; MEIO=np.array([0,-.44,-.30])
def cresce(m,n):
    m=m.copy()
    for _ in range(n): a=m[e]; m[e[a.any(1)].ravel()]=True
    return m
def borra(v,n):
    for _ in range(n): v=M.media(v)
    return v
def ilhas(m):
    """Tamanho do pedaço de `m` em que cada ponto está; zero fora dele."""
    a=e[m[e].all(1)]; rot=np.arange(k)
    while True:
        x_,y_=rot[a[:,0]],rot[a[:,1]]; dif=x_!=y_
        if not dif.any(): break
        np.minimum.at(rot,np.maximum(x_,y_)[dif],np.minimum(x_,y_)[dif])
        while True:
            n2=rot[rot]
            if (n2==rot).all(): break
            rot=n2
    return np.bincount(rot[m],minlength=k)[rot]*m
perto=lambda m,p:(lambda i:i[np.argmin(((W[i]-p)**2).sum(1))])(np.where(m)[0])
pele=(r<.47)&(g>.42)&(b<.5); folha=(r>=.47)&(g>.55); escuro=g<=.42; branco=cor.min(1)>.75
frente=(W[:,1]<-.55)&(W[:,2]>-.70)&(W[:,2]<.09)

# ---- olhos e sobrancelhas, achados pela cor
tinta=frente&(escuro|branco); olho=[M.ligado(perto(tinta,np.array(p)),tinta) for p in((-.24,-.86,-.27),(.02,-.93,-.27))]
testa=[M.ligado(perto(tinta,np.array(p)),tinta) for p in((-.27,-.72,-.03),(.10,-.85,.01))]; desenho=olho[0]|olho[1]|testa[0]|testa[1]; print('olhos',olho[0].sum(),olho[1].sum(),'sobrancelhas',testa[0].sum(),testa[1].sum())

# ---- frente lisa: a bola que melhor acompanha o corpo, sem os relevos
d=W-MEIO; raio=np.linalg.norm(d,axis=1); u=d/raio[:,None]; GRAU=4
exp=[(i,j,n-i-j) for n in(GRAU,GRAU-1) for i in range(n+1) for j in range(n+1-i)]
def termos(q):
    p=[np.stack([q[:,c]**i for i in range(GRAU+1)]) for c in range(3)]; return np.stack([p[0][i]*p[1][j]*p[2][l] for i,j,l in exp],1)
corpo=pele&(W[:,2]<.02)&(W[:,2]>-.72)&(raio<.62)&(raio>.36); bom=np.where(corpo&~cresce(desenho,14)&~cresce(folha,6))[0]; am=np.random.default_rng(1).choice(bom,40000,replace=False)
coef=np.linalg.lstsq(termos(u[am]),raio[am],rcond=1e-6)[0]
# só a pele da frente; perto das folhas ela volta aos poucos para o original
outra=(ilhas(folha)>20000)|(ilhas((b>.5)&(r<.47)&(g>.5))>20000); livre=frente&~outra&(raio<.66)&(W[:,2]>-.69)|desenho; longe=np.full(k,40.); anel=~livre; longe[anel]=0
for i in range(1,40): novo_=cresce(anel,1); longe[novo_&~anel]=i; anel=novo_
j=np.where(livre)[0]; w=ss(longe[j],2,26)*ss(-W[j,1],.55,.66); alto=np.zeros(k); liso=termos(u[j])@coef; alto[j]=raio[j]-liso
W[j]=MEIO+u[j]*(raio[j]+w*(liso-raio[j]))[:,None]; print('relevo tirado',alto[desenho].max().round(3),alto[j].min().round(3))
M.normais()
# a luz vem da superfície lisa, porque a malha dobra onde o relevo passava por cima da pele
ja=j[w>.02]; wa=w[w>.02]; lugar=lambda q:(lambda q:MEIO+q*(termos(q)@coef)[:,None])(q/np.linalg.norm(q,axis=1)[:,None]); t1=np.cross(u[ja],[0,0,1.]); t1/=np.linalg.norm(t1,axis=1)[:,None]; t2=np.cross(u[ja],t1)
nl=np.cross(lugar(u[ja]+.01*t1)-lugar(u[ja]-.01*t1),lugar(u[ja]+.01*t2)-lugar(u[ja]-.01*t2)); nl/=np.linalg.norm(nl,axis=1)[:,None]; nl*=np.sign((nl*u[ja]).sum(1))[:,None]; nl=M.vn[ja]*(1-wa[:,None])+nl*wa[:,None]; M.vn[ja]=nl/np.linalg.norm(nl,axis=1)[:,None]
# o degrau do sorriso: por onde ele passava
par=np.where(frente&pele&((vn0*u).sum(1)<.5)&(W0[:,2]<-.36)&(W0[:,2]>-.62)&(W0[:,1]<-.7)&(longe>8)&~cresce(desenho,12))[0]; curva=np.polyfit(W[par,0],W[par,2],2); sobra=np.abs(np.polyval(curva,W[par,0])-W[par,2]); par=par[sobra<.03]; curva=np.polyfit(W[par,0],W[par,2],4); BOCA=np.percentile(W[par,0],[1,99]); print('sorriso',len(par),curva.round(3),BOCA.round(3),'erro',np.abs(np.polyval(curva,W[par,0])-W[par,2]).mean().round(4))
# repolho da concha: rugas tortas do original viram bola lisa
bola=pele&(W[:,1]>.32)&(W[:,1]<.75)&(W[:,2]>.2)&(W[:,2]<.58); bola=M.ligado(perto(bola,np.array([0,.40,.46])),bola)|M.ligado(perto(bola,np.array([0,.40,.31])),bola); print('repolho',bola.sum(),W[bola].min(0).round(2),W[bola].max(0).round(2)); ib_=np.where(bola)[0]; CB=np.array([0,.57,.36]); db=W[ib_]-CB; rb=np.linalg.norm(db,axis=1); ub=db/rb[:,None]; quad=np.stack([ub[:,i]**a*ub[:,j_]**b_ for i in range(3) for j_ in range(3) for a in(1,2) for b_ in(1,2)]+[ub[:,0],ub[:,1],ub[:,2],np.ones(len(ub))],1); bons=np.ones(len(ub),bool)
for _ in range(6): cb=np.linalg.lstsq(quad[bons],rb[bons],rcond=1e-5)[0]; res=rb-quad@cb; bons=np.abs(res)<1.5*np.std(res[bons])+1e-4
beira=np.full(k,60.); an=~bola; beira[an]=0
for i in range(1,60): nv=cresce(an,1); beira[nv&~an]=i; an=nv
wb=ss(beira[ib_],2,30); W[ib_]=CB+ub*(rb-wb*res)[:,None]; print('rugas do repolho',np.abs(res).max().round(3))
curl=(folha|((b>.5)&(g>.5)))&(W[:,1]>.2)&(W[:,1]<.62)&(W[:,2]>.28)&(W[:,2]<.48); curl=M.ligado(perto(curl,np.array([0,.33,.42])),curl); print('folha do repolho',curl.sum(),W[curl].min(0).round(2),W[curl].max(0).round(2))
face=M.vn.copy(); M.normais(); M.vn=np.where(bola[:,None],M.vn,face)

# ---- riscos soltos: pedaços pequenos de outra cor no meio de uma folha ou da pele
risco=((lambda q:(q>0)&(q<1500))(ilhas(escuro&~desenho&(W[:,1]<.2)&(W[:,2]>-.6)))|(lambda q:(q>0)&(q<1500))(ilhas(folha&frente&(W[:,2]<-.2))))&~branco; print('riscos',risco.sum()); risco=cresce(risco,5)&~cresce(desenho,2)
tinta_=cor.copy(); tinta_[risco]=np.median(cor[pele],0)
for _ in range(120): q=np.stack([M.media(tinta_[:,i]) for i in range(3)],1); tinta_[risco]=q[risco]

# ---- pintura
sombra=M.sombra(amostras=5000,raios=28)
tem,a=M.pixels(sombra[:,None],risco.astype(float)[:,None],tinta_); p=a[:,:3]; oc,ri=a[:,3:5].T; c=M.P[tem].astype(float); novo=mistura(c,a[:,5:8],ss(ri,.1,.6))
# sobrancelhas: tudo que cai dentro do contorno delas, para o verde que ficava por baixo não aparecer
for m in testa:
    i_=np.where(m)[0]; kd=KDTree(len(i_)); [kd.insert(q,n_) for n_,q in enumerate(W[i_].tolist())]; kd.balance(); ce=W[i_].mean(0); jp=np.where(np.linalg.norm(p-ce,axis=1)<.2)[0]; ds=np.array([kd.find(q)[2] for q in p[jp].tolist()]); wm=np.zeros(len(p)); wm[jp]=1-ss(ds,.0025,.006); novo=mistura(novo,(.030,.145,.085),wm)
olhos=[]
for m in olho:
    q=W[m]; ce=q.mean(0); n1=M.vn[m].mean(0); n1/=np.linalg.norm(n1); dr=np.cross([0,0,1],n1); dr/=np.linalg.norm(dr); dr*=np.sign(dr[0]); up=np.cross(n1,dr); up*=np.sign(up[2]); s,t=(q-ce)@dr,(q-ce)@up
    val,vec=np.linalg.eigh(np.cov(s,t)); ex=vec[:,1]*np.sign(vec[1,1]); inc=float(np.arctan2(ex[0],ex[1])); s_,c_=np.sin(inc),np.cos(inc); L,A=s*s_+t*c_,s*c_-t*s_; ce=ce+dr*((L.max()+L.min())/2*s_+(A.max()+A.min())/2*c_)+up*((L.max()+L.min())/2*c_-(A.max()+A.min())/2*s_); rai=((L.max()-L.min())/2,(A.max()-A.min())/2)
    br=m&branco; bq=(W[br].mean(0)-ce) if br.any() else np.zeros(3); olhos.append(dict(c=ce.tolist(),dir=dr.tolist(),up=up.tolist(),r=rai,t=inc,brilho=[float(bq@dr),float(bq@up)])); print('olho',ce.round(3),'raios',np.round(rai,3),'inclinacao',round(np.degrees(inc),1),'brilho',np.round(olhos[-1]['brilho'],3))
    D=p-ce; s,t,f=D@dr,D@up,D@n1; R=np.hypot((s*s_+t*c_)/rai[0],(s*c_-t*s_)/rai[1]); v=np.clip(t/rai[0],-1,1); tom=(1-ss(v,-.9,.75))[:,None]*np.array([.02,.165,.08])+np.array([.004,.018,.010])
    novo=mistura(novo,tom,(1-ss(R,.985,1.02))*(np.abs(f)<.09))
# o sorriso: um traço no lugar do degrau, que afina nas pontas e tem um meio-tom embaixo
xb=p[:,0]; na=(p[:,1]<-.6)&(xb>BOCA[0])&(xb<BOCA[1])&(np.abs(p[:,2]+.48)<.16); s=(xb-BOCA.mean())/(BOCA[1]-BOCA[0])*2; dz=p[:,2]-np.polyval(curva,xb); gr=.0085*np.maximum(1-s**4,0)**.6+.001
novo=mistura(novo,novo*np.array([.70,.84,.72]),(ss(dz,-.055,-.030)*(1-ss(dz,-.004,.0)))*na*.8*(1-ss(np.abs(s),.8,1))); novo=mistura(novo,(.03,.21,.09),(1-ss(np.abs(dz),gr-.002,gr+.002))*na)
s_=.45*ss(oc,.22,.72); s_[p[:,1]<-.75]*=.5; novo=np.clip(novo*(1-s_[:,None]*(1-np.array([.45,.66,.62]))),0,1)
M.salvar(X,tem,novo); json.dump(olhos,open(X+'olhos.json','w')); np.savez(X+'pecas.npz',cor=cor[M.inv],bola=bola[M.inv],curl=curl[M.inv],folha=folha[M.inv],escuro=escuro[M.inv],pele=pele[M.inv],desenho=desenho[M.inv])
if '--foto' in sys.argv:
    M.objeto.data.vertices.foreach_set('co',M.W[M.inv].astype(np.float32).ravel()); M.objeto.data.update(); M.fotografar(X,[('a',-20,5),('b',-55,10)],1.0,(0,-.5,-.28)); M.fotografar(X,[('c',-30,15)])
    sc=bpy.context.scene; sc.display.shading.light='STUDIO'; sc.display.shading.color_type='SINGLE'
    for nome,az,cen,tam in(('d',-20,(0,-.5,-.28),1.0),('e',-75,(0,-.5,-.28),1.0),('f',-30,(0,0,0),2.1)):
        rr,el=math.radians(az),math.radians(8); dd=Vector((math.sin(rr)*math.cos(el),-math.cos(rr)*math.cos(el),math.sin(el))); sc.camera.data.ortho_scale=tam; sc.camera.location=Vector(cen)+dd*5; sc.camera.rotation_euler=(-dd).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=X+nome+'.png'; bpy.ops.render.render(write_still=True)
