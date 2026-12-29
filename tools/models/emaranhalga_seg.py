import sys;sys.path.insert(0,'.')
from rend import *
import scipy.sparse as sp
from scipy.sparse.csgraph import connected_components
h=np.load('hi.npz');V,f,c=h['V'],h['f'],h['c'];n=len(V)
e=np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]);A=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr();A.data[:]=1
R,G,B=c.T
blue=(B>G*1.18)&(B>R*1.6)&(V[:,1]>0)
def lab(m):
    ix=np.where(m)[0];k,l=connected_components(A[ix][:,ix]);cnt=np.bincount(l);o=np.argsort(-cnt)[:8]
    return [(ix[l==i]) for i in o if cnt[i]>300]
L=lab(blue)
for i in L:print('blue',len(i),V[i].min(0).round(1),V[i].max(0).round(1))
L2=lab(~blue)
for i in L2:print('rest',len(i),V[i].min(0).round(1),V[i].max(0).round(1))
s=np.zeros(n,int);col=np.array([[120,120,120],[40,90,255],[255,220,40],[255,0,0],[0,255,0],[255,0,255],[0,255,255],[255,128,0],[90,0,90]],float)
for j,i in enumerate(L2[1:]):s[i]=2+j
for i in L[:1]:s[i]=1
np.save('seg.npy',s)
RR=RayMeshIntersector(trimesh.Trimesh(V,f,process=False));cc=col[np.minimum(s,8)]
Image.fromarray(np.hstack([render(V,f,cc,d,R=RR,half=62,px=800)[0] for d in [(0,0,1),(0,0,-1),(-1,.3,0)]])).save('s.png')
