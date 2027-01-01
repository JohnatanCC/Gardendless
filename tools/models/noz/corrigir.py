"""Corrige o modelo do Meshy da Noz sem mudar o jeito dela: silhueta, olhos tortinhos, sorriso e cores são os
do original.

A casca veio cheia de gomos esculpidos. O corpo vira uma superfície lisa e o relevo que saiu, medido ponto a
ponto, passa para a pintura: sulco escuro entre as placas, sombra embaixo de cada uma e luz em cima. Olhos,
sobrancelhas e boca também ficam só no desenho. As pupilas saem da pintura, porque o jogo desenha as que
acompanham o olhar, e o rosto fantasma das costas é apagado.

    blender -b -P corrigir.py -- <original.glb> <pasta de trabalho> [--foto]
"""
import os,sys,json; sys.dont_write_bytecode=True; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from pintura import *
ARG=[a for a in sys.argv[sys.argv.index('--')+1:] if a[:2]!='--']; ENTRADA,X=ARG[0],ARG[1]+'/'
M=Modelo(ENTRADA); W,cor,k=M.W,M.cor,M.k; W0=W.copy(); vn0=M.vn.copy(); r,g,b=cor.T; frente=W[:,1]<-.2
CLARO,ESCURO=np.array([.906,.627,.180]),np.array([.796,.455,.043]); MEIO=np.array([0,0,-.1])
def cresce(m,n):
    m=m.copy()
    for _ in range(n): a=m[M.e]; m[M.e[a.any(1)].ravel()]=True
    return m
def borra(v,n):
    for _ in range(n): v=M.media(v)
    return v

# ---- peças do rosto, achadas pela cor
perto=lambda m,p:(lambda i:i[np.argmin(((W[i]-p)**2).sum(1))])(np.where(m)[0])
branco=(cor.min(1)>.8)&frente; olho=[M.ligado(perto(branco,np.array(p)),branco) for p in((-.30,-.60,.2),(.33,-.55,.22))]
preto=(cor.max(1)<.3)&frente; print('olhos',olho[0].sum(),olho[1].sum(),'preto',preto.sum())
# o rosto é a área em volta de olhos, sobrancelhas e boca: ali o relevo é desenho, e não casca
rosto=(np.hypot(W[:,0]/.56,(W[:,2]-.29)/.47)<1)&frente

# ---- corpo liso: a curva que melhor acompanha o original, sem os gomos
d=W-MEIO; raio=np.linalg.norm(d,axis=1); u=d/raio[:,None]; GRAU=5
exp=[(i,j,n-i-j) for n in(GRAU,GRAU-1) for i in range(n+1) for j in range(n+1-i)]
def termos(q):
    p=[np.stack([q[:,c]**i for i in range(GRAU+1)]) for c in range(3)]; return np.stack([p[0][i]*p[1][j]*p[2][l] for i,j,l in exp],1)
bom=np.where(~cresce(olho[0]|olho[1]|preto,14))[0]; am=np.random.default_rng(1).choice(bom,70000,replace=False)
coef=np.linalg.lstsq(termos(u[am]),raio[am],rcond=1e-9)[0]; liso=np.concatenate([termos(q)@coef for q in np.array_split(u,20)])
alto=raio-liso; W[:]=MEIO+u*liso[:,None]; M.normais(); M.vn=np.stack([borra(M.vn[:,i],12) for i in range(3)],1); M.vn/=np.linalg.norm(M.vn,axis=1)[:,None]; print('relevo tirado: de',alto.min().round(3),'a',alto.max().round(3),'silhueta',W.min(0).round(2),W.max(0).round(2))

# ---- relevo que saiu, em três leituras: sulco, lado da luz e altura
fino=borra(alto,6); sulco=borra(fino,160)-fino; LUZ=np.array([-.38,-.42,.82]); LUZ/=np.linalg.norm(LUZ)
n1=np.stack([borra(vn0[:,i],8) for i in range(3)],1); n1/=np.linalg.norm(n1,axis=1)[:,None]; lado=(n1-M.vn)@LUZ
casca=1-borra(cresce(rosto,2).astype(float),60); print('sulco',np.percentile(sulco,[50,90,97,99.5]).round(4),'lado',np.percentile(lado,[1,5,20,50,80,95,99]).round(3))

# contorno de noz: volta só um ondulado largo do original. A luz continua a do corpo liso
W+=u*(borra(alto,450)*.8*casca)[:,None]; print('ondulado',np.abs(borra(alto,450)*.8*casca).max().round(3))

# ---- rosto fantasma das costas: ilhas escuras no meio do claro
esc=(g<.56)&(W[:,1]>.0); visto=np.zeros(k,bool); fantasma=np.zeros(k,bool); peca=[]
while (esc&~visto).any():
    a=M.ligado(np.where(esc&~visto)[0][0],esc); visto|=a
    if a.sum()>60: peca.append(a)
    if len(peca)>25: break
for a in peca:
    q=W0[a].mean(0)
    if a.sum()<30000 and q[2]>-.05: fantasma|=a; print('fantasma',a.sum(),q.round(2))
casca*=1-borra(cresce(fantasma,28).astype(float),40); fantasma=borra(cresce(fantasma,12).astype(float),4)

# ---- pintura
tem,a=M.pixels(sulco[:,None],lado[:,None],casca[:,None],fantasma[:,None]); p=a[:,:3]; sul,lad,cas,fan=a[:,3:7].T; c=M.P[tem].astype(float)
novo=mistura(c,CLARO,ss(fan,.15,.5))
# boca redesenhada no mesmo lugar e com a mesma curva: esticada no rosto liso, a do original serrilha
m=M.ligado(perto(preto,np.array([.031,-.598,.049])),preto); q=W[m]; A,B=q[q[:,0].argmin()],q[q[:,0].argmax()]; m0=(A+B)/2; larg=np.hypot(*(B-A)[[0,2]])/2; ex=(B-A)[[0,2]]/larg/2; v=p[:,[0,2]]-m0[[0,2]]; s,t=v@ex/larg,v@np.array([-ex[1],ex[0]]); print('boca',A.round(3),B.round(3))
novo=mistura(novo,CLARO,(1-ss(np.hypot(s/1.35,(t+.025)/.075),.85,1))*(p[:,1]<-.3)); arco=np.maximum(1-s*s,0); cima,meio,baixo=-.014*arco,-.046*arco,-.064*arco; na=(p[:,1]<-.3)&(np.abs(s)<1)
faixa=lambda a_,b_:ss(t,b_-.0015,b_+.0015)*(1-ss(t,a_-.0015,a_+.0015))*na
novo=mistura(novo,(.74,.37,.03),faixa(cima,baixo)); novo=mistura(novo,(.10,.035,.02),faixa(cima,meio))
olhos=[]
for m in olho:
    q=W[m]; ce=q.mean(0); n_=M.vn[m].mean(0); n_/=np.linalg.norm(n_); dr=np.cross([0,0,1],n_); dr/=np.linalg.norm(dr); dr*=np.sign(dr[0]); up=np.cross(n_,dr); up*=np.sign(up[2]); s,t=(q-ce)@dr,(q-ce)@up
    ce=ce+dr*(s.max()+s.min())/2+up*(t.max()+t.min())/2; rai=((t.max()-t.min())/2,(s.max()-s.min())/2); olhos.append(dict(c=ce.tolist(),dir=dr.tolist(),up=up.tolist(),r=rai,t=0.)); print('olho',ce.round(3),'raios',np.round(rai,3))
    # branco limpo, sem a pupila, e um contorno quente que fica no lugar da sombra do relevo
    D=p-ce; s,t,f=D@dr,D@up,D@n_; R=np.hypot(s/rai[1],t/rai[0]); aqui=np.abs(f)<.12; fora=(R-1)*np.mean(rai)
    novo=mistura(novo,(.99,.985,.96),(1-ss(R,.985,1.0))*aqui)
    linha=.013+.007*ss(t/rai[0],-.6,.9); novo=mistura(novo,(.50,.235,.02),ss(fora,-.004,.001)*(1-ss(fora,linha,linha+.005))*aqui)
# placas: meio-tom embaixo, luz em cima e o sulco por último, com borda firme como o resto do desenho
sombra=ss(-lad,.10,.17)*cas; fundo=ss(-lad,.30,.38)*cas; luz=ss(lad,.13,.20)*cas; risco=ss(sul,.0085,.0125)*cas; claro=ss(novo[:,1],.48,.60)
novo=novo*(1-sombra[:,None]*(1-np.array([.90,.80,.62]))); novo=novo*(1-fundo[:,None]*(1-np.array([.90,.80,.65])))
novo=mistura(novo,CLARO*(1-claro[:,None])*.97+np.array([.985,.76,.33])*claro[:,None],luz*(.55+.2*claro))
novo=mistura(novo,(.53,.255,.02),risco*.9)
# sombra larga: o pé da noz escurece perto da terra
pe=1-ss(p[:,2],-.95,-.5); novo=np.clip(novo*(1-pe[:,None]*(1-np.array([.86,.76,.62]))),0,1)
M.salvar(X,tem,novo); json.dump(olhos,open(X+'olhos.json','w'))
# ---- rachaduras de quando ela apanha, em um desenho à parte. Vermelho: as primeiras; verde: as do fim; azul: o
# miolo claro onde a casca lascou. Cada linha é uma lista de pontos (x, z) vistos de frente
def linha_(pts,larg0):
    pts=np.array(pts); q=p[:,[0,2]]; L=len(pts)-1; r_=np.zeros(len(p))
    for i in range(L):
        a_,b_=pts[i],pts[i+1]; ab=b_-a_; h=np.clip((q-a_)@ab/(ab@ab),0,1); d_=np.linalg.norm(q-a_-h[:,None]*ab,axis=1); lg=larg0*(1-(i+h)/L*.85); r_=np.maximum(r_,1-ss(d_,lg-.002,lg+.003))
    return r_*(p[:,1]<-.02)
PRIMEIRAS=[([(.06,.95),(.02,.86),(.09,.80),(.03,.71),(.08,.65),(.045,.57)],.018),([(.09,.80),(.17,.76),(.19,.70)],.010),([(-.74,-.02),(-.62,.03),(-.57,-.05),(-.46,-.02),(-.40,-.10),(-.31,-.08)],.017),([(-.57,-.05),(-.55,-.15),(-.48,-.20)],.010)]
ULTIMAS=[([(-.55,.62),(-.47,.55),(-.50,.47),(-.44,.44)],.016),([(.72,-.12),(.60,-.06),(.54,-.16),(.42,-.11),(.35,-.21),(.22,-.17),(.16,-.26),(.05,-.24)],.021),([(.54,-.16),(.52,-.29),(.44,-.35),(.46,-.45)],.013),([(-.30,-.93),(-.34,-.78),(-.24,-.70),(-.30,-.56),(-.20,-.47),(-.25,-.36)],.020),([(-.24,-.70),(-.12,-.66),(-.08,-.57)],.012)]
LASCAS=[(-.36,.74,.13,.075,.6),(.60,.34,.05,.12,-.3),(-.62,-.45,.07,.11,.2)]
um=np.max([linha_(*q) for q in PRIMEIRAS],0); dois=np.max([linha_(*q) for q in ULTIMAS],0); lasca=np.zeros(len(p))
for cx,cz,rx,rz,gi in LASCAS:
    q=p[:,[0,2]]-(cx,cz); s,t=q[:,0]*np.cos(gi)+q[:,1]*np.sin(gi),q[:,1]*np.cos(gi)-q[:,0]*np.sin(gi); an=np.arctan2(t/rz,s/rx); lasca=np.maximum(lasca,(1-ss(np.hypot(s/rx,t/rz)*(1+.13*np.sign(np.sin(an*5))*np.abs(np.sin(an*5))**.6),.80,1.0))*(p[:,1]<-.02))
S=M.S; im_=np.zeros((S,S,3),np.float32); im_[tem]=np.stack([um,dois,lasca],1); im_=im_.reshape(S//2,2,S//2,2,3).max((1,3)); ig=bpy.data.images.new('rachas',S//2,S//2); ig.pixels.foreach_set(np.concatenate([im_,np.ones((S//2,S//2,1),np.float32)],2).ravel()); ig.filepath_raw=X+'rachas.jpg'; ig.file_format='JPEG'; ig.save(filepath=X+'rachas.jpg',quality=88)
if '--foto' in sys.argv:
    sc=bpy.context.scene; co=np.empty(len(M.V)*3,np.float32); co[:]=M.W[M.inv].ravel(); M.objeto.data.vertices.foreach_set('co',co); M.objeto.data.update()
    M.fotografar(X,[('a',0,5),('b',-30,10),('c',-65,10),('d',150,10)]); sc.display.shading.light='STUDIO'; sc.display.shading.color_type='SINGLE'
    for nome,az in(('e',-30),('f',-65)):
        rr,el=math.radians(az),math.radians(10); dd=Vector((math.sin(rr)*math.cos(el),-math.cos(rr)*math.cos(el),math.sin(el))); sc.camera.location=dd*5; sc.camera.rotation_euler=(-dd).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=X+nome+'.png'; bpy.ops.render.render(write_still=True)
