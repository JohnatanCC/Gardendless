import sys;sys.path.insert(0,'.')
from rend import *
from scipy import ndimage as ni
h=np.load('hi.npz');M=np.load('meas.npz');V,F,C=h['V'],h['f'],h['c'];o,r=M['o'],float(M['r'])
d=np.array([.35,.12,1.]);d/=np.linalg.norm(d);rE=np.cross([0,1,0],d);rE/=np.linalg.norm(rE);uE=np.cross(d,rE)
R=RayMeshIntersector(trimesh.Trimesh(V,F,process=False));px=1000;half=26
s=(np.arange(px)+.5)/px*2-1;X,Y=np.meshgrid(s*half,-s*half);O=o+X.ravel()[:,None]*rE+Y.ravel()[:,None]*uE+d*200
fi=R.intersects_first(O,np.tile(-d,(px*px,1)));t=F[fi];col=C[t].mean(1).reshape(px,px,3);P=V[t].mean(1).reshape(px,px,3);RR=np.linalg.norm(P-o,axis=2);on=(RR<r+6)&(fi.reshape(px,px)>=0);hA=(P-o)@M['A'];lat=np.linalg.norm((P-M['cc'])-((P-M['cc'])@M['A'])[...,None]*M['A'],axis=2);on&=~((hA>21.5)&(lat<18));print('R on front',np.percentile(RR[on],[5,25,50,75,95]).round(1))
dark=(col.max(2)<105)&on;white=(col.min(2)>150)&on;eye=ni.binary_opening(ni.binary_closing(dark|white,iterations=4),iterations=4)
L,n=ni.label(eye);sz=ni.sum(eye,L,range(1,n+1));ids=np.argsort(-sz)[:2]+1;print(sz)
def fit(x,y):
    A=np.c_[x*x,x*y,y*y,x,y];p=np.linalg.lstsq(A,np.ones(len(x)),rcond=None)[0];a,b,c_,d_,e=p;m=np.array([[a,b/2],[b/2,c_]]);c0=np.linalg.solve(-2*m,[d_,e]);k=1+c0@m@c0;w,v=np.linalg.eigh(m/k);return c0,1/np.sqrt(w),np.arctan2(v[1,0],v[0,0])
res=[]
Image.fromarray((np.dstack([dark,white,on])*255).astype(np.uint8)).save('o.png')
for i in ids:
    m=ni.binary_fill_holes(L==i);b=m&~ni.binary_erosion(m,iterations=1);ring=ni.binary_dilation(~on,iterations=9);b&=~ring;y,x=np.where(b);xx,yy=X[y,x],Y[y,x]
    for _ in range(4):
        c0,ax,an=fit(xx,yy);q=np.c_[xx,yy]-c0;co,si=np.cos(an),np.sin(an);u=np.c_[q@[co,si],q@[-si,co]]/ax;e=np.abs(np.hypot(*u.T)-1);k=e<max(np.percentile(e,88),.01);xx,yy=xx[k],yy[k]
    w=white&m;wy,wx=np.where(w);wc=np.array([X[wy,wx].mean(),Y[wy,wx].mean()]);ws=np.array([X[wy,wx].std(),Y[wy,wx].std()])*2
    print('eye c',c0.round(2),'axes',ax.round(2),'ang',np.degrees(an).round(1),'err',e.max().round(3),'white',wc.round(2),ws.round(2));res.append(np.r_[c0,ax,an,wc,ws])
res.sort(key=lambda q:q[0]);np.savez('olhos.npz',e=np.array(res),d=d,rE=rE,uE=uE)
for e_ in res:
    m=[C[t].mean(1).reshape(px,px,3)[int((half-(e_[1]+k*e_[3]))/(2*half)*px),int((e_[0]+half)/(2*half)*px)] for k in(.8,.3,-.3,-.8)];print('eye colours top-bottom',[tuple(q.round().astype(int)) for q in m])
g=C[:,1]>C[:,0]*1.15
for y in range(48,6,-4):
    xc=np.interp(y,[12,45],[3.2,1.2]);m=g&(np.abs(V[:,1]-y)<1)&(np.abs(V[:,0]-xc)<2.5);z=V[m][:,2];print(y,'z',z.min().round(1),z.max().round(1) if len(z) else '')
for sgn in(-1,1):
    m=g&(V[:,1]>16)&(V[:,1]<36)&((V[:,0]-4)*sgn>8);print('leaf',sgn,V[m].min(0).round(1),V[m].max(0).round(1))
