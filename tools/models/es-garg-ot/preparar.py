"""Prepara o Es-Garg-Ot a partir do original do Meshy, em duas peças: o corpo e a concha. Rode uma vez para cada uma.

O corpo ganha ossos na barra do pé, no tronco, na cabeça, no queixo, nas antenas e nos braços. Embaixo da concha o
original é oco: ali entram as costas verdes, com a cueca de corações que aparece quando ele é derrotado. Na concha,
cada cristal e cada placa tem um osso, para cair sozinho, e as rachaduras vão em um desenho à parte: vermelho, verde
e azul são a primeira, a segunda e a terceira etapa. Meio tom é risca e tom cheio é buraco. De resto, a forma e a
pintura são as do original.

    blender -b -P preparar.py -- <original.glb> <pasta de trabalho> corpo|concha"""
import os,sys; sys.path.insert(0,os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'zumbi'))
from corpo import *
TAU=2*np.pi
ENTRADA,PASTA,PECA=sys.argv[sys.argv.index('--')+1:][:3]; PARTE=dict(corpo=0,concha=1)[PECA]
C=Corpo(ENTRADA,PASTA,giro=0,escala=1.9,base=(0,.10,-.655),tintas={'escuro':(.13,.055,.07)}); M=C.M; W,cor=C.W,C.cor; x,y,z=W.T; r,g,b=cor.T; k=len(W)
# ---- a pintura vai para um quarto da folha, e as costas usam o quarto ao lado
S=M.S; H=S//2; P=np.zeros_like(M.P); P[:H,:H]=M.P.reshape(H,2,H,2,3).mean((1,3)); M.P=P; M.U=M.U*.5; C.lugar={n:(a*.5,b_*.5) for n,(a,b_) in C.lugar.items()}; C.raio={n:v*.5 for n,v in C.raio.items()}

# ---- a concha: o roxo e tudo o que está grudado nele
roxo=(b>.28)&(b>g+.15)&(r<b)&(g<.25); verde=(g>r+.03)&(g>b-.03)&(b>.15)&(g<.7); acima=z>np.interp(y,[-.3,-.2,-.05,.1,.25,.4,1],[0,-.02,-.10,-.24,-.40,-.50,-.53])
ENF={'cristal1':(.27,.46,.53),'cristal2':(.07,.79,.35),'cristal3':(.41,.48,.11),'cristal4':(-.23,.52,.52),'cristal5':(-.27,.12,.42),'cristal6':(.17,0,.19),'cristal7':(-.02,.87,-.25),'seta':(.32,.25,.27),'aviso':(.30,.08,-.05),'pare':(.30,.73,-.12)}
cent=np.array(list(ENF.values())); d=np.linalg.norm(W[:,None]-cent[None],axis=2); perto=d.argmin(1); dm=d.min(1); pare=C.acha(ENF['pare'],d[:,9]<.3) # a placa redonda já vem solta
enf=~roxo&(dm<.24)&((y>0)|((y>-.12)&(z>-.2)))&~(verde&(z<-.2)&(np.abs(x)<.27))&(acima|(dm<.17)); enf=(C.borra(enf*1.,12)>.5)|pare; perto[pare]=9
concha=C.acha((0,.5,.45),C.borra((roxo|enf)*1.,20)>.5)|pare; C.partes[:]=concha; enf&=concha; print('concha',concha.sum(),'enfeites',[int((enf&(perto==i)).sum()) for i in range(10)])

# ---- as partes do corpo
co=~concha; claro=(g>r+.03)&(g>.55)&(g>=b-.02); marrom=(r<.5)&(g<.2)&(b<.16)&(r>g); laranja=(r>.7)&(b<g+.05)&(g<.62)&(z<.05)
L=np.zeros(k,int); cab=co&(y<-.27)&(y>-.66)&(z>-.14)&(np.abs(x)<.23)&~marrom&~(laranja&(z<0)); L[cab]=1
L[C.acha((0,-.55,-.12),co&claro&(y<-.37)&(z<.06)&(z>-.42)&(np.abs(x)<.2))]=2
L[C.acha((.27,-.33,-.4),co&(x>.17)&(y<-.2)&(z<-.1)&~marrom&~((r>.7)&(b<.5)))]=3
L[C.acha((-.15,-.6,-.32),((g>r+.08)&(b>g-.06)&(b<.62)&(x<-.06)&(y<-.43)&(z<-.12)&(z>-.5))|(y<-.66))&co]=4
L[C.borra((co&(y<-.655)&~((g>r+.05)&(b>r+.05)))*1.,6)>.5]=5
L[C.acha((.045,-.415,.285),co&(z>.205)&(y>-.5)&(y<-.33))]=6; olho=C.acha((-.07,-.545,.195),co&(y<-.47)&(z>.12)&(r>.3)); L[olho]=7

tem=None
if PARTE==0:
    # ---- a pupila do olho menor veio quebrada: um círculo limpo, com brilho
    tem,at=M.pixels(olho*1.); p,no=at[:,:3],at[:,3]>.5; tinta=M.P[tem]; e=no&(tinta.max(1)<.35); c=np.median(p[e],0); creme=np.median(tinta[no&(tinta[:,0]>.85)],0); D=np.linalg.norm(p-c,axis=1); tinta[no]=creme; m=no&(D<.021); tinta[m]=(.02,.02,.03); m=no&(np.linalg.norm(p-c-np.array([.006,0,.008]),axis=1)<.008)&(D<.021); tinta[m]=(.95,.96,1); M.P[tem]=tinta; print('pupila',e.sum(),c.round(3))
    # ---- as costas pintadas: verde com pintas e a cueca branca de corações
    v_,u_=np.mgrid[0:H,0:H]/(H-1); Y=-.24+u_*1.0; A=(v_-.5)*1.0; I=np.ones((H,H,3))*np.array([.29,.47,.395]); rng=np.random.default_rng(5)
    I*=(1-.22*ss(np.abs(A),.22,.5))[...,None]
    for py,pa,pr in((-.10,.10,.05),(-.02,-.16,.035),(.02,.24,.04),(.06,.02,.028),(-.14,-.05,.03),(.70,.05,.03)): q=ss(-np.hypot((Y-py),(A-pa)*1.15),-pr-.006,-pr)[...,None]; I=I*(1-q)+np.array([.19,.36,.26])*q
    topo=.13+.05*(np.abs(A)/.5)**2; fim=.66-.30*ss(np.abs(A),.16,.46); pano=(Y>topo)&(Y<fim); I[pano]=(.94,.95,.96); I[pano&(Y<topo+.045)]=(.80,.85,.93); I[pano&(Y<topo+.045)&(((A*70)%1)<.28)]=(.66,.73,.86)
    for i in range(7):
        for j in range(9):
            a,c_=(Y-(.245+.10*i)),(A-(-.44+.11*j+.055*(i%2))); t=.15*((i*3+j*5)%5-2); a,c_=a*np.cos(t)-c_*np.sin(t),a*np.sin(t)+c_*np.cos(t); X_,Y_=c_/.027,-a/.027+.1; q=(X_**2+Y_**2-1)**3-X_**2*Y_**3<0; I[q&pano&(Y>topo+.05)]=(.87,.10,.17)
    for lim in(topo,fim): I[np.abs(Y-lim)<.006]=(.10,.12,.14)
    M.P[:H,H:]=I
else:
    # ---- rachaduras: de cada pancada sai um buraco lascado e vários raios tortos que se dividem. Elas ficam debaixo do que cai
    tem,at=M.pixels(M.vn); p=at[:,:3]; solto=M.pixels(C.borra(enf*1.,3))[1][:,3]>.3; rng=np.random.default_rng(11); casca=np.where(concha&~enf)[0]; kd=KDTree(len(casca)); [kd.insert(q,i) for i,q in enumerate(W[casca].tolist())]; kd.balance(); pele=lambda q:casca[kd.find(q.tolist())[1]]
    etapas=(((.32,.08,-.05),.060,.30),((.14,.02,.26),.030,.20)),(((.32,.72,-.10),.070,.34),((.38,.48,.10),.045,.26),((-.20,.50,.46),.055,.34)),(((.31,.26,.24),.085,.42),((.10,.22,.48),.050,.36),((.36,.42,-.28),.055,.34),((-.40,.20,.15),.070,.40))
    V=np.zeros((len(p),3))
    def raio(q,d,comp,larg,lista,filhos):
        n=max(4,int(comp/.018)); passo=comp/n
        for i in range(n):
            v=pele(q); no=M.vn[v]; d=d+rng.normal(size=3)*.42; d=d-no*(d@no); d/=np.linalg.norm(d); fim=W[pele(q+d*passo)]; l=larg*(1-i/n)+.0022
            for s in np.linspace(0,1,6): lista.append((*(q+(fim-q)*s),l))
            if filhos and i in(n//3,2*n//3): raio(fim,np.cross(no,d)*rng.choice([-1,1])*.9+d*.6,comp*.42,l*.75,lista,False)
            q=fim
    for i,golpes in enumerate(etapas):
        for c,R,comp in golpes:
            v=pele(np.array(c)); o,no=W[v],M.vn[v]; a=np.cross(no,(0,0,1.)); a/=np.linalg.norm(a); b_=np.cross(no,a); m=np.where(((p-o)**2).sum(1)<(comp+R)**2)[0]; q=p[m]-o; an=np.arctan2(q@b_,q@a)/TAU%1; k_=9; h=np.append(rng.uniform(.62,1.25,k_),0); h[-1]=h[0]; borda=R*np.interp(an*k_,np.arange(k_+1),h); r_=np.linalg.norm(q,axis=1); val=np.where(r_<borda-.009,1,np.where(r_<borda+.004,.5,0)); lista=[]
            for j in range(7): t=TAU*(j+rng.uniform(-.3,.3))/7; u=a*np.cos(t)+b_*np.sin(t); raio(o+u*R*.8,u,comp*rng.uniform(.6,1.),.0085,lista,True)
            l=np.array(lista); kl=KDTree(len(l)); [kl.insert(w_,z_) for z_,w_ in enumerate(l[:,:3].tolist())]; kl.balance(); f=[kl.find(w_) for w_ in p[m].tolist()]; risca=np.array([w_[2] for w_ in f])<l[[w_[1] for w_ in f],3]; V[m,i]=np.maximum(V[m,i],np.where(risca,np.maximum(val,.5),val))
    V[solto]=0; R=np.zeros((S,S,3),np.float32); R[tem]=V
    ig=bpy.data.images.new('rachas',S,S); ig.pixels.foreach_set(np.dstack([R,np.ones((S,S),np.float32)]).ravel()); ig.filepath_raw=C.X+'rachas.jpg'; ig.file_format='JPEG'; ig.save(filepath=C.X+'rachas.jpg',quality=95)

# ---- malha e ossos
C.corta(); de=C.de; x,y,z=C.PW.T
if PARTE==1:
    J={'raiz':(None,(0,.10,-.655)),'concha':('raiz',(0,.35,.05))}
    for i,n in enumerate(ENF): # cada enfeite encolhe para o meio da sua base, e assim fecha o próprio buraco
        m=enf&(perto==i); a=m[M.e]; borda=M.e[a[:,0]!=a[:,1]]; J[n]=('concha',tuple(W[borda].mean((0,1)) if len(borda) else W[casca[np.argmin(((W[casca]-W[m].mean(0))**2).sum(1))]]))
    w=np.zeros((C.k,len(J))); w[:,1]=1; m=enf[de]&(C.pp==1); w[m]=0; w[m,2+perto[de][m]]=1; C.tampa(1,'concha',(0,0,.10),('escuro','escuro')); voltas=0
else:
    J={'raiz':(None,(0,.10,-.655)),'corpo':('raiz',(0,.10,-.55)),**{f'pe{i+1}':('raiz',(0,a,-.60)) for i,a in enumerate((-.45,-.17,.11,.39,.67))},'tronco':('corpo',(0,-.14,-.42)),'cabeca':('tronco',(.02,-.36,-.10)),'queixo':('cabeca',(.04,-.38,-.06)),'anteE':('cabeca',(.035,-.41,.18)),'anteD':('cabeca',(-.0,-.46,.17)),'bracoE':('tronco',(.25,-.24,-.24)),'bracoD':('tronco',(-.15,-.44,-.25)),'placa':('bracoD',(-.155,-.69,-.34)),'costas':('corpo',(0,.25,-.50))}
    N={o:i for i,o in enumerate(J)}; w=np.zeros((C.k,len(J))); pe=1-ss(z,-.60,-.50); t=ss(-y,.06,.28)*ss(z,-.58,-.44); w[:,N['tronco']]=(1-pe)*t; w[:,N['corpo']]=(1-pe)*(1-t); on=np.array([J[f'pe{i}'][1][1] for i in range(1,6)]); q=np.interp(y,on,np.arange(5)); i0=np.clip(q.astype(int),0,3); li=np.arange(C.k); w[li,N['pe1']+i0]+=pe*(1-q+i0); w[li,N['pe1']+i0+1]+=pe*(q-i0)
    for i,o in enumerate(('cabeca','queixo','bracoE','bracoD','placa','anteE','anteD')): m=L[de]==i+1; w[m]=0; w[m,N[o]]=1
    # as costas: um lombo de lesma que sai do colete e morre no rabo
    ys=np.linspace(-.24,.76,49); q=lambda v:np.interp(ys,[-.24,-.1,.1,.3,.5,.65,.76],v); suave=lambda v:np.convolve(np.pad(v,4,'edge'),np.ones(9)/9,'valid'); topo_,larg=suave(q([-.03,.09,.13,.07,-.10,-.30,-.50])),suave(q([.19,.26,.30,.31,.28,.22,.06])); n=33; an=np.linspace(np.pi+.25,-.25,n); baixo=-.47
    ps=np.array([(np.cos(a)*l,y_,baixo+(t_-baixo)*np.sin(a)) for y_,t_,l in zip(ys,topo_,larg) for a in an]); uv=np.array([(.5+.5*(i/48*.992+.004),.5*(j/(n-1)*.992+.004)) for i in range(49) for j in range(n)]); f=[]
    for i in range(48):
        for j in range(n-1): a=i*n+j; f+=[(a,a+1,a+n),(a+1,a+n+1,a+n)]
    f=np.array(f); nf=np.cross(ps[f[:,1]]-ps[f[:,0]],ps[f[:,2]]-ps[f[:,0]]); f=f if nf[:,2].sum()>0 else f[:,::-1]; C.junta(ps,f,'escuro','costas'); C.uv[-1]=uv; voltas=30
C.pesos(J,w,voltas)
# ---- fica só a peça pedida
fica=C.faces[0][C.tp==PARTE]; u,f=np.unique(fica,return_inverse=True); n0=len(C.pontos[0]); C.faces=[f.reshape(-1,3)]+[q-n0+len(u) for q in C.faces[1:]]
for l in(C.pontos,C.normais,C.uv,C.w): l[0]=l[0][u]
C.grava(); print('OSSOS',json.dumps({o:np.round(C.jogo(p),3).tolist() for o,(_,p) in J.items()}))
