"""Corrige o modelo do Meshy da Duplaervilha sem mudar o jeito dela: silhueta, olhos tortos, sobrancelhas,
pintas, folhas, luzes e cores são os do original.

O contorno e o brilho dos olhos e as nervuras das folhas vieram cavados na malha: ali a superfície fica lisa e
o desenho continua só na pintura. O brilho dos olhos sai, porque o jogo desenha um que acompanha o olhar, e a
sujeira cinza em volta deles e os riscos claros das folhas somem.

    blender -b -P corrigir.py -- <original.glb> <pasta de trabalho> [--foto]
"""
import os,sys,json; sys.dont_write_bytecode=True; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from pintura import *
ARG=[a for a in sys.argv[sys.argv.index('--')+1:] if a[:2]!='--']; ENTRADA,X=ARG[0],ARG[1]+'/'
M=Modelo(ENTRADA); W,cor,k,e=M.W,M.cor,M.k,M.e; W0=W.copy(); r,g,b=cor.T
def cresce(m,n):
    m=m.copy()
    for _ in range(n): a=m[e]; m[e[a.any(1)].ravel()]=True
    return m
def borra(v,n):
    for _ in range(n): v=M.media(v)
    return v
def perto(m,c): i=np.where(m)[0]; return i[np.argmin(((W0[i]-c)**2).sum(1))]
def arvore(q):
    kd=KDTree(len(q)); [kd.insert(a,i) for i,a in enumerate(q.tolist())]; kd.balance(); return kd
def distancia(m,q,ate):
    kd=arvore(W0[m]); lo,hi=W0[m].min(0)-ate,W0[m].max(0)+ate; d=np.full(len(q),9.); i=np.where(((q>lo)&(q<hi)).all(1))[0]; d[i]=[kd.find(a)[2] for a in q[i].tolist()]; return d
def conta(nome,m): q=W0[m]; print(nome,m.sum(),q.min(0).round(2),q.max(0).round(2))

# ---- peças, achadas pela cor
tinta=(g-r<.09)&(cor.max(1)<.3); branco=cor.min(1)>.6; cinza=(np.abs(g-r)<.09)&(g-b<.14); rosto=(W0[:,1]<-.1)&(W0[:,2]>-.2)
LUGAR=((.109,-.422,.12),(.45,-.29,.24)); olho=[M.ligado(perto(tinta,np.array(c)),(tinta|branco)&rosto) for c in LUGAR]; [conta('olho',m) for m in olho]
folha=(r<.16)&(g<.56)&(g-r>.09); sobr=np.zeros(k,bool)
for c in((.033,-.408,.323),(.393,-.234,.525)): sobr|=M.ligado(perto(folha,np.array(c)),folha&rosto)
conta('sobrancelhas',sobr); pele=~folha&~tinta&~branco
BOCA=np.array([.583,-.413,-.014]); aro=M.ligado(perto(folha,BOCA),folha&rosto); q=W0[aro]-W0[aro].mean(0); val,vec=np.linalg.eigh(np.cov(q.T)); print('aro',W0[aro].mean(0).round(3),val.round(4),vec.T.round(3).tolist())

# ---- olhos lisos: a cabeça passa por baixo deles sem degrau
C0=np.array([.16,.06,.17]); d=W-C0; raio=np.linalg.norm(d,axis=1); u=d/raio[:,None]
exp=[(i,j,n-i-j) for n in(4,3) for i in range(n+1) for j in range(n+1-i)]
def termos(q): p=[np.stack([q[:,c]**i for i in range(5)]) for c in range(3)]; return np.stack([p[0][i]*p[1][j]*p[2][l] for i,j,l in exp],1)
os_=olho[0]|olho[1]; focinho=np.linalg.norm(W0-np.array([.52,-.36,.0]),axis=1)<.33
bom=np.where(pele&(raio<.62)&(W0[:,2]>-.25)&~cresce(sobr|folha,14)&~cresce(os_,14)&~focinho)[0]; am=np.random.default_rng(1).choice(bom,min(len(bom),50000),replace=False); ok=np.ones(len(am),bool)
for _ in range(5): coef=np.linalg.lstsq(termos(u[am[ok]]),raio[am[ok]],rcond=1e-6)[0]; res=raio[am]-termos(u[am])@coef; ok=np.abs(res)<2.5*np.std(res[ok])+1e-4
print('curva da cabeca',np.std(res[ok]).round(4)); i=np.where(cresce(os_,34)&~sobr)[0]; alto=raio[i]-termos(u[i])@coef
print('altura nos olhos',[np.percentile(raio[m]-termos(u[m])@coef,[2,25,50,75,98]).round(3).tolist() for m in olho])
# cada olho sai do seu próprio plano curvo: uma folha lisa ajustada a ele, que encontra a pele na borda
luzes=[] # a luz vem da superfície lisa, porque a malha dobra nas paredes do contorno
for m in olho:
    j=np.where(cresce(m,30)&~sobr&(distancia(m,W0,.075)<.07))[0]; ce=W0[m].mean(0); n_=M.vn[m].mean(0); n_/=np.linalg.norm(n_); dr=np.cross([0,0,1],n_); dr/=np.linalg.norm(dr); up=np.cross(n_,dr)
    def base(q): s,t=(q-ce)@dr,(q-ce)@up; return np.stack([np.ones_like(s),s,t,s*s,s*t,t*t],1)
    h=(W[j]-ce)@n_; dm=distancia(m,W0[j],.09); fora=(dm>.030)&(h>-.2)&pele[j]&(M.vn[j]@n_>.35); usa=fora&(np.abs(h)<.12); z=np.ones(usa.sum(),bool); B_=base(W[j])
    for _ in range(4): cf=np.linalg.lstsq(B_[usa][z],h[usa][z],rcond=None)[0]; rs=h[usa]-B_[usa]@cf; z=np.abs(rs)<2*np.std(rs[z])+1e-4
    dif=h-B_@cf; w=(1-ss(dm,.016,.05))*(1-ss(np.abs(dif),.03,.07))*np.where(dm<.012,1,ss(M.vn[j]@n_,.0,.3)); print('olho liso: erro',np.std(rs[z]).round(4),'relevo',np.percentile(dif[dm<.02],[1,50,99]).round(3)); W[j]-=(w*dif)[:,None]*n_; s,t=(W[j]-ce)@dr,(W[j]-ce)@up; nl=n_-np.outer(cf[1]+2*cf[3]*s+cf[4]*t,dr)-np.outer(cf[2]+cf[4]*s+2*cf[5]*t,up); luzes.append((j,w,nl/np.linalg.norm(nl,axis=1)[:,None]))
def acomoda(m,vezes):
    global W
    eb=e[cresce(m,1)[e].any(1)]; gb=np.maximum(np.bincount(eb.ravel(),minlength=k),1)[:,None]; i=np.where(m)[0]
    for _ in range(vezes): s=np.stack([np.bincount(eb[:,0],W[eb[:,1],c],k)+np.bincount(eb[:,1],W[eb[:,0],c],k) for c in range(3)],1)/gb; W[i]+=.6*(s[i]-W[i])

# ---- nervuras: só o sulco é preenchido, e a folha continua com a forma dela
verde=folha&~sobr&~aro&((W0[:,2]<-.6)|((W0[:,0]<.0)&(W0[:,1]>-.05)&(W0[:,2]>-.2)))
W1=W.copy(); mexe=cresce(verde,6)
for it in range(60): W1=np.where(mexe[:,None],W1+.5*(np.stack([M.media(W1[:,c]) for c in range(3)],1)-W1),W1)
fundo=((W-W1)*M.vn).sum(1); print('sulco',np.percentile(fundo[verde],[.5,2,5,10,50,90,98]).round(4)); outra=cresce(~verde,7); quina=cresce(verde&(fundo>.0024),1)
sulco=verde&(fundo<-.0007)&(fundo>-.012)&~outra; faixa=cresce(sulco,11)&verde&~outra&~quina; print('nervuras',sulco.sum(),faixa.sum())
eb=e[cresce(faixa,2)[e].any(1)]; gb=np.maximum(np.bincount(eb.ravel(),minlength=k),1); lap=lambda v:(np.bincount(eb[:,0],v[eb[:,1]],k)+np.bincount(eb[:,1],v[eb[:,0]],k))/gb-v; idx=np.where(faixa)[0]
for c in range(3):
    v=W[:,c].copy()
    for _ in range(260): v[idx]+=.8*lap(v)[idx]
    W[:,c]=v
acomoda(cresce(faixa,8)&verde&~outra&~quina,45); M.W=W
print('maior mudanca nas folhas',np.linalg.norm(W-W0,axis=1)[faixa].max().round(3)); M.normais(); vs=np.stack([borra(M.vn[:,c],3) for c in range(3)],1); vs/=np.linalg.norm(vs,axis=1)[:,None]+1e-9; w=borra(cresce(faixa,3).astype(float),4)[:,None]; M.vn=M.vn*(1-w)+vs*w
for j,w,nl in luzes: w=ss(w,.05,.6)[:,None]; M.vn[j]=M.vn[j]*(1-w)+nl*w
M.vn=np.where(cresce(os_,12)[:,None]&~sobr[:,None],np.stack([borra(M.vn[:,c],2) for c in range(3)],1),M.vn); M.vn/=np.linalg.norm(M.vn,axis=1)[:,None]+1e-9

# ---- pintura
sombra=M.sombra(amostras=5000,raios=28); tem,a=M.pixels(W0,sombra[:,None],verde.astype(float)[:,None]); p=a[:,3:6]; oc,ve=a[:,6:8].T; novo=M.P[tem].astype(float); SOMBRA=np.array([.278,.565,.275])
olhos=[]
for m in olho:
    dm=distancia(m,p,.07); R,G,B2=novo.T; suja=(dm<.06)&(dm>=.007)&(G-R<.16)&(G-B2<.2); beira=distancia(sobr,p,.03)<.022; novo[suja&~beira]=SOMBRA; novo[(suja&beira)|((dm<.007)&(G-R<.2)&~((G-R>.09)&beira))]=(.085,.055,.040)
    n_=M.vn[m].mean(0); n_/=np.linalg.norm(n_); dr=np.cross([0,0,1],n_); dr/=np.linalg.norm(dr); up=np.cross(n_,dr); q=W[m]; ce=q.mean(0); s,t=(q-ce)@dr,(q-ce)@up
    ce=ce+dr*(s.max()+s.min())/2+up*(t.max()+t.min())/2; br=m&(cor.min(1)>.8); q=W[br]-ce; olhos.append(dict(c=ce.tolist(),dir=dr.tolist(),up=up.tolist(),r=[float(np.ptp(s)/2),float(np.ptp(t)/2)],brilho=[float((q@v).mean()) for v in(dr,up)],tam=[float(np.ptp(q@v)/2) for v in(dr,up)])); print('olho',{k_:np.round(v_,3).tolist() for k_,v_ in olhos[-1].items()})
# riscos claros nas folhas: levam o verde delas
risco=(ve>.95)&((novo[:,0]>.17)|(novo[:,1]>.5)); novo[risco]=np.median(cor[verde],0); print('riscos',risco.sum())
s_=.42*ss(oc,.2,.75); novo=np.clip(novo*(1-s_[:,None]*(1-np.array([.52,.68,.56]))),0,1)
M.salvar(X,tem,novo,sobra=24); json.dump(olhos,open(X+'olhos.json','w')); np.savez(X+'pecas.npz',folha=folha[M.inv],sobr=sobr[M.inv],aro=aro[M.inv])
if '--foto' in sys.argv:
    M.objeto.data.vertices.foreach_set('co',M.W[M.inv].astype(np.float32).ravel()); M.objeto.data.update(); M.fotografar(X,[('a',0,8)]); M.fotografar(X,[('b',0,8)],.95,(.2,-.3,.2)); M.fotografar(X,[('c',0,35)])
    sc=bpy.context.scene; sc.display.shading.light='STUDIO'; sc.display.shading.color_type='SINGLE'
    for nome,az,alt_,cen,tam in(('d',0,8,(.2,-.3,.2),.95),('e',0,20,(0,0,0),2.1),('f',45,8,(.2,-.3,.2),.95)):
        rr,el=math.radians(az),math.radians(alt_); dd=Vector((math.sin(rr)*math.cos(el),-math.cos(rr)*math.cos(el),math.sin(el))); sc.camera.data.ortho_scale=tam; sc.camera.location=Vector(cen)+dd*5; sc.camera.rotation_euler=(-dd).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=X+nome+'.png'; bpy.ops.render.render(write_still=True)
