import sys;sys.path.insert(0,'.')
from rend import *
import fast_simplification as fs, pickle
from scipy.spatial import cKDTree
import scipy.sparse as sp
from scipy.sparse.csgraph import connected_components,dijkstra
h=np.load('hi.npz');V,f,c=h['V'],h['f'],h['c'];s=np.load('seg.npy')
g=np.where(s==0,0,np.where(s==2,2,np.where(s==0,0,1)))
g[(s==0)&(V[:,1]>30)]=1   # stray specks up on the cup
# smooth labels
e=np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]);n=len(V)
A=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr();A.data[:]=1
H=np.eye(3)[g]
W=sp.diags(1/np.asarray(A.sum(1)).ravel())@A
for _ in range(25):H=.4*H+.6*(W@H)
g=H.argmax(1)
def lcc(k):
    m=np.where(g==k)[0];_,l=connected_components(A[m][:,m]);b=np.bincount(l).argmax();return m[l==b],m[l!=b]
for k in(1,2,0):
    a,o=lcc(k)
    if len(o):
        good=np.setdiff1d(np.arange(n),o,assume_unique=False);g[o]=g[good][cKDTree(V[good]).query(V[o])[1]] if k==0 else (1 if k==2 else 0)
fl=np.sort(g[f],1)[:,1]
cab=V[(g==2)&(V[:,1]<48)]
M=np.c_[2*cab,np.ones(len(cab))];x=np.linalg.lstsq(M,(cab**2).sum(1),rcond=None)[0];sc=x[:3];sr=np.sqrt(x[3]+sc@sc);print('sphere',sc,sr)
out={}
for k,nm,target in((0,'corpo',42000),(1,'braco',9000),(2,'repolho',11000)):
    F=f[fl==k];u,inv=np.unique(F,return_inverse=True);F=inv.reshape(-1,3);P=V[u].copy()
    # loops
    he=np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);S=set(map(tuple,he));nx={}
    for a,b in he:
        if (b,a) not in S:nx.setdefault(int(a),[]).append(int(b))
    loops=[]
    while nx:
        st=next(iter(nx));L=[st];cur=st
        while True:
            nn=nx[cur].pop();
            if not nx[cur]:del nx[cur]
            if nn==st:break
            L.append(nn);cur=nn
            if cur not in nx:break
        loops.append(L)
    print(nm,len(F),'loops',sorted(map(len,loops))[-6:])
    PP=[P];FF=[F];N0=len(P);info=[]
    for L in loops:
        q=P[L];ce=q.mean(0);big=len(L)>300
        dsp=np.abs(np.linalg.norm(q-sc,axis=1)-sr).mean()
        sphere=big and dsp<4 and k>0
        root=big and not sphere and k==1
        info.append((len(L),ce.round(1).tolist(),round(dsp,1),sphere,root))
        prev=np.array(L);
        if len(L)<4:
            FF.append(np.array([[L[0],L[2],L[1]]])) if len(L)==3 else None;continue
        ax=ce-sc;ax/=np.linalg.norm(ax)
        rings=[.93,.8,.6,.4,.2] if big else []
        for t in rings:
            w=ce+(q-ce)*t
            if sphere:
                r0=np.linalg.norm(q-sc,axis=1)
                dd=(w-sc);
                dirs=(q-sc)/r0[:,None]*t+ax*(1-t);dirs/=np.linalg.norm(dirs,axis=1)[:,None]
                w=sc+dirs*(r0*t+sr*(1-t))[:,None]
            if root:w=w+np.array([0,-1,0])*9*np.sqrt(1-t*t)
            id_=np.arange(len(q))+N0;PP.append(w);N0+=len(q);j=np.roll(np.arange(len(q)),-1)
            FF+=[np.c_[prev[j],prev,id_],np.c_[prev[j],id_,id_[j]]];prev=id_
        tip=sc+ax*sr if sphere else ce+(np.array([0,-9.,0]) if root else 0)
        PP.append(tip[None]);j=np.roll(prev,-1);FF.append(np.c_[j,prev,np.full(len(prev),N0)]);N0+=1
    print(info)
    P2=np.vstack(PP);F2=np.vstack([x for x in FF if x is not None])
    v2,f2=fs.simplify(P2.astype(np.float32),F2.astype(np.int32),target_count=target,agg=3)
    t=trimesh.Trimesh(v2,f2,process=True);print('->',len(t.faces),t.is_watertight,t.volume)
    out[nm]=dict(v=np.array(t.vertices),f=np.array(t.faces),src=np.where(g==k)[0],
      rootc=[np.array(i[1]) for i in info if i[4]])
out['sc']=sc;out['sr']=sr
b=out['braco'];v,ff=b['v'],b['f'];rc=b['rootc'][0]
e=np.unique(np.sort(np.vstack([ff[:,[0,1]],ff[:,[1,2]],ff[:,[2,0]]]),1),axis=0);w=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1)
G=sp.coo_matrix((w,(e[:,0],e[:,1])),shape=(len(v),)*2).tocsr()
low=np.argsort(v[:,1]+1000*(v[:,0]<-4))[:5]
D=dijkstra(G,directed=False,indices=low).min(0);b['D']=D
for a in range(0,100,4):
    m=(D>=a)&(D<a+4)
    if m.any():print(a,m.sum(),v[m].mean(0).round(1),np.ptp(v[m],axis=0).round(1))
pickle.dump(out,open('parts.pkl','wb'))
