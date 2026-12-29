import sys,json,struct,io;sys.path.insert(0,'.')
from rend import *
import manifold3d as m3,xatlas
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Ro
from scipy.ndimage import distance_transform_edt
h=np.load('hi.npz');M=np.load('meas.npz');E=np.load('edit.npz');OL=np.load('olhos.npz');TB=np.load('tubo.npz')
V,F,C,inn,dep=h['V'],h['f'],h['c'].astype(np.float32),h['inn'],h['dep'];o,r,A=M['o'],float(M['r']),M['A'];ax,e1,e2=E['ax'],E['e1'],E['e2']
VN=np.array(trimesh.Trimesh(V,F,process=False).vertex_normals)
nb=cKDTree(np.c_[V,VN*.6]).query(np.c_[V,VN*.6],k=9,workers=-1)[1];VS=VN.copy()
for _ in range(2):VS=VS[nb].mean(1)
VS/=np.linalg.norm(VS,axis=1)[:,None]+1e-9
m=m3.Manifold(m3.Mesh(V.astype(np.float32),F.astype(np.uint32)))
for tol in(.012,.018,.025,.032,.04,.05,.065,.08):
    y=m.simplify(tol)
    if y.num_tri()<125000:break
y=y.to_mesh();v=np.array(y.vert_properties)[:,:3].astype(float);f=np.array(y.tri_verts);t=trimesh.Trimesh(v,f,process=False);print('tol',tol,len(f),t.is_watertight)
n_=np.array(t.vertex_normals);kd=cKDTree(np.c_[V,VN*.6]);hit=kd.query(np.c_[v,n_*.6],workers=-1)[1];n=VS[hit];cv=C[hit];bo=inn[hit]
# mouth depth per vertex, 0 at the lip and 1 at the bottom
q=(v-TB['c0'])@TB['Bm'];_zz,_rr=TB['zz'],TB['rr']
def notubo(p,f_=.45):
    k=(p-TB['c0'])@TB['Bm'];z=k[:,2];l=np.hypot(k[:,0]-np.interp(z,_zz,TB['sx']),k[:,1]-np.interp(z,_zz,TB['sy']));return (z>-.6)&(z<_zz[-1]+_rr[-1]*.6+1.2)&(l<np.interp(z,_zz,_rr)+f_)
def bolso():
    # anything that can be seen straight through the opening belongs to the tube
    k=(v-TB['c0'])@TB['Bm'];l=np.hypot(k[:,0],k[:,1]);cand=np.where((k[:,2]>2)&(k[:,2]<27)&(l<10.5))[0];RI=RayMeshIntersector(t);out=np.zeros(len(v),bool)
    for ox,oy in((0,0),(5,0),(-5,0),(0,5),(0,-5),(4,-4),(-4,4),(4,4),(-4,-4)):
        alvo=TB['c0']+TB['Bm']@np.array([ox,oy,-1.]);p=v[cand]+n_[cand]*.06;d_=alvo-p;L=np.linalg.norm(d_,axis=1);loc,ri,_=RI.intersects_location(p,d_/L[:,None],multiple_hits=False);blk=np.zeros(len(cand),bool);blk[ri]=np.linalg.norm(loc-p[ri],axis=1)<L[ri]-.05;out[cand[~blk]]=True
    return out
_bs=bolso();print('bolso',(_bs&~notubo(v)&~bo).sum());bo=bo|notubo(v)|_bs;pf=np.where(bo,np.clip(q[:,2]/21.,0,1),0)
# eye patch
d,rE,uE,ey=OL['d'],OL['rE'],OL['uE'],OL['e'];ex=(v-o)@rE;eyy=(v-o)@uE;ez=(v-o)@d
def elip(e,x,y):
    c0,axs,an=e[:2],e[2:4],e[4];co,si=np.cos(an),np.sin(an);X=x-c0[0];Y=y-c0[1];return np.hypot((X*co+Y*si)/axs[0],(-X*si+Y*co)/axs[1])
hA=(v-o)@A;lat=np.linalg.norm((v-M['cc'])-((v-M['cc'])@A)[:,None]*A,axis=1);Rr=np.linalg.norm(v-o,axis=1);green=cv[:,1]>cv[:,0]*1.15
el=np.minimum(elip(ey[0],ex,eyy),elip(ey[1],ex,eyy));fa=(el<1.2)&(ez>8)&((v@np.zeros(3))==0)&((n@d)>.12)&~((hA>22.5)&(lat<18))&(Rr<r+7)&~green&~bo
ff=fa[f].all(1);nh=(v-o)/Rr[:,None];n=np.where(fa[:,None],nh*.75+n*.25,n);n/=np.linalg.norm(n,axis=1)[:,None]
print('patch tris',ff.sum())
groups=[('corpo',f[~ff]),('rosto',f[ff])];S=4096
at=xatlas.Atlas();sub=[]
for nm,fx in groups:
    u,iv=np.unique(fx,return_inverse=True);iv=iv.reshape(-1,3).astype(np.uint32);sub.append((u,iv));at.add_mesh(v[u].astype(np.float32),iv,n[u].astype(np.float32))
po=xatlas.PackOptions();po.resolution=S;po.padding=6;po.bilinear=True;at.generate(pack_options=po);print('atlas',at.width,at.height,at.atlas_count)
pos=np.zeros((S,S,3),np.float32);nor=np.zeros_like(pos);pid=np.zeros((S,S),np.int8);G=[]
for k in range(2):
    vm,ix,uv=at[k];uv=np.array(uv);uv/=max(uv.max(),1);src=sub[k][0][vm];P,N=v[src],n[src];G.append((P,N,uv,ix.astype(np.uint32),src));T=uv[ix]*S
    for tri,i in zip(T,ix):
        x0,y0=np.floor(tri.min(0)-1).astype(int).clip(0,S-1);x1,y1=np.ceil(tri.max(0)+1).astype(int).clip(0,S-1);X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1));a,b,c_=tri;D=(b[1]-c_[1])*(a[0]-c_[0])+(c_[0]-b[0])*(a[1]-c_[1])
        if abs(D)<1e-9:continue
        u=((b[1]-c_[1])*(X+.5-c_[0])+(c_[0]-b[0])*(Y+.5-c_[1]))/D;w=((c_[1]-a[1])*(X+.5-c_[0])+(a[0]-c_[0])*(Y+.5-c_[1]))/D;z=1-u-w;ok=(u>-1e-4)&(w>-1e-4)&(z>-1e-4)
        if ok.any():B=np.stack([u[ok],w[ok],z[ok]],1);pos[Y[ok],X[ok]]=B@P[i];nor[Y[ok],X[ok]]=B@N[i];pid[Y[ok],X[ok]]=k+1
mm=pid>0;nn=nor[mm];nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-9;dd,i=kd.query(np.c_[pos[mm],nn*.6],k=3,workers=-1);w=1/(dd+.03);col=(C[i]*w[...,None]).sum(1)/w.sum(1)[:,None]
tb=notubo(pos[mm])|(bo[cKDTree(v).query(pos[mm],workers=-1)[1]]&(np.linalg.norm(pos[mm]-TB['c0'],axis=1)<30));col[tb]=[232,92,28]
# eyes painted crisp in the file; the page redraws them live
P=pos[mm];X=(P-o)@rE;Y=(P-o)@uE;isf=pid[mm]==2
for e in ey:
    el_=elip(e,X,Y);aa=np.clip((1-el_)/.022+.5,0,1)[:,None]*isf[:,None];rim=np.clip((1.05-el_)/.02+.5,0,1)[:,None]*isf[:,None]
    ty=np.clip((Y-(e[1]-e[2]))/(2*e[2]),0,1)[:,None];ink=np.array([84,34,21])*(1-ty)+np.array([38,10,9])*ty;col=col*(1-rim)+np.array([176,62,16])*rim;col=col*(1-aa)+ink*aa
    wh=np.clip((1-np.hypot((X-e[5])/e[7],(Y-e[6])/e[8]))/.08+.5,0,1)[:,None]*isf[:,None];col=col*(1-wh)+np.array([250,250,250])*wh
tex=np.zeros((S,S,3));tex[mm]=col;_,(iy,ixx)=distance_transform_edt(~mm,return_indices=True);tex=tex[iy,ixx]
im=Image.fromarray(tex.clip(0,255).astype(np.uint8));bio=io.BytesIO();im.save(bio,'JPEG',quality=88,subsampling=0);im.resize((1024,1024)).save('tex_prev.png')
# ---- skeleton
val=np.sort((E['val']-180+.0));np_=len(val);cen_a=[]
for i in range(np_):
    a,b=val[i],val[(i+1)%np_]+(360 if i==np_-1 else 0);cen_a.append(np.radians((a+b)/2))
hm=float(np.median(((v-o)@ax)[(Rr>r+8)&~green&~((hA>19)&(lat<20))]))
J={'raiz':(None,[0,0,0]),'caule':('raiz',[3.2,9,-8]),'caule2':('caule',[2.2,28,-14.5]),'cabeca':('caule2',[1.4,47,-18]),'boca':('cabeca',o+A*22),'folhaE':('caule2',[-3.5,28,-14]),'folhaD':('caule2',[8.5,24,-13])}
for i,a in enumerate(cen_a):J[f'petala{i}']=('cabeca',o+ax*hm+(e1*np.cos(a)+e2*np.sin(a))*(r+1))
jn=list(J);JI={k:i for i,k in enumerate(jn)};JP=np.array([J[k][1] for k in jn],float)
sm=lambda x:np.clip(x,0,1)**2*(3-2*np.clip(x,0,1))
def wts(src):
    P=v[src];g=green[src];W=np.zeros((len(P),len(jn)));H=(P-o)@A;L=np.linalg.norm((P-M['cc'])-((P-M['cc'])@A)[:,None]*A,axis=1);R=np.linalg.norm(P-o,axis=1);y=P[:,1]
    sx=np.interp(y,[12,45],[3.2,1.2]);sz=np.interp(y,[12,20,28,36,44],[-9,-11.7,-14.4,-17,-19.5]);dl=np.hypot(P[:,0]-sx,P[:,2]-sz)
    a,b,c_=sm((y-7)/6),sm((y-20)/14),sm((y-40)/9)
    st=np.zeros_like(W);st[:,0]=1-a;st[:,1]=a*(1-b);st[:,2]=a*b*(1-c_);st[:,3]=a*b*c_
    lf=sm((dl-5.6)/3.5)*((y>14.5)&(y<39));lE=lf*(P[:,0]<sx);lD=lf*(P[:,0]>=sx);st*=(1-lf)[:,None];st[:,JI['folhaE']]=lE;st[:,JI['folhaD']]=lD
    hd=np.zeros_like(W);bw=sm((H-20)/9)*(L<21);pt=sm((R-r-.8)/8)*(1-bw)*~((H>19)&(L<19));hd[:,3]=(1-bw)*(1-pt);hd[:,4]=bw
    th=np.degrees(np.arctan2((P-o)@e2,(P-o)@e1))
    for i in range(np_):
        a,b=val[i],val[(i+1)%np_]+(360 if i==np_-1 else 0);t_=np.where(th<val[0],th+360,th) if i==np_-1 else th;hw=5.
        ww=sm((t_-a+hw)/(2*hw))*sm((b+hw-t_)/(2*hw))
        if i==0:ww=np.maximum(ww,sm((th-360-a+hw)/(2*hw)) if False else 0)+0*ww;ww=ww+sm((th-(a+360)+hw)/(2*hw))*(th>150)*0
        hd[:,JI[f'petala{i}']]=ww
    ps=hd[:,7:].sum(1)[:,None];hd[:,7:]=hd[:,7:]/np.maximum(ps,1e-6)*pt[:,None];lost=(ps[:,0]<1e-6);hd[lost,3]+=pt[lost]
    W=np.where(g[:,None],st,hd);return W/W.sum(1)[:,None]
yaw0=np.arctan2(A[0],A[2]);FW=np.array([np.sin(yaw0),0,np.cos(yaw0)]);AX=np.cross([0,1,0],FW);print('yaw muzzle',np.degrees(yaw0).round(1))
FPS=30
def key(ts,vals,t):
    vals=np.array(vals,float);ts=np.array(ts);i=np.clip(np.searchsorted(ts,t,'right')-1,0,len(ts)-2);return vals[i]+(vals[i+1]-vals[i])*sm((t-ts[i])/(ts[i+1]-ts[i]))
def clip(T,fn):
    N=int(round(T*FPS))+1;t=np.linspace(0,T,N);out={k:dict(t=[],r=[],s=[]) for k in jn};A_=fn(t)
    def g(k,p):
        a=A_.get(k,{}).get(p);return np.zeros(N) if a is None else np.broadcast_to(np.asarray(a,float),(N,))
    for k in jn:
        p,o_=J[k];loc=np.array(o_,float)-(np.array(J[p][1]) if p else 0)
        if k.startswith('petala'):
            a=cen_a[int(k[6:])];rho=e1*np.cos(a)+e2*np.sin(a);tg=np.cross(ax,rho);fl=A_.get('petalas',lambda i,a:np.zeros(N))(int(k[6:]),a);R=Ro.from_rotvec(np.radians(fl)[:,None]*tg)
        else:R=Ro.from_rotvec(np.radians(g(k,'yaw'))[:,None]*np.array([0,1.,0]))*Ro.from_rotvec(np.radians(g(k,'pit'))[:,None]*AX)*Ro.from_rotvec(np.radians(g(k,'rol'))[:,None]*FW)
        qx=R.as_quat()
        for i in range(1,N):
            if qx[i]@qx[i-1]<0:qx[i]*=-1
        out[k]['r']=qx;tr=np.tile(loc,(N,1));tr[:,1]+=g(k,'y');out[k]['t']=tr
        sy=A_.get(k,{}).get('sy');sc=A_.get(k,{}).get('s');s_=np.ones((N,3))
        if sy is not None:s_=np.c_[1/np.sqrt(sy),sy,1/np.sqrt(sy)]
        if sc is not None:s_=s_*np.asarray(sc)[:,None]
        out[k]['s']=s_
    return t,out
w=2*np.pi
def parada(t):
    T=1.7;u=t/(T/2);ph=u%1;x=np.clip((ph-.18)/.62,0,1);hop=7.5*4*x*(1-x);sq=key([0,.10,.24,.5,.74,.85,1],[.91,.875,1.085,1.0,1.05,.885,.91],ph);c1=np.cos(w*t/T)
    return {'raiz':dict(y=hop,sy=sq),'caule':dict(rol=2.5*np.sin(w*t/T)),'caule2':dict(rol=2.5*np.sin(w*t/T-.4),pit=2.5*np.sin(w*u-.6)),'cabeca':dict(yaw=-9*c1,rol=5*np.sin(w*t/T-.3),pit=3*np.sin(w*u-1.1)),'boca':dict(yaw=-7*np.cos(w*t/T-.7),s=1+.025*np.sin(w*u-.5)),
     'folhaE':dict(rol=14*np.sin(w*u-.9)),'folhaD':dict(rol=-14*np.sin(w*u-.9)),'petalas':lambda i,a:9*np.sin(w*u-1.3)+4*np.sin(w*t/T+a)}
def atirar(t):
    K=[0,.2,.55,.95,1.03,1.14,1.35,1.65,2.2];k=lambda *q:key(K,q,t);ra=np.clip((t-.35)/.55,0,1)*(t<1.0);sh=ra*np.sin(w*15*t)
    return {'raiz':dict(sy=k(1,.94,.91,.87,1.13,1.05,.97,1.01,1),y=k(0,0,0,0,2.5,2,0,0,0)),'caule':dict(pit=k(0,-5,-8,-11,11,12,3,-1,0)),'caule2':dict(pit=k(0,-4,-6,-9,9,9,2,-1,0),rol=.9*sh),'cabeca':dict(pit=k(0,-4,-7,-9,12,10,1,-1,0),rol=1.6*sh),
     'boca':dict(s=k(1,.95,1.04,1.15,1.30,.90,1.05,1,1)+.012*sh),'folhaE':dict(rol=k(0,-8,-14,-20,24,20,-5,2,0)),'folhaD':dict(rol=k(0,8,14,20,-24,-20,5,-2,0)),'petalas':lambda i,a:k(0,-9,-17,-27,20,27,7,-3,0)+1.8*sh*np.cos(3*a)}
def feliz(t):
    T=1.7;x=np.clip((t-.16)/.62,0,1);x2=np.clip((t-1.0)/.42,0,1);hop=17*4*x*(1-x)+7*4*x2*(1-x2);sq=key([0,.12,.24,.47,.72,.84,1.0,1.1,1.21,1.40,1.50,1.7],[1,.84,1.13,1.0,1.08,.84,.93,1.08,1,.90,1.02,1],t)
    return {'raiz':dict(y=hop,sy=sq,yaw=360*sm((t-.14)/.70)),'cabeca':dict(rol=10*np.sin(w*t/T*2)*np.sin(np.pi*t/T)),'boca':dict(s=1+.10*np.sin(np.pi*t/T)),'folhaE':dict(rol=26*np.sin(w*t/.55)*np.sin(np.pi*t/T)),'folhaD':dict(rol=-26*np.sin(w*t/.55)*np.sin(np.pi*t/T)),'petalas':lambda i,a:key([0,.14,.45,.85,1.2,1.7],[0,-14,24,-4,14,0],t)+5*np.sin(w*t/.8+a)*np.sin(np.pi*t/T)}
def dano(t):
    k=lambda *q:key([0,.07,.2,.36,.52,.7],q,t);return {'raiz':dict(sy=k(1,.88,1.07,.96,1.01,1)),'caule':dict(pit=k(0,-12,6,-3,1,0)),'caule2':dict(pit=k(0,-10,7,-3,1,0)),'cabeca':dict(pit=k(0,-12,8,-4,1,0),rol=k(0,7,-5,3,-1,0)),'boca':dict(s=k(1,.85,1.1,.97,1,1)),'petalas':lambda i,a:k(0,20,-14,7,-2,0)}
def plantar(t):
    k=lambda *q:key([0,.3,.45,.62,.8,1.0,1.2],q,t);x=np.clip(t/.42,0,1)-1;pop=np.maximum(1+2.7*x**3+1.7*x**2,.001)
    return {'raiz':dict(sy=k(1.25,1.2,.8,1.1,.96,1.01,1),s=pop),'cabeca':dict(pit=k(20,14,-8,5,-2,0,0)),'folhaE':dict(rol=k(50,40,-12,8,-3,0,0)),'folhaD':dict(rol=k(-50,-40,12,-8,3,0,0)),'petalas':lambda i,a:key([0,.34,.62,.82,1.0,1.2],[-58,-55,20,-7,3,0],t)}
clips=[('Parada',clip(1.7,parada)),('Atirar',clip(2.2,atirar)),('Feliz',clip(1.7,feliz)),('Dano',clip(.7,dano)),('Plantar',clip(1.2,plantar))]
# ---- glb
U=.01;blob=b'';bv=[];acc=[]
def add(a,ct,ty,tgt=None,mm=False,norm=False):
    global blob
    a=np.ascontiguousarray(a);blob+=b'\0'*(-len(blob)%4);q=dict(buffer=0,byteOffset=len(blob),byteLength=a.nbytes)
    if tgt:q['target']=tgt
    bv.append(q);blob+=a.tobytes();z=dict(bufferView=len(bv)-1,componentType=ct,count=len(a),type=ty)
    if mm:z['min']=np.atleast_1d(a.min(0)).tolist();z['max']=np.atleast_1d(a.max(0)).tolist()
    if norm:z['normalized']=True
    acc.append(z);return len(acc)-1
def q8(w):
    b=np.floor(w*255+.5).astype(int);b[np.arange(len(b)),b.argmax(1)]+=255-b.sum(1);return b.astype(np.uint8)
nodes=[dict(name=k,translation=((np.array(o_,float)-(np.array(J[p][1]) if p else 0))*U).tolist()) for k,(p,o_) in J.items()]
for k in jn:
    ch=[JI[j] for j in jn if J[j][0]==k]
    if ch:nodes[JI[k]]['children']=ch
meshes=[];tris=0
for (nm,_),(P,N,uv,ix,src) in zip(groups,G):
    W=wts(src);oo=np.argsort(-W,1)[:,:4];ww=np.take_along_axis(W,oo,1);ww/=ww.sum(1)[:,None];b=q8(ww);oo=np.where(b>0,oo,0);tris+=len(ix)
    c4=np.repeat(((1-pf[src])*255).round().astype(np.uint8)[:,None],4,1);c4[:,3]=255
    at_=dict(POSITION=add((P*U).astype(np.float32),5126,'VEC3',34962,True),NORMAL=add((N/np.linalg.norm(N,axis=1)[:,None]).astype(np.float32),5126,'VEC3',34962),TEXCOORD_0=add(np.round(uv.clip(0,1)*65535).astype(np.uint16),5123,'VEC2',34962,norm=True),JOINTS_0=add(oo.astype(np.uint8),5121,'VEC4',34962),WEIGHTS_0=add(b,5121,'VEC4',34962,norm=True),COLOR_0=add(c4,5121,'VEC4',34962,norm=True))
    if nm=='rosto':at_['TEXCOORD_1']=add(np.c_[(P-o)@rE/60+.5,(P-o)@uE/60+.5].astype(np.float32),5126,'VEC2',34962)
    meshes.append(dict(name=nm,primitives=[dict(attributes=at_,indices=add(ix.ravel(),5125,'SCALAR',34963),material=0)]));nodes.append(dict(name='malha_'+nm,mesh=len(meshes)-1,skin=0))
ib=np.tile(np.eye(4),(len(jn),1,1));ib[:,:3,3]=-JP*U;ibm=add(ib.transpose(0,2,1).astype(np.float32).reshape(-1,16),5126,'MAT4');an=[]
for nm,(t,ot) in clips:
    ti=add(t.astype(np.float32),5126,'SCALAR',None,True);sa=[];ch=[]
    for k in jn:
        for path,kk in(('translation','t'),('rotation','r'),('scale','s')):
            a=np.array(ot[k][kk],np.float32)*(U if kk=='t' else 1)
            if kk=='t' and k!='raiz':a=a[:1];tt=add(t[:1].astype(np.float32),5126,'SCALAR',None,True)
            else:tt=ti
            sa.append(dict(input=tt,output=add(a.astype(np.float32),5126,'VEC4' if kk=='r' else 'VEC3'),interpolation='LINEAR'));ch.append(dict(sampler=len(sa)-1,target=dict(node=JI[k],path=path)))
    an.append(dict(name=nm,samplers=sa,channels=ch))
blob+=b'\0'*(-len(blob)%4);bv.append(dict(buffer=0,byteOffset=len(blob),byteLength=len(bio.getvalue())));blob+=bio.getvalue();blob+=b'\0'*(-len(blob)%4)
js=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0]+list(range(len(jn),len(nodes))))],nodes=nodes,meshes=meshes,skins=[dict(joints=list(range(len(jn))),inverseBindMatrices=ibm,skeleton=0)],animations=an,accessors=acc,bufferViews=bv,buffers=[dict(byteLength=len(blob))],images=[dict(bufferView=len(bv)-1,mimeType='image/jpeg')],samplers=[dict(magFilter=9729,minFilter=9987)],textures=[dict(source=0,sampler=0)],materials=[dict(name='sol',pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=.8))])
jz=json.dumps(js,default=float).encode();jz+=b' '*(-len(jz)%4);open('/mnt/user-data/outputs/Solar_animada.glb','wb').write(struct.pack('<III',0x46546C67,2,28+len(jz)+len(blob))+struct.pack('<II',len(jz),0x4E4F534A)+jz+struct.pack('<II',len(blob),0x004E4942)+blob)
print('tris',tris,'MB',(len(blob)+len(jz))/1e6)
json.dump(dict(e=ey.tolist(),A=A.tolist(),yaw=float(yaw0),boca=(TB['c0']*U).tolist(),bocaBase=(JP[JI['boca']]*U).tolist(),Bm=TB['Bm'].tolist(),raio=float(TB['rr'][10])*U,cabeca=(o*U).tolist()),open('info.json','w'))
