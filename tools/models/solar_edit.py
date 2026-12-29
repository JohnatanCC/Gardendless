import sys;sys.path.insert(0,'.')
from rend import *
import manifold3d as m3
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter,gaussian_filter1d
g=np.load('g.npz');M=np.load('meas.npz');v,f,c,n=g['v'],g['f'],g['c'],g['n'];o,r,A,cc=M['o'],float(M['r']),M['A'],M['cc']
# clean colour borders
nb=cKDTree(np.c_[v,n*.6]).query(np.c_[v,n*.6],k=19,workers=-1)[1];c=c.astype(np.float32)
for _ in range(4):
    q=np.empty_like(c)
    for a in range(0,len(c),200000):q[a:a+200000]=np.median(c[nb[a:a+200000]],axis=1)
    c=q
up=np.array([0,1,0]);X=np.cross(up,A);X/=np.linalg.norm(X);Y=np.cross(A,X)
c0=cc+1.65*X+1.25*Y   # true centre of the tube opening
d=v-o;R=np.linalg.norm(d,axis=1);h=d@A;lat=np.linalg.norm((v-c0)-((v-c0)@A)[:,None]*A,axis=1)
green=(c[:,1]>c[:,0]*1.15)
muz=(h>19)&(lat<20)&~green
head=(~green)&(v[:,1]>26)
pet=head&(R>r+.6)&~muz
print('petal verts',pet.sum())
P=v[pet&(R>r+8)];u,s,vt=np.linalg.svd(P-P.mean(0),full_matrices=False);ax=vt[2]*np.sign(vt[2][2]);print('ring axis',ax.round(3),'centre',P.mean(0).round(2))
e1=np.cross(up,ax);e1/=np.linalg.norm(e1);e2=np.cross(ax,e1)
H=(v-o)@ax;U1=(v-o)@e1;U2=(v-o)@e2;rad=np.hypot(U1,U2);th=np.arctan2(U2,U1)
# mid-surface of the petals in polar bins (front/back average), then squeeze towards it
nt,nr=360,60;ti=((th[pet]+np.pi)/(2*np.pi)*nt).astype(int)%nt;ri=np.clip(((rad[pet]-10)/60*nr).astype(int),0,nr-1)
mx=np.full((nt,nr),-1e9);mn=np.full((nt,nr),1e9);np.maximum.at(mx,(ti,ri),H[pet]);np.minimum.at(mn,(ti,ri),H[pet]);ok=mx>-1e8
mid=np.where(ok,(mx+mn)/2,0);w=ok.astype(float)
def sm(a):return gaussian_filter(np.pad(a,((40,40),(0,0)),mode='wrap'),(13.0,7.0),mode='nearest')[40:-40]
ms=sm(mid*w)/np.maximum(sm(w),1e-6);print('thickness p50 before',np.median((mx-mn)[ok]))
from scipy.ndimage import map_coordinates
tc=(th+np.pi)/(2*np.pi)*nt-.5;rc=(rad-10)/60*nr-.5
mv=map_coordinates(np.pad(ms,((2,2),(0,0)),mode='wrap'),[tc+2,rc],order=1,mode='nearest')
k=np.clip((R-r-.6)/13,0,1);k=k*k*(3-2*k);v2=v.copy();oth=(green&(v[:,1]>26))|(muz&(R>r+1.5));dq=cKDTree(v[oth]).query(v[pet],workers=-1)[0]
amt=np.zeros(len(v));z_=np.clip(dq/6,0,1);amt[pet]=k[pet]*z_*z_*(3-2*z_)*.50
v2+=ax*((mv-H)*amt)[:,None]
# petals by angle: valleys of the silhouette
rm=np.zeros(nt);np.maximum.at(rm,ti,rad[pet]);rs=gaussian_filter1d(rm,3,mode='wrap')
val=[i for i in range(nt) if rs[i]==rs[np.arange(i-9,i+10)%nt].min()];print('valleys',[(int(i-180),round(rs[i],1)) for i in val])
np.savez('edit.npz',c=c,c0=c0,X=X,Y=Y,ax=ax,e1=e1,e2=e2,val=np.array(val))
# new tube: fill the old hollow, then carve a clean bore that follows the middle of the neck
Bm=np.c_[X,Y,-A];sg=1
if np.linalg.det(Bm)<0:Bm=np.c_[X,-Y,-A];sg=-1
tr=np.c_[Bm,c0]
B=m3.Manifold(m3.Mesh(v2.astype(np.float32),f.astype(np.uint32)));print(B.status())
fill=m3.Manifold.revolve(m3.CrossSection([np.array([[0,1.0],[12.3,1.0],[11.6,5],[10,9],[8,12],[6,14.5],[0,14.5]])]),96).transform(tr)
Bf=B+fill;mf=Bf.to_mesh();Tf=trimesh.Trimesh(np.array(mf.vert_properties)[:,:3],np.array(mf.tri_verts),process=False);RI=RayMeshIntersector(Tf)
a_=np.linspace(0,2*np.pi,28,endpoint=False);D=np.cos(a_)[:,None]*Bm[:,0]+np.sin(a_)[:,None]*Bm[:,1]
def clear(p):
    loc,ii,_=RI.intersects_location(np.tile(p,(28,1)),D,multiple_hits=False);q=np.full(28,40.);q[ii]=np.linalg.norm(loc-p,axis=1);return q.min()
deps=np.arange(2,23,1.5);path=[];cur=np.zeros(2)
for dp in deps:
    best=(-9,cur)
    for dx in np.arange(-6,6.1,1.0):
        for dy in np.arange(-6,6.1,1.0):
            s_=cur+np.array([dx,dy])*.5
            if np.hypot(*s_)>8:continue
            cl=clear(c0-A*dp+Bm[:,0]*s_[0]+Bm[:,1]*s_[1])
            if cl-.12*np.hypot(*(s_-cur))-.03*np.hypot(*s_)>best[0]:best=(cl-.12*np.hypot(*(s_-cur))-.03*np.hypot(*s_),s_,cl)
    cur=best[1];path.append((dp,*cur,best[2]))
path=np.array(path);print(path.round(1))
from scipy.interpolate import PchipInterpolator
dz=np.array([-6,-1.5,.5,3,7,11,15,19,21]);dr=np.array([11.6,10.7,10.2,9.75,9.1,8.3,7.5,6.8,6.2]);rf=PchipInterpolator(dz,dr)
zz=np.linspace(-6,21,55);sx=np.interp(zz,np.r_[-6,deps],np.r_[0,gaussian_filter1d(path[:,1],1.3)])*np.clip(zz/6,0,1);sy=np.interp(zz,np.r_[-6,deps],np.r_[0,gaussian_filter1d(path[:,2],1.3)])*np.clip(zz/6,0,1)
cl=np.interp(zz,deps,path[:,3],left=99);rr=np.minimum(rf(zz),np.where(zz>4,cl-1.6,99));rr=np.minimum.accumulate(np.r_[gaussian_filter1d(rr,1.5)]);print('bore radii',rr[::6].round(1))
aa=np.linspace(0,2*np.pi,96,endpoint=False);rings=[np.c_[sx[i]+rr[i]*np.cos(aa),sy[i]+rr[i]*np.sin(aa),np.full(96,zz[i])] for i in range(len(zz))]
for t in np.linspace(.12,1,10)[:-1]:   # rounded end
    i=-1;rings.append(np.c_[sx[i]+rr[i]*np.cos(t*np.pi/2)*np.cos(aa),sy[i]+rr[i]*np.cos(t*np.pi/2)*np.sin(aa),np.full(96,zz[i]+rr[i]*.6*np.sin(t*np.pi/2))])
Pv=np.vstack(rings+[[[0,0,-6]],[[sx[-1],sy[-1],zz[-1]+rr[-1]*.6]]]);nR=len(rings);Fv=[]
j=np.arange(96);jn=(j+1)%96
for i in range(nR-1):Fv+=[np.c_[i*96+j,i*96+jn,(i+1)*96+j],np.c_[i*96+jn,(i+1)*96+jn,(i+1)*96+j]]
Fv+=[np.c_[jn,j,np.full(96,nR*96)],np.c_[(nR-1)*96+j,(nR-1)*96+jn,np.full(96,nR*96+1)]]
W=Pv@Bm.T+c0;Fv=np.vstack(Fv);bore=m3.Manifold(m3.Mesh(W.astype(np.float32),Fv.astype(np.uint32)))
if bore.volume()<0:bore=m3.Manifold(m3.Mesh(W.astype(np.float32),Fv[:,::-1].astype(np.uint32)))
print('bore',bore.status(),round(bore.volume()))
N=Bf-bore;ps=sorted(N.decompose(),key=lambda x:-x.volume());print('parts',[round(p.volume(),1) for p in ps[:4]],'genus',ps[0].genus());N=ps[0]
me=N.to_mesh();V=np.array(me.vert_properties)[:,:3].astype(float);F=np.array(me.tri_verts);print(len(F))
q=(V-c0)@Bm;dep=q[:,2];l=np.hypot(q[:,0]-np.interp(dep,zz,sx),q[:,1]-np.interp(dep,zz,sy));wall=np.interp(dep,np.r_[zz,zz[-1]+rr[-1]*.6],np.r_[rr,0]);inn=(dep>-1.2)&(dep<zz[-1]+rr[-1]*.6+.3)&(l<np.maximum(wall,np.where(dep>zz[-1],rr[-1],0))+.2)
np.savez('tubo.npz',Bm=Bm,c0=c0,zz=zz,sx=sx,sy=sy,rr=rr)
C=c[cKDTree(v2).query(V,workers=-1)[1]];C[inn]=[232,92,28]
np.savez('hi.npz',V=V,f=F,c=C,inn=inn,dep=dep)
RR=RayMeshIntersector(trimesh.Trimesh(V,F,process=False));cc2=C.copy();cc2[inn]*=(1-np.clip(dep[inn]/20,0,.95))[:,None]
cen=np.array([0,60,0]);im=[render(V,F,k,dd,R=RR,center=cen,half=64,px=600)[0] for k,dd in((cc2,(.3,.1,1)),(None,(1,0,.1)),(cc2,(1,.1,.5)),(cc2,tuple(A)))]
Image.fromarray(np.hstack(im)).save('e.png')
