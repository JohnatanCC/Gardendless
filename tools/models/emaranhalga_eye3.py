import sys;sys.path.insert(0,'.')
from rend import *
import scipy.sparse as sp, manifold3d as m3
from scipy.sparse.csgraph import connected_components
from scipy.interpolate import splprep,splev
from scipy.ndimage import distance_transform_edt,map_coordinates,gaussian_filter
from PIL import ImageDraw
g=np.load('g.npz');v,f,c=g['v'],g['f'],g['c'];S=120/np.ptp(v[:,1]);V=v*S
C=np.array([9.6,-21,25]);d=np.array([.3,.04,.88]);d/=np.linalg.norm(d);r=np.cross([0,1,0],d);r/=np.linalg.norm(r);u=np.cross(d,r)
def proj(P):return ((P-C)@r/20+1)*550,(1-(P-C)@u/20)*550
def curve(segs):
    o=[]
    for s in segs:
        s=np.array(s,float);k=min(3,len(s)-1);t,_=splprep(s.T,s=len(s)*4,k=k);p=np.array(splev(np.linspace(0,1,200),t)).T
        w=np.linspace(0,1,200)[:,None];p+=(s[0]-p[0])*(1-w)+(s[-1]-p[-1])*w;o.append(p)
    return np.vstack(o)
Le=curve([[(357,350),(300,352),(235,385),(180,435),(140,500),(122,570),(135,640),(175,700),(235,748),(310,785),(390,803),(474,802)],
[(474,802),(477,720),(470,620),(452,520),(430,442)],[(430,442),(418,520),(408,610),(383,718)],[(383,718),(355,640),(341,540),(342,440),(357,350)]])
Ri=curve([[(737,296),(790,304),(845,331),(900,376),(950,432),(985,492),(1000,550),(988,600),(950,648),(890,697),(820,740),(750,772),(670,795),(590,803)],
[(590,803),(574,730),(568,650),(576,580),(597,490),(632,408)],[(632,408),(636,480),(645,560),(660,640),(681,712)],[(681,712),(708,640),(728,560),(738,480),(741,400),(737,296)]])
K=3;I=Image.new('L',(1100*K,)*2);D=ImageDraw.Draw(I)
for q in(Le,Ri):D.polygon([tuple(p*K) for p in q],fill=255)
mk=np.asarray(I)>0;mm=40/(1100*K)
sd=(distance_transform_edt(mk)-distance_transform_edt(~mk))*mm;sd=gaussian_filter(sd,3)
# overlay check
b=Image.open('c.png').convert('RGB');dd=ImageDraw.Draw(b)
for q in(Le,Ri):dd.line([tuple(p) for p in q],fill=(255,255,0),width=2)
b.save('ov.png')
# face surface: dark or red vertices, connected
def adj(f,n):
    e=np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]);A=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr();A.data[:]=1;return A
n0=len(V);A=adj(f,n0);x,y=proj(V)
cand=(V-C)@d>-14
cand&=(x>60)&(x<1060)&(y>240)&(y<860)&((c.max(1)<60)|(c[:,0]>c[:,1]*1.5))&(c[:,1]<c[:,0]+15)
ix=np.where(cand)[0];k,l=connected_components(A[ix][:,ix]);face=np.zeros(n0);face[ix[l==np.bincount(l).argmax()]]=1
print('face verts',face.sum())
# normals smoothed
W=sp.diags(1/np.asarray(A.sum(1)).ravel())@A
N=np.array(trimesh.Trimesh(V,f,process=False).vertex_normals)
for _ in range(25):N=W@N
at=np.c_[V,N,face,c]
# conforming local refinement near outline
def refine(at,f):
    x,y=proj(at[:,:3]);q=map_coordinates(sd,[y*K,x*K],order=1,mode='constant',cval=-99)
    band=(np.abs(q)<.6)&(at[:,6]>.01)
    E=np.sort(np.stack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1),2);M=band[E].any(2)
    key=E[...,0].astype(np.int64)*len(at)+E[...,1];uq,inv=np.unique(key[M],return_inverse=True)
    mid=np.full(M.shape,-1);mid[M]=len(at)+inv
    at=np.vstack([at,(at[uq//len(at)]+at[uq%len(at)])/2])
    cnt=M.sum(1);out=[f[cnt==0]]
    for k in(1,2,3):
        s=cnt==k;F=f[s];m=mid[s];mks=M[s]
        if k==3:
            a,b_,c_=F.T;p,q_,t=m.T;out+=[np.c_[a,p,t],np.c_[p,b_,q_],np.c_[t,q_,c_],np.c_[p,q_,t]];continue
        sh=np.argmax(mks,1) if k==1 else (np.argmin(mks,1)+1)%3
        i=np.arange(len(F));F=np.stack([F[i,(sh+j)%3] for j in range(3)],1);m=np.stack([m[i,(sh+j)%3] for j in range(3)],1)
        a,b_,c_=F.T
        if k==1:p=m[:,0];out+=[np.c_[a,p,c_],np.c_[p,b_,c_]]
        else:p,q_=m[:,0],m[:,1];out+=[np.c_[p,b_,q_],np.c_[a,p,q_],np.c_[a,q_,c_]]
    return at,np.vstack(out)
for _ in range(2):at,f=refine(at,f)
P,N,face=at[:,:3],at[:,3:6],at[:,6];N=N/(np.linalg.norm(N,axis=1)[:,None]+1e-20)
x,y=proj(P);q=map_coordinates(sd,[y*K,x*K],order=1,mode='constant',cval=-99)
t=np.clip(q/.35+.5,0,1);t=t*t*(3-2*t)*face
V2=P+N*(.8*t)[:,None];print('max displacement',(.8*t).max(),'moved',(t>0).sum())

np.savez('hi.npz',V=P,f=f,c=at[:,7:10],face=face,q=q,x=x,y=y)
