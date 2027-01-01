"""O que a preparação de todo zumbi precisa: virar de frente, separar as peças que se soltam (com carne no
corte), espalhar o peso dos ossos sem atravessar os cortes e gravar para montar.mjs."""
import os,sys,json; sys.dont_write_bytecode=True; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from pintura import *
TINTAS={'carne':(.50,.07,.10),'osso':(.93,.88,.72),'pele':(.292,.522,.443)}
class Corpo:
    def __init__(s,entrada,pasta,giro,escala,base,tintas=TINTAS):
        s.X=pasta+'/'; M=s.M=Modelo(entrada); a=math.radians(giro); s.R=np.array([[np.cos(a),-np.sin(a),0],[np.sin(a),np.cos(a),0],[0,0,1]]); s.W=M.W@s.R.T; s.vn=M.vn@s.R.T; s.cor=M.cor; s.SC,s.BASE=escala,np.array(base); s.extra=[]; s.partes=np.zeros(M.k,int); s.manchas(tintas)
    def manchas(s,tintas):
        """Acha cantos sem uso na pintura para as cores dos cortes."""
        S,tem=s.M.S,s.M.pixels()[0]; I=np.pad(tem.astype(np.int64),((1,0),(1,0))).cumsum(0).cumsum(1); s.lugar={}; s.raio={}
        for nome,c in tintas.items():
            for L in(24,18,14,10,8,6):
                so=I[L:,L:]-I[:-L,L:]-I[L:,:-L]+I[:-L,:-L]; livre=np.argwhere(so==0)
                if len(livre): break
            y,x=livre[len(livre)//2]; s.lugar[nome]=((x+L/2)/S,(y+L/2)/S); s.raio[nome]=max(1,L/2-2)/S; s.M.P[y:y+L,x:x+L]=c; I=I+0; tem=tem.copy(); tem[y:y+L,x:x+L]=True; I=np.pad(tem.astype(np.int64),((1,0),(1,0))).cumsum(0).cumsum(1); print('canto',nome,L,(x,y))
    def acha(s,semente,livre): i=np.where(livre)[0]; return s.M.ligado(i[np.argmin(((s.W[i]-np.array(semente))**2).sum(1))],livre)
    def borra(s,v,n):
        for _ in range(n): v=s.M.media(v)
        return v
    def separa(s,mascara,parte): s.partes[s.borra(mascara.astype(float),40)>.5]=parte
    def migalhas(s,parte,semente,outra):
        """O que tem o número da peça, mas está solto dela, passa para `outra`."""
        dela=s.partes==parte; solto=dela&~s.acha(semente,dela); s.partes[solto]=np.broadcast_to(outra,dela.shape)[solto]; print('migalhas',parte,solto.sum())
    def corta(s):
        """Divide os triângulos entre as peças e repete os pontos da emenda, um para cada lado."""
        M=s.M; p=s.partes[M.T]; tp=np.where(p[:,1]==p[:,2],p[:,1],p[:,0]); n=tp.max()+1; ch=M.F.astype(np.int64)*n+tp[:,None]; u,f=np.unique(ch,return_inverse=True); s.F=f.reshape(-1,3); vi,s.vp=u//n,(u%n).astype(int)
        w=M.inv[vi].astype(np.int64)*n+s.vp; uw,iw=np.unique(w,return_inverse=True); s.inv=iw.ravel(); s.pp=(uw%n).astype(int); s.PW=s.W[uw//n]+s.pp[:,None]*np.array([1e-4,2e-4,3e-4]); # peças no mesmo lugar exato travariam a redução de triângulos
        s.N=s.vn[M.inv[vi]]; s.U=M.U[vi]; s.CW=s.cor[uw//n]; s.k=len(uw); s.T=s.inv[s.F]; s.tp=tp
        s.de=uw//n; s.e=np.unique(np.sort(np.concatenate([s.T[:,:2],s.T[:,1:],s.T[:,[0,2]]]),1),axis=0); s.pontos=[s.PW[s.inv]]; s.normais=[s.N]; s.uv=[s.U]; s.faces=[s.F]; s.n=len(s.inv)
    def bordas(s,parte):
        t=s.T[s.tp==parte]; d=np.concatenate([t[:,:2],t[:,1:],t[:,[2,0]]]); k=d[:,0].astype(np.int64)*s.k+d[:,1]; r=d[:,1].astype(np.int64)*s.k+d[:,0]; so=d[~np.isin(k,r)]; L=[]; prox={}; [prox.setdefault(a,[]).append(b) for a,b in so.tolist()]
        while prox:
            a=next(iter(prox)); l=[]; onde={}
            while True: # quando a linha passa de novo pelo mesmo ponto, ali se fecha uma volta
                if a in onde: i=onde[a]; L.append(l[i:]); [onde.pop(p) for p in l[i:]]; l=l[:i]
                if a not in prox: break
                onde[a]=len(l); l.append(a); s_=prox[a]; b=s_.pop()
                if not s_: del prox[a]
                a=b
        return sorted([l for l in L if len(l)>7],key=len,reverse=True)
    def tampa(s,parte,osso,fundo,tintas=('carne','pele')):
        """Fecha os buracos de uma peça. `fundo` é o quanto o meio da tampa maior sai no rumo dado."""
        for i,l in enumerate(s.bordas(parte)):
            if i==0: p=s.PW[l]; print('tampa',osso,len(l),'centro',p.mean(0).round(3),'raio',np.linalg.norm(p-p.mean(0),axis=1).mean().round(3))
            s.fecha(s.PW[l],fundo if i==0 else (0,0,0),osso,tintas[min(i,1)])
    def fecha(s,p,fundo,osso,tinta='carne'):
        c=p.mean(0); f=np.array(fundo); m=len(p); a=np.arange(m); b=(a+1)%m
        s.junta(np.vstack([p,c+(p-c)*.62+f*.7,c+f]),np.concatenate([np.stack([b,a,a+m],1),np.stack([b,a+m,b+m],1),np.stack([b+m,a+m,np.full(m,2*m)],1)]),tinta,osso)
    def junta(s,ps,fs,tinta,osso):
        fn=np.cross(ps[fs[:,1]]-ps[fs[:,0]],ps[fs[:,2]]-ps[fs[:,0]]); nn=np.zeros_like(ps); [np.add.at(nn,fs[:,j],fn) for j in range(3)]; nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-12
        d=ps-ps.mean(0); d/=np.abs(d).max()+1e-9; s.pontos.append(ps); s.normais.append(nn); s.uv.append(np.array(s.lugar[tinta])+d[:,:2]*s.raio[tinta]); s.faces.append(fs+s.n); s.extra.append((len(ps),osso)); s.n+=len(ps)
    def toco(s,a,b,r,osso):
        """Um osso de desenho, com a ponta arredondada, de `a` até `b`."""
        a,b=np.array(a,float),np.array(b,float); d=b-a; L=np.linalg.norm(d); d/=L; u=np.cross(d,[0,0,1.] if abs(d[2])<.9 else [1.,0,0]); u/=np.linalg.norm(u); v=np.cross(d,u); K=12; an=np.arange(K)*2*np.pi/K; anel=np.outer(np.cos(an),u)+np.outer(np.sin(an),v)
        perfil=[(0,.8),(.62,.75),(.76,1.35),(.9,1.45),(1,.9)]; ps=np.vstack([a+d*L*t+anel*r*q for t,q in perfil]+[[b+d*r*.25]]); fs=[]
        for i in range(len(perfil)-1):
            for j in range(K): x,y=i*K+j,i*K+(j+1)%K; fs+=[(x,y,x+K),(y,y+K,x+K)]
        o=(len(perfil)-1)*K; fs+=[(o+j,o+(j+1)%K,len(ps)-1) for j in range(K)]; s.junta(ps,np.array(fs),'osso',osso)
    def pesos(s,J,w,voltas):
        """`w`: peso inicial por ponto. As voltas amaciam as juntas sem passar de uma peça para a outra."""
        s.J=J; s.nomes=list(J); g=np.maximum(np.bincount(s.e.ravel(),minlength=s.k),1)[:,None]; e=s.e; livre=np.isin(s.pp,(0,))[:,None]
        for _ in range(voltas): m=np.stack([np.bincount(e[:,0],w[e[:,1],i],s.k)+np.bincount(e[:,1],w[e[:,0],i],s.k) for i in range(w.shape[1])],1)/g; w=np.where(livre,m,w)
        w=w/w.sum(1,keepdims=True); print({o:int((w[:,i]>.5).sum()) for i,o in enumerate(s.nomes)}); s.w=[w[s.inv]]
    def grava(s):
        for n,o in s.extra: # `o`: um osso só, ou o peso de cada ponto
            if isinstance(o,str): q=np.zeros((n,len(s.J))); q[:,s.nomes.index(o)]=1; o=q
            s.w.append(o)
        w=np.vstack(s.w); giro=lambda v:(lambda v:np.stack([v[...,0],v[...,2],-v[...,1]],-1))(np.asarray(v,float)); jogo=lambda p:giro(np.asarray(p,float)-s.BASE)*s.SC; s.jogo=jogo
        qi=np.argsort(-w,1)[:,:4]; ww=np.take_along_axis(w,qi,1); ww/=ww.sum(1,keepdims=True); qi=np.where(ww>0,qi,0); P=jogo(np.vstack(s.pontos)); U=np.vstack(s.uv); X=s.X; F=np.vstack(s.faces)
        P.astype('<f4').tofile(X+'P.bin'); giro(np.vstack(s.normais)).astype('<f4').tofile(X+'N.bin'); np.c_[U[:,0],1-U[:,1]].astype('<f4').tofile(X+'U.bin'); F.astype('<u4').tofile(X+'I.bin'); qi.astype('u1').tofile(X+'J.bin'); ww.astype('<f4').tofile(X+'W.bin')
        json.dump({o:dict(pai=p,pos=(jogo(c)-(jogo(s.J[p][1]) if p else 0)).tolist(),abs=jogo(c).tolist()) for o,(p,c) in s.J.items()},open(X+'bones.json','w')); json.dump([],open(X+'clips.json','w'))
        im=bpy.data.images.new('nova',s.M.S,s.M.S); im.pixels.foreach_set(np.dstack([s.M.P,np.ones((s.M.S,s.M.S))]).astype(np.float32).ravel()); im.filepath_raw=X+'pintura.jpg'; im.file_format='JPEG'; im.save(filepath=X+'pintura.jpg',quality=92)
        print('tamanho',P.min(0).round(3),P.max(0).round(3))
    def mapa(s,valor,nome):
        """Foto de conferência: pinta cada ponto com uma cor pelo número dado."""
        cores=np.array([(.6,.6,.6),(.9,.2,.2),(.2,.7,.2),(.2,.3,.9),(.9,.8,.1),(.8,.2,.8),(.1,.8,.8),(1,.5,.1),(.4,.2,.1),(.9,.6,.7),(.3,.5,.3),(.5,.5,1),(1,1,1),(.2,.2,.2),(.7,.9,.4)]); I=[]; R=520
        for ax,sg in((0,1),(1,1),(1,-1),(0,-1)): # frente, lado esquerdo, lado direito, costas
            h=s.W[:,0]*sg if ax==0 else s.W[:,1]*sg; d=(s.W[:,1]*sg if ax==0 else -s.W[:,0]*sg); x=((h+1.1)/2.2*R).astype(int).clip(0,R-1); y=((s.W[:,2]+1.1)/2.2*R).astype(int).clip(0,R-1); o=np.argsort(-d); im=np.ones((R,R,3))*.05; im[y[o],x[o]]=cores[np.asarray(valor)[o]%15]; I.append(im)
        A=np.hstack(I); n=bpy.data.images.new('m',A.shape[1],A.shape[0]); n.pixels=np.dstack([A,np.ones(A.shape[:2])]).astype(np.float32).ravel(); n.filepath_raw=s.X+nome+'.png'; n.file_format='PNG'; n.save()
