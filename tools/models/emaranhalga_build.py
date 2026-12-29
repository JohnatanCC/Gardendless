import sys,json,struct,io
from scipy.interpolate import splprep,splev
import sys;sys.path.insert(0,'.')
from rend import *
import scipy.sparse as sp,manifold3d as m3,pickle,xatlas
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d
from scipy.spatial.transform import Rotation as Ro
D=pickle.load(open('parts.pkl','rb'));h=np.load('hi.npz');V,fh,c,face,q,px,py=[h[k] for k in('V','f','c','face','q','x','y')]
sc=D['sc'];gy=V[:,1].min();cv_raw=c
VN=np.array(trimesh.Trimesh(V,fh,process=False).vertex_normals)
_nb=cKDTree(np.c_[V,VN*.6]).query(np.c_[V,VN*.6],k=19,workers=-1)[1]
c=c.astype(np.float32)
for _ in range(4):
    o=np.empty_like(c)
    for a in range(0,len(c),200000):o[a:a+200000]=np.median(c[_nb[a:a+200000]],axis=1)
    c=o
VS=VN.copy()
for _ in range(2):VS=VS[_nb[:,:7]].mean(1)
VS/=np.linalg.norm(VS,axis=1)[:,None]+1e-9
names=['corpo','braco','repolho'];parts=[];FACE=None
for nm,tg in zip(names,(150000,34000,34000)):
    v,f=D[nm]['v'].astype(np.float32),D[nm]['f'].astype(np.int32)
    v0=D[nm]['v'].copy();f0=D[nm]['f']
    def ball(off):
        ic=trimesh.creation.icosphere(subdivisions=5,radius=1.);u=np.array(ic.vertices)
        A=V[D['repolho']['src']]-sc;ra=np.linalg.norm(A,axis=1);o=ra<D['sr']+3.5;A,ra=A[o]/ra[o][:,None],ra[o]
        dd_,ii=cKDTree(A).query(u,k=40);rr_=np.where(dd_[:,0]<.03,np.percentile(ra[ii],5,axis=1),ra[ii].mean(1))
        e=ic.edges_unique;ad=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(len(u),)*2).tocsr();W_=sp.diags(1/np.asarray(ad.sum(1)).ravel())@ad
        cap=dd_[:,0]>.03;r_=rr_.copy()
        for _ in range(150):r_=np.where(cap,W_@r_,rr_)
        return m3.Manifold(m3.Mesh((sc+u*(r_+off)[:,None]).astype(np.float32),np.array(ic.faces,np.uint32)))
    if nm!='corpo':
        dd=cKDTree(V[D[nm]['src']]).query(v0)[0];rr=np.linalg.norm(v0-sc,axis=1);o=(dd>.25)&(np.abs(rr-D['sr'])<5)
        v0[o]=sc+((v0-sc)/rr[:,None])[o]*(D['sr']-2.5)
    m=m3.Manifold(m3.Mesh(v0.astype(np.float32),f0.astype(np.uint32)));print(m.status())
    if nm=='corpo':
        _c=np.array([-12.3,5.3,-2.8]);_s=D['corpo']['src'];_d=np.linalg.norm(V[_s]-_c,axis=1);q_=V[_s[(_d>7)&(_d<11)&(c[_s,1]>c[_s,0]*1.4)]]
        for _ in range(4):
            x_=np.linalg.lstsq(np.c_[2*q_,np.ones(len(q_))],(q_**2).sum(1),rcond=None)[0];o_=x_[:3];R_=np.sqrt(x_[3]+o_@o_);e_=np.abs(np.linalg.norm(q_-o_,axis=1)-R_);q_=q_[e_<np.percentile(e_,85)]
        off_=np.linalg.norm(_c-o_)-R_;print('pele',o_.round(1),R_.round(1),'erro',e_.max().round(2),'desvio',off_.round(2))
        big_=m3.Manifold.sphere(float(R_),256).translate(tuple(map(float,o_)));loc_=m3.Manifold.sphere(6.2,64).translate(tuple(map(float,_c)))
        m=(m-(loc_-big_))+(loc_^big_);m=sorted(m.decompose(),key=lambda x:-x.volume())[0]
    if nm=='repolho':m=m+ball(-.35)
    if nm=='braco':m=m-ball(.1)
    if nm!='corpo':m=sorted(m.decompose(),key=lambda x:-x.volume())[0]
    for tol in(.004,.006,.008,.011,.015,.02,.025,.03,.04,.05,.065,.08,.1):
        y=m.simplify(tol)
        if y.num_tri()<tg:break
    y=y.to_mesh();v,f=np.array(y.vert_properties)[:,:3],np.array(y.tri_verts);print(tol)
    t=trimesh.Trimesh(v,f,process=True);print(nm,len(t.faces),t.is_watertight)
    _n=np.array(t.vertex_normals);i=cKDTree(np.c_[V,VN*.6]).query(np.c_[np.array(t.vertices),_n*.6],workers=-1)
    d0=np.linalg.norm(V[i[1]]-np.array(t.vertices),axis=1);nn=np.where((d0<.4)[:,None],VS[i[1]],_n)
    if nm=='corpo':
        SC=np.array([-12.3,5.3,-2.8]);_s=D['corpo']['src'];_d=np.linalg.norm(V[_s]-SC,axis=1);ring=_s[(_d>8.5)&(_d<12)]
        ring=ring[(c[ring,1]>c[ring,0]*1.4)&(c[ring,1]>70)&(VN[ring]@((SC-np.array([5,-22,-2]))/np.linalg.norm(SC-np.array([5,-22,-2])))>.6)]
        SCn=VS[ring].mean(0);SCn/=np.linalg.norm(SCn);SCc=np.median(c[ring],0);print('cicatriz',len(ring),SCn.round(2),SCc)
        P0=np.array(t.vertices);dd_=np.linalg.norm(P0-SC,axis=1);bb=np.clip((8.5-dd_)/2.5,0,1)[:,None]*((nn@SCn)>-.2)[:,None]
        bb=bb*(np.abs((P0-SC)@SCn)<4)[:,None];nn=nn*(1-bb)+SCn*bb;nn/=np.linalg.norm(nn,axis=1)[:,None]
        fv_=(face[i[1]]>.6)&(d0<.4);ff=fv_[t.faces].all(1);P_=np.array(t.vertices);u,iv=np.unique(t.faces[ff],return_inverse=True)
        FACE=(P_[u],nn[u],iv.reshape(-1,3).astype(np.uint32));t=trimesh.Trimesh(P_,t.faces[~ff],process=False,vertex_normals=nn);print('rosto tris',ff.sum())
    else:t=trimesh.Trimesh(np.array(t.vertices),t.faces,process=False,vertex_normals=nn)
    parts.append(t)
at=xatlas.Atlas()
for t in parts:at.add_mesh(t.vertices.astype(np.float32),t.faces.astype(np.uint32),np.array(t.vertex_normals,np.float32))
po=xatlas.PackOptions();po.resolution=4096;po.padding=6;po.bilinear=True;at.generate(pack_options=po);print('atlas',at.width,at.height,at.atlas_count)
S=4096;pos=np.zeros((S,S,3),np.float32);nor=np.zeros_like(pos);pid=np.full((S,S),-1,np.int8);G=[]
for k,t in enumerate(parts):
    vm,ix,uv=at[k];P=np.array(t.vertices)[vm];N=np.array(t.vertex_normals)[vm];uv=np.array(uv)
    m=float(max(uv.max(),1));uv=uv/m
    G.append((P,N,uv,ix.astype(np.uint32)))
    T=uv[ix]*S
    for tri,i in zip(T,ix):
        x0,y0=np.floor(tri.min(0)-1).astype(int).clip(0,S-1);x1,y1=np.ceil(tri.max(0)+1).astype(int).clip(0,S-1)
        X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1));a,b,cc=tri;d=(b[1]-cc[1])*(a[0]-cc[0])+(cc[0]-b[0])*(a[1]-cc[1])
        if abs(d)<1e-9:continue
        u=((b[1]-cc[1])*(X+.5-cc[0])+(cc[0]-b[0])*(Y+.5-cc[1]))/d;w=((cc[1]-a[1])*(X+.5-cc[0])+(a[0]-cc[0])*(Y+.5-cc[1]))/d;z=1-u-w
        o=(u>-1e-4)&(w>-1e-4)&(z>-1e-4)
        if not o.any():continue
        B=np.stack([u[o],w[o],z[o]],1);pos[Y[o],X[o]]=B@P[i];nor[Y[o],X[o]]=B@N[i];pid[Y[o],X[o]]=k
tex=np.zeros((S,S,3))
# roots become their own piece, so she can float without them
_br=((c[:,0]>c[:,1]*1.12)&(c.max(1)>38)&(V[:,1]<-20)).astype(np.float32)
for _ in range(6):_br=(_br[_nb].mean(1)>.5).astype(np.float32)
_P,_N,_uv,_ix=G[0];_rv=_br[cKDTree(np.c_[V,VN*.6]).query(np.c_[_P,_N*.6],workers=-1)[1]]>.5;_rv|=_P[:,1]<gy+3
_rf=_rv[_ix].sum(1)>=2
def _sub(m):
    u,iv=np.unique(_ix[m],return_inverse=True);return _P[u],_N[u],_uv[u],iv.reshape(-1,3).astype(np.uint32)
print('raizes tris',_rf.sum(),'corpo',(~_rf).sum(),'topo raiz',_P[np.unique(_ix[_rf])][:,1].max()-gy);RAIZ=_sub(_rf);CORPO=_sub(~_rf)
# clean eyes: colour ramp taken from the good (viewer-left) eye
good=(q>.6)&(px<480)&(face>.9);ys=np.arange(330,811,20);ramp=np.array([np.median(c[good&(np.abs(py-y)<14)],0) if (good&(np.abs(py-y)<14)).sum()>20 else [np.nan]*3 for y in ys])
for j in range(3):
    o=~np.isnan(ramp[:,j]);ramp[:,j]=gaussian_filter1d(np.interp(ys,ys[o],ramp[o,j]),1.5)
print('ramp',ramp[::6].round())
C0=np.array([9.6,-21,25]);d=np.array([.3,.04,.88]);d/=np.linalg.norm(d);r=np.cross([0,1,0],d);r/=np.linalg.norm(r);up=np.cross(d,r)
from scipy.interpolate import LinearNDInterpolator
fv=face>.9;I=LinearNDInterpolator(np.c_[px[fv],py[fv]],q[fv])
for k,nm in enumerate(names):
    m=pid==k;s=D[nm]['src'];w=.6
    kd=cKDTree(np.c_[V[s],VN[s]*w]);n=nor[m];n/=np.linalg.norm(n,axis=1)[:,None]+1e-9
    dd,i=kd.query(np.c_[pos[m],n*w],k=3,workers=-1);ww=1/(dd+.03);col=(c[s][i]*ww[...,None]).sum(1)/ww.sum(1)[:,None]
    if k==0:
        P=pos[m];X=((P-C0)@r/20+1)*550;Y=(1-(P-C0)@up/20)*550;on=face[s][i[:,0]]>.5
        Q=np.full(len(P),-9.);Q[on]=np.nan_to_num(I(np.c_[X[on],Y[on]]),nan=-9)
        inn=np.stack([np.interp(Y,ys,ramp[:,j]) for j in range(3)],1);a=np.clip(Q/.22+.5,0,1)[:,None]
        redd=on&(Q>-3)&(col[:,0]>col[:,1]*1.5)&(col[:,0]>45)
        col[redd]=[12,8,8];col=np.where(on[:,None],col*(1-a)+inn*a,col)
    if k>0:
        rr=np.abs(np.linalg.norm(pos[m]-sc,axis=1)-D['sr'])<4;b=(np.clip((dd[:,0]-.5)/.8,0,1)*rr)[:,None] if False else (np.clip((cKDTree(V[s]).query(pos[m],workers=-1)[0]-.7)/.6,0,1)*rr)[:,None]
        col=col*(1-b)+np.array([14,150,120] if k==2 else [8,45,66])*b
    if k==0:
        b=np.clip((8.5-np.linalg.norm(pos[m]-SC,axis=1))/2.5,0,1)*(np.abs((pos[m]-SC)@SCn)<4);col=col*(1-b[:,None])+SCc*b[:,None]
    tex[m]=col
from scipy.ndimage import distance_transform_edt
_,(iy,ixx)=distance_transform_edt(pid<0,return_indices=True);tex=tex[iy,ixx]
im=Image.fromarray(tex.clip(0,255).astype(np.uint8));im.save('tex.png');bio=io.BytesIO();im.save(bio,'JPEG',quality=88,subsampling=0)
# face painting: straight from the clean eye curves, 2048 px over 40 mm
fs_=2048;ov=2;yy=np.interp((np.arange(fs_*ov)+.5)/(fs_*ov)*1100,ys,ramp[:,0]),np.interp((np.arange(fs_*ov)+.5)/(fs_*ov)*1100,ys,ramp[:,1]),np.interp((np.arange(fs_*ov)+.5)/(fs_*ov)*1100,ys,ramp[:,2])
exec(open('eye2.py').read().split("def curve")[1].join(["def curve",""]).split("K=3;I=")[0]);
from PIL import ImageDraw as _ID
mk_=Image.new('L',(fs_*ov,)*2);dr_=_ID.Draw(mk_)
for q_ in(Le,Ri):dr_.polygon([tuple(p*fs_*ov/1100) for p in q_],fill=255)
al=np.asarray(mk_)[...,None]/255.;fa=np.stack([np.repeat(k[:,None],fs_*ov,1) for k in yy],-1)*al+np.array([13,9,10])*(1-al)
fim=Image.fromarray(fa.clip(0,255).astype(np.uint8)).resize((fs_,fs_),Image.LANCZOS);bio2=io.BytesIO();fim.save(bio2,'PNG',optimize=True);fim.save('face.png')
def sdf(polys):
    n=2200;m=Image.new('L',(n,n));g_=_ID.Draw(m)
    for q_ in polys:g_.polygon([tuple(np.array(p)*2) for p in q_],fill=255)
    m=np.asarray(m)>0;d_=(distance_transform_edt(m)-distance_transform_edt(~m))/2;d_=gaussian_filter1d(gaussian_filter1d(d_,1.2,axis=0),1.2,axis=1)
    return np.asarray(Image.fromarray(d_.astype(np.float32)).resize((1024,1024),Image.BILINEAR))
Lo=np.vstack([Le[:400]]);Ro_=np.vstack([Ri[:400]])  # outer curve + inner edge; closing line replaces the slit
Lp=np.vstack([Le[400:],[[352,240],[452,240]]]);Rp=np.vstack([Ri[400:],[[737,180],[622,180]]])
E1=sdf([Lo,Ro_]);E2=sdf([Lp,Rp]);enc=lambda d:np.round((d/40*.5+.5).clip(0,1)*255).astype(np.uint8)
Image.fromarray(np.dstack([enc(E1),enc(E2),np.zeros_like(enc(E1))])).save('web/olhos.png',optimize=True)
P_,N_,F_=FACE;fuv=np.c_[((P_-C0)@r/20+1)*.5,(1-(P_-C0)@up/20)*.5];G[0]=CORPO;G.append((P_,N_,fuv,F_));names.append('rosto');G.append(RAIZ);names.append('raizes')
# ---- rig
J={'raiz':(None,[0,gy,0]),'corpo':('raiz',[0,-42,0]),'folhas':('corpo',[4,2,6]),'braco1':('corpo',[.4,5,8]),'braco2':('braco1',[-6,24,2]),'braco3':('braco2',[-17,9,-4]),'concha':('braco3',[-24,16,-8]),'repolho':('raiz',sc)}
jn=list(J);JI={k:i for i,k in enumerate(jn)};JP=np.array([J[k][1] for k in jn],float)
sm=lambda x:np.clip(x,0,1)**2*(3-2*np.clip(x,0,1))
def wts(k,P):
    W=np.zeros((len(P),len(jn)))
    if k==2:W[:,JI['repolho']]=1
    if k==0:
        a=sm((P[:,1]+44)/22);l=sm((P[:,1]-6)/24)*sm((P[:,2]+2)/8)
        W[:,0]=1-a;W[:,1]=a*(1-l);W[:,2]=a*l
    if k==1:
        pl=np.vstack([JP[3:7],[-32,22,-13]]);cum=0;best=np.full(len(P),1e9);U=np.zeros(len(P));js=[]
        for a,b in zip(pl[:-1],pl[1:]):
            L=np.linalg.norm(b-a);t=np.clip((P-a)@(b-a)/L**2,0,1);dd=np.linalg.norm(P-a-t[:,None]*(b-a),axis=1);o=dd<best;best[o]=dd[o];U[o]=cum+t[o]*L;js.append(cum);cum+=L
        cup=np.linalg.norm(P-sc,axis=1)<np.where(P[:,0]<-25,60,D['sr']+4.5);U[cup]=np.maximum(U[cup],js[3]+4)
        s=[sm((U-(j-4.5))/9) for j in js[1:]]
        W[:,3]=1-s[0];W[:,4]=s[0]*(1-s[1]);W[:,5]=s[0]*s[1]*(1-s[2]);W[:,6]=s[0]*s[1]*s[2]
    return W/W.sum(1)[:,None]
def M(t,R=None,s=(1,1,1)):
    m=np.eye(4);m[:3,:3]=(np.eye(3) if R is None else R.as_matrix())*np.array(s);m[:3,3]=t;return m
FPS=30
_y=np.radians(19);FW=np.array([np.sin(_y),0,np.cos(_y)]);AX=np.cross([0,1,0],FW)
def key(ts,vals,t):  # smooth eased keys
    vals=np.array(vals,float);i=np.clip(np.searchsorted(ts,t,'right')-1,0,len(ts)-2);a=sm((t-np.array(ts)[i])/(np.array(ts)[i+1]-np.array(ts)[i]))
    return vals[i]+(vals[i+1]-vals[i])*(a if vals.ndim==1 else a[:,None])
def clip(T,rz,rx,sq,lf,extra=None,pit={},rol={}):
    n=int(T*FPS)+1;t=np.linspace(0,T,n);tr={}
    z={k:rz.get(k,lambda t:0*t)(t) for k in jn};x={k:rx.get(k,lambda t:0*t)(t) for k in jn};y=sq(t);pi={k:pit.get(k,lambda t:0*t)(t) for k in jn};ro={k:rol.get(k,lambda t:0*t)(t) for k in jn}
    out={k:dict(t=[],r=[],s=[]) for k in jn};cabW=[]
    for i in range(n):
        W={}
        for k in jn[:-1]:
            p,o=J[k];par=np.array(J[p][1]) if p else np.zeros(3);loc=np.array(o)-par
            R=Ro.from_rotvec(AX*np.radians(pi[k][i]))*Ro.from_rotvec(FW*np.radians(ro[k][i]))*Ro.from_euler('xz',[x[k][i],z[k][i]],degrees=True);s=(1,1,1)
            if k=='corpo':s=(1/np.sqrt(y[i]),y[i],1/np.sqrt(y[i]))
            if k=='raiz' and extra and 'pop' in extra:s=(max(extra['pop'](t[i]),.001),)*3
            m=M(loc,R,s);W[k]=(W[p] if p else np.eye(4))@m
            out[k]['t'].append(loc);out[k]['r'].append(R.as_quat());out[k]['s'].append(s)
        w=W['concha']@np.r_[sc-np.array(J['concha'][1]),1];Rw=Ro.from_matrix(np.linalg.svd(W['concha'][:3,:3])[0]@np.linalg.svd(W['concha'][:3,:3])[2]);cs=1.
        cabW.append(w[:3]);pw=w[:3]
        if extra and 'rel' in extra and t[i]>=extra['rel']:
            a=t[i]-extra['rel'];
            if a<extra['fly']:
                pw=extra.setdefault('p0',w[:3].copy())+FW*330*a+np.array([0,150*a-300*a*a,0]);Rw=extra.setdefault('R0',Rw);Rw=Ro.from_rotvec(AX*np.radians(620*a))*Rw
                cs=1-sm((a-extra['fly']+.08)/.08)
            else:cs=max(.001,back((a-extra['fly']-.12)/.38))
        rs=out['raiz']['s'][-1][0];rel=(pw-np.array(J['raiz'][1]))/ (rs if extra and 'pop' in extra else 1)
        out['repolho']['t'].append(rel);out['repolho']['r'].append(Rw.as_quat());out['repolho']['s'].append((max(cs,.001),)*3)
    for k in jn:
        r=np.array(out[k]['r'])
        for i in range(1,n):
            if r[i]@r[i-1]<0:r[i]*=-1
        out[k]['r']=r
    return t,out
def back(x):
    x=np.clip(x,0,1);return 1+2.7*(x-1)**3+1.7*(x-1)**2
w=2*np.pi;Ti=2.4
si=lambda A,ph=0,n=1:(lambda t:A*np.sin(w*n*t/Ti+ph))
idle=clip(Ti,{'corpo':si(1),'folhas':si(1.6,-.8),'braco1':si(2.5,-.5),'braco2':si(3.5,-.9),'braco3':si(4.5,-1.3),'concha':si(4,-1.8)},{'folhas':si(1.2,.4),'braco1':si(1.5,1)},lambda t:1+.025*np.sin(w*t/Ti),0)
K=[0,.42,.52,.68,.85,1.1,1.5,1.9];kk=lambda *v:(lambda t:key(K,v,t))
throw=clip(1.9,{},{},kk(1,.9,.89,1.09,1.05,.97,1.01,1),0,{'rel':.63,'fly':.6},
 pit={'corpo':kk(0,-9,-10,13,11,-3,1,0),'folhas':kk(0,-5,-6,10,7,-4,1,0),'braco1':kk(0,-8,-9,26,30,8,-2,0),'braco2':kk(0,-9,-11,52,62,14,-4,0),'braco3':kk(0,-8,-10,46,56,8,-5,0),'concha':kk(0,-8,-10,30,42,-4,3,0)},
 rol={'braco1':kk(0,0,0,-14,-14,-4,0,0),'braco2':kk(0,2,3,-16,-18,-4,0,0)})
K2=[0,.07,.2,.36,.52,.7];k2=lambda *v:(lambda t:key(K2,v,t))
hit=clip(.7,{'braco1':k2(0,5,-4,2,-1,0)},{},k2(1,.86,1.08,.96,1.01,1),0,
 pit={'corpo':k2(0,-12,6,-3,1,0),'folhas':k2(0,-9,7,-4,2,0),'braco1':k2(0,-9,8,-4,2,0),'braco2':k2(0,-9,10,-5,2,0),'concha':k2(0,-9,10,-5,2,0)})
K3=[0,.3,.45,.62,.8,1.0,1.2];k3=lambda *v:(lambda t:key(K3,v,t))
plant=clip(1.2,{'braco1':k3(-25,-15,14,-8,4,-1,0),'braco2':k3(-20,-15,12,-8,4,-1,0),'concha':k3(-15,-10,12,-8,3,-1,0),'folhas':k3(0,0,6,-4,2,0,0)},{},k3(1.25,1.2,.8,1.1,.96,1.01,1),0,{'pop':lambda t:back(t/.42)})
Kf=[0,.18,.36,.54,.72,.9,1.08,1.3,1.6];kf=lambda *v:(lambda t:key(Kf,v,t))
happy=clip(1.6,{'corpo':kf(0,5,0,-5,0,5,0,-2,0),'folhas':kf(0,-5,3,6,-3,-6,3,1,0),'braco1':kf(0,8,-4,-10,4,9,-3,-2,0),'braco2':kf(0,8,-5,-9,5,8,-4,-2,0),'braco3':kf(0,8,-6,-9,6,8,-4,-2,0),'concha':kf(0,8,-7,-9,7,8,-4,-2,0)},{'corpo':kf(0,-3,2,-3,2,-3,1,0,0)},kf(1,.9,1.09,.91,1.09,.92,1.06,.99,1),0)
# ---- glb
U=.01;blob=b'';bv=[];acc=[]
def q8(w):
    b=np.floor(w*255+.5).astype(int);b[np.arange(len(b)),b.argmax(1)]+=255-b.sum(1);return b.astype(np.uint8)
def add(a,ct,ty,tgt=None,mm=False):
    global blob
    a=np.ascontiguousarray(a);blob+=b'\0'*(-len(blob)%4);v=dict(buffer=0,byteOffset=len(blob),byteLength=a.nbytes)
    if tgt:v['target']=tgt
    bv.append(v);blob+=a.tobytes();o=dict(bufferView=len(bv)-1,componentType=ct,count=len(a),type=ty)
    if mm:o['min']=np.atleast_1d(a.min(0)).tolist();o['max']=np.atleast_1d(a.max(0)).tolist()
    
    if ct in(5121,5123) and tgt==34962 and not(ty=='VEC4' and JN):o['normalized']=True
    acc.append(o);return len(acc)-1
JN=False
def addj(a):
    i=add(a,5121,'VEC4',34962);acc[i].pop('normalized',None);return i
org=np.array([0,gy,0]);nodes=[];tris=0;meshes=[]
for k in jn:
    p,o=J[k];nodes.append(dict(name='alga' if k=='repolho' else k,translation=((np.array(o)-(np.array(J[p][1]) if p else org))*U).tolist()))
for k in jn:
    ch=[JI[j] for j in jn if J[j][0]==k]
    if ch:nodes[JI[k]]['children']=ch
for k,(P,N,uv,ix) in enumerate(G):
    W=wts(0 if k>=3 else k,P);o=np.argsort(-W,1)[:,:4];ww=np.take_along_axis(W,o,1).astype(np.float32);ww/=ww.sum(1)[:,None];tris+=len(ix);o=np.where(ww>0,o,0)
    pr=dict(attributes=dict(POSITION=add(((P-org)*U).astype(np.float32),5126,'VEC3',34962,True),NORMAL=add((N/np.linalg.norm(N,axis=1)[:,None]).astype(np.float32),5126,'VEC3',34962),TEXCOORD_0=add(np.round(uv.clip(0,1)*65535).astype(np.uint16),5123,'VEC2',34962),JOINTS_0=addj(o.astype(np.uint8)),WEIGHTS_0=add(q8(ww),5121,'VEC4',34962)),indices=add(ix.ravel(),5125,'SCALAR',34963),material=1 if k==3 else 0)
    meshes.append(dict(name=('alga' if k==2 else names[k]),primitives=[pr]));nodes.append(dict(name='malha_'+('alga' if k==2 else names[k]),mesh=k,skin=0))
ib=np.tile(np.eye(4),(len(jn),1,1));ib[:,:3,3]=-(JP-org)*U;ibm=add(ib.transpose(0,2,1).astype(np.float32).reshape(-1,16),5126,'MAT4')
an=[]
for nm,(t,o) in(('Parada',idle),('Arremesso',throw),('Dano',hit),('Plantar',plant),('Feliz',happy)):
    ti=add(t.astype(np.float32),5126,'SCALAR',None,True);sa=[];ch=[]
    for k in jn:
        for path,key_ in(('translation','t'),('rotation','r'),('scale','s')):
            a=np.array(o[k][key_],np.float32)
            if key_=='t':
                a=a*U
                if k=='raiz':a=a*0
            if k!='repolho' and key_!='r' and np.ptp(a,axis=0).max()<1e-6:
                a=a # constant still written so clips blend cleanly
            sa.append(dict(input=ti,output=add(a,5126,'VEC4' if key_=='r' else 'VEC3'),interpolation='LINEAR'));ch.append(dict(sampler=len(sa)-1,target=dict(node=JI[k],path=path)))
    an.append(dict(name=nm,samplers=sa,channels=ch))
blob+=b'\0'*(-len(blob)%4);bv.append(dict(buffer=0,byteOffset=len(blob),byteLength=len(bio.getvalue())));blob+=bio.getvalue();blob+=b'\0'*(-len(blob)%4);bv.append(dict(buffer=0,byteOffset=len(blob),byteLength=len(bio2.getvalue())));blob+=bio2.getvalue();blob+=b'\0'*(-len(blob)%4)
js=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0]+list(range(len(jn),len(nodes))))],nodes=nodes,meshes=meshes,skins=[dict(joints=list(range(len(jn))),inverseBindMatrices=ibm,skeleton=0)],animations=an,accessors=acc,bufferViews=bv,buffers=[dict(byteLength=len(blob))],images=[dict(bufferView=len(bv)-2,mimeType='image/jpeg'),dict(bufferView=len(bv)-1,mimeType='image/png')],samplers=[dict(magFilter=9729,minFilter=9987)],textures=[dict(source=0,sampler=0),dict(source=1,sampler=0)],extensionsUsed=['KHR_materials_unlit'],materials=[dict(name='planta',pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=.8)),dict(name='rosto',pbrMetallicRoughness=dict(baseColorTexture=dict(index=1),metallicFactor=0,roughnessFactor=1),extensions=dict(KHR_materials_unlit={}))])
j=json.dumps(js,default=float).encode();j+=b' '*(-len(j)%4)
open('/mnt/user-data/outputs/Planta_animada.glb','wb').write(struct.pack('<III',0x46546C67,2,20+len(j)+8+len(blob))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(blob),0x004E4942)+blob)
print('tris',tris,'MB',(len(blob)+len(j))/1e6)
