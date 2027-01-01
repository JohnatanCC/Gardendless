"""
Sons do Gardendless, feitos do zero por síntese (nenhum som gravado).

    pip install numpy scipy
    python tools/sounds/synthesize.py

Recria todos os .wav em public/. O volume de cada som fica no jogo, no `index.ts` da planta
(ou em src/content/interactions/index.ts), e não aqui.

Para um som novo: escreva uma função que devolve as amostras e acrescente uma linha em SOUNDS.
"""
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt
SR=44100; TAU=2*np.pi
def T(d): return np.arange(int(d*SR))/SR
def bp(x,lo,hi,o=2): return sosfilt(butter(o,[lo/(SR/2),min(hi,SR*.49)/(SR/2)],'band',output='sos'),x)
def lp(x,f,o=2): return sosfilt(butter(o,f/(SR/2),'low',output='sos'),x)
def hp(x,f,o=2): return sosfilt(butter(o,f/(SR/2),'high',output='sos'),x)
def env(t,a,d,c=1.): # ataque suave e queda exponencial
    return np.clip(t/a,0,1)**c*np.exp(-np.maximum(0,t-a)/d)
def glide(f): return np.sin(TAU*np.cumsum(f)/SR)
def interp(t,xs,ys,log=False):
    return np.exp(np.interp(t,xs,np.log(ys))) if log else np.interp(t,xs,ys)
def svf(x,fc,q): # filtro passa-banda que varia no tempo
    lo=ba=0.;y=np.empty_like(x);f=2*np.sin(np.pi*np.minimum(fc,SR/7)/SR);k=1/q
    for i in range(len(x)):
        lo+=f[i]*ba;h=x[i]-lo-k*ba;ba+=f[i]*h;y[i]=ba*k
    return y
def poe(y,x,t0,g=1.):
    i=int(t0*SR);n=min(len(x),len(y)-i)
    if n>0:y[i:i+n]+=g*x[:n]
def gota(r,f0,f1,d): # bolha molhada: seno que sobe rápido
    t=T(d*3.2);return glide(f0+(f1-f0)*(1-np.exp(-t/(d*.8))))*env(t,.002,d)*(1+.0*t)
def sino(f,d,brilho=.35):
    t=T(d*5);return (np.sin(TAU*f*t)+brilho*np.sin(TAU*f*2.76*t)*np.exp(-t/(d*.4))+.18*np.sin(TAU*f*5.4*t)*np.exp(-t/(d*.18)))*env(t,.0015,d)
def fecha(y,pico,fim=.02,ata=.005,corte=3400): # acabamento macio: agudos arredondados, entrada sem estalo, sem saturar
    y=hp(y,45);y=.80*lp(y,corte,1)+.20*lp(y,corte*.5,2);y=lp(y,7500,2);y=y/np.max(np.abs(y));y=np.tanh(y*1.6)/np.tanh(1.6)*.6+y*.4
    n=int(fim*SR);y[-n:]*=np.linspace(1,0,n)**2;m=int(ata*SR);y[:m]*=np.sin(np.linspace(0,np.pi/2,m))**2;return y/np.max(np.abs(y))*pico
def pux(s): # rangido: o cipó tensiona e reclama, com estalos de atrito que aceleram e afinam até o ponto de soltar
    r=np.random.default_rng(s);D=.60;t=T(D);k=np.clip(t/.52,0,1);y=np.zeros(len(t))
    # cada estalo do atrito acorda as ressonâncias do cipó (grave, médio e agudo), que sobem com a tensão
    tx=17+60*k**1.3+7*np.sin(TAU*3.1*t+r.uniform(0,6));f=np.cumsum(tx*(1+.10*lp(r.normal(size=len(t)),30)*8))/SR;q=np.flatnonzero(np.diff(np.floor(f))>0);exc=np.zeros(len(t))
    for a in q:exc[a]+=r.uniform(.65,1.15)
    exc=lp(exc,5200)+.004*r.normal(size=len(t));sob=2**(.62*k**1.2)
    for fr,qq,g in((310,7,1.),(655,9,.95),(1180,10,.70),(2050,9,.34)):y+=g*svf(exc,fr*sob*(1+.03*np.sin(TAU*5.5*t+fr)),qq)
    y/=np.max(np.abs(y))
    # corpo grave da tensão, por baixo
    ph=np.cumsum(88*2**(.8*k**1.4))/SR;y+=.20*(np.sin(TAU*ph)+.5*np.sin(TAU*2*ph))*k
    y*=np.interp(t,[0,.025,.22,.36,.50,.55,.60],[0,.50,.62,.85,1,.30,0])*(1+.25*np.sin(TAU*4.3*t+r.uniform(0,6)))
    return fecha(y,.62)
def lan(s): # solta: estalo de chicote, sopro e a mola do braço vibrando
    r=np.random.default_rng(s);D=.62;t=T(D);n=r.normal(size=len(t));y=np.zeros(len(t))
    sop=svf(n,interp(t,[0,.075,.30,.62],[500,2300,900,420],True),1.7)*np.interp(t,[0,.02,.07,.20,.42,.62],[0,.5,1,.45,.1,0])
    y+=1.5*sop
    a=T(.12);poe(y,(glide(520*np.exp(-a/.022)+130))*env(a,.001,.034),.0,.85)            # "plop" ao desgrudar
    m=T(.5);f=150+120*np.exp(-m/.07)+30*np.sin(TAU*21*m)*np.exp(-m/.15);bo=(glide(f)+.45*glide(2.02*f)+.2*glide(3.1*f))*env(m,.004,.105);poe(y,bo,.022,.62)
    c=T(.03);poe(y,hp(r.normal(size=len(c)),2500)*env(c,.0005,.005),.004,.35)
    return fecha(y,.80)
def spl(s): # a alga se espatifa: baque fofo, folha amassada e gotas
    r=np.random.default_rng(s);D=.72;t=T(D);y=np.zeros(len(t));y+=1.05*glide(62+130*np.exp(-t/.028))*env(t,.0015,.085)
    n=r.normal(size=len(t));y+=1.35*lp(svf(n,interp(t,[0,.05,.25,.72],[2400,1100,500,300],True),1.1),3600)*env(t,.002,.062)
    # "squish": ruído molhado que abre e fecha
    y+=.8*svf(n[::-1],interp(t,[0,.03,.10,.17,.3,.72],[500,1700,700,1250,500,300],True),4.5)*np.interp(t,[0,.02,.06,.10,.15,.26,.72],[0,.7,.5,.65,.35,.06,0])
    for i in range(10):poe(y,gota(r,r.uniform(240,560),r.uniform(700,1500),r.uniform(.010,.022)),.05+.42*r.random()**1.5,r.uniform(.10,.24))
    for i in range(26):
        g=T(.012);poe(y,hp(r.normal(size=len(g)),2600)*env(g,.0004,.0022),.01+.24*r.random()**1.4,r.uniform(.05,.16))
    return fecha(y,.80)
def agu(s): # cai na piscina: tibum, espirro e bolhas
    r=np.random.default_rng(s);D=1.05;t=T(D);y=np.zeros(len(t));n=r.normal(size=len(t))
    y+=.95*glide(75+170*np.exp(-t/.040))*env(t,.002,.105)
    y+=1.25*svf(n,interp(t,[0,.03,.16,.5,1.05],[900,3000,1900,1200,900],True),.8)*np.interp(t,[0,.012,.05,.12,.30,.60,1.05],[0,.9,.62,.55,.2,.05,0])
    b=T(.3);poe(y,glide(190+330*(b/.3)**1.6)*np.sin(np.pi*np.clip(b/.16,0,1))**1.3,.085,.75)  # bolha grande fechando
    for i in range(20):poe(y,gota(r,r.uniform(380,900),r.uniform(1000,2400),r.uniform(.009,.020)),.13+.72*r.random()**1.35,r.uniform(.06,.20))
    return fecha(y,.78)
ESC=[0,2,4,7,9]
def nota(g,b=523.25): return b*2**((12*(g//5)+ESC[g%5])/12)
def car(s): # junta sol: acorde que sobe, treme cada vez mais rápido e enche de brilhos
    r=np.random.default_rng(s);D=.90;t=T(D);k=np.clip(t/.84,0,1);y=np.zeros(len(t))
    up=2**(k**1.35);tr=.5+.5*np.sin(TAU*np.cumsum(7+17*k**1.5)/SR);am=np.interp(t,[0,.10,.60,.84,.87,.90],[0,.30,.72,1,.6,0])
    for m,g in((1,1.),(1.26,.55),(1.4983,.7),(2.0,.45),(3.0,.18)):
        for de in(-.0028,.0031):
            ph=np.cumsum(196*m*up*(1+de))/SR;y+=.34*g*(np.sin(TAU*ph)+.33*np.sin(TAU*2*ph)+.16*k*np.sin(TAU*3*ph))*(.62+.38*tr)
    y*=am
    y+=.75*svf(r.normal(size=len(t)),interp(t,[0,.84,.9],[900,5200,5200],True),2.2)*am*k*(.4+.6*tr)
    q=0
    for i in range(15):
        q=(i/14)**.72*.80;poe(y,sino(nota(3+int(i*.62)+int(r.integers(0,2)),523.25),.045),q,.16+.20*i/14)
    return fecha(y,.55)
def tir(s): # dispara: baque quente, "piu" de sol e rastro que se afasta
    r=np.random.default_rng(s);D=.95;t=T(D);y=np.zeros(len(t))
    y+=1.05*glide(58+190*np.exp(-t/.026))*env(t,.0012,.095)
    f=360+1500*np.exp(-t/.052);ph=np.cumsum(f)/SR;y+=.70*(np.sin(TAU*ph)+.42*np.sin(TAU*2*ph)+.22*np.sin(TAU*3*ph))*env(t,.0015,.080)
    y+=.45*svf(r.normal(size=len(t)),interp(t,[0,.04,.30,.95],[1200,4200,1700,700],True),1.2)*np.interp(t,[0,.006,.05,.18,.55,.95],[0,1,.75,.34,.10,0])
    for m,g in((1,.30),(1.4983,.20),(2,.15)):y+=g*np.sin(TAU*392*m*np.cumsum(1-.10*np.clip(t/.9,0,1))/SR)*np.interp(t,[0,.03,.12,.95],[0,.5,.55,0])*(.75+.25*np.sin(TAU*24*t))
    for i in range(7):poe(y,macio(nota(11-i+int(r.integers(0,2)),261.63),.075),.03+.055*i,.17*(1-i/9))
    return fecha(y,.82)
def macio(f,d): # sininho macio, de madeira: quase só a nota, com entrada suave
    t=T(d*5);return (np.sin(TAU*f*t)+.16*np.sin(TAU*2*f*t)*np.exp(-t/(d*.5))+.07*np.sin(TAU*3.9*f*t)*np.exp(-t/(d*.16)))*env(t,.007,d)
def est(s): # acerta: sopro quente e fofo, com sininhos graves em acorde maior
    r=np.random.default_rng(s);D=1.05;t=T(D);y=np.zeros(len(t))
    y+=.80*glide(60+110*np.exp(-t/.038))*env(t,.004,.090)
    y+=.55*lp(svf(r.normal(size=len(t)),interp(t,[0,.03,.22,1.05],[700,1900,900,450],True),.9),2600)*env(t,.006,.095)
    for i,g in enumerate(r.permutation([3,5,6,7,8,10])):poe(y,macio(nota(int(g),261.63),r.uniform(.10,.16)),.010+.055*i+r.uniform(0,.014),.32*(1-i*.08))
    return fecha(lp(y,4200),.72,.08)
# ---------- vozinhas e ações
def voz(f0,F,inc=1.25,ar=0.,r=None): # corda vocal de desenho: harmônicos passando pelas ressonâncias da boca
    ph=np.cumsum(f0)/SR;x=sum(np.sin(TAU*n*ph)/n**inc for n in range(1,16))
    if ar:x=x+ar*r.normal(size=len(x))
    return sum(g*svf(x,np.broadcast_to(np.asarray(fr,float),len(x)).copy(),q) for fr,q,g in F)
def sil(t,ini,fim,d): # contorno de uma sílaba
    return np.interp(t,[0,ini,d*.55,d-fim,d,9],[0,1,.85,.55,0,0])
def folha(r,D,xs,ys,lo=900,hi=3200): # farfalhar de folhas: grãos de ruído
    t=T(D);n=r.normal(size=len(t));g=np.clip(lp(np.abs(r.normal(size=len(t))),55,2)*2.2-.9,0,None);return bp(n,lo,hi)*(.35+g)*np.interp(t,xs,ys)
def blo(r,f,d,sobe=1.25): # voz da lançadora: grave, molhada e borbulhante
    t=T(d);k=t/d;f0=f*np.interp(k,[0,.18,.7,1],[.80,1.,sobe,sobe*.94])*(1+.018*np.sin(TAU*7*t))
    v=voz(f0,[(interp(k,[0,.22,.6,1],[260,560,470,330],True),5,1.),(interp(k,[0,.22,.6,1],[640,1080,900,700],True),6,.42),(2100,6,.07)],1.15)
    v*=sil(t,.022,.07,d)*(1+.34*np.sin(TAU*np.cumsum(17+9*k)/SR)) # gorgolejo
    v/=np.max(np.abs(v));poe(v,gota(r,f*2.2,f*5.2,.016),0,.38);return v
def tu(f,d,desliza=1.,vib=.012): # voz da solar: assobio redondo saindo do tubo
    t=T(d);k=t/d;f0=f*np.interp(k,[0,.10,.55,1],[.88,1.,1+(desliza-1)*.75,desliza])*(1+vib*np.sin(TAU*6.2*t)*np.clip(k*2,0,1))
    ph=np.cumsum(f0)/SR;x=np.sin(TAU*ph)+.34*np.sin(TAU*2*ph)+.20*np.sin(TAU*3*ph)+.05*np.sin(TAU*4*ph)
    x=.55*x+.45*svf(x,interp(k,[0,.2,1],[480,980,720],True),2.5);x*=sil(t,.016,.06,d);return x/np.max(np.abs(x))
def terra(r,D,t0,g=1.): # plantar: "tup" fofo na terra com torrõezinhos caindo
    y=np.zeros(int(D*SR));a=T(.3);poe(y,glide(70+95*np.exp(-a/.030))*env(a,.004,.075),t0,1.*g);b=T(.22);poe(y,lp(svf(r.normal(size=len(b)),interp(b,[0,.05,.22],[1300,700,380],True),1.),2200)*env(b,.004,.040),t0,1.1*g)
    for _ in range(15):
        c=T(.03);poe(y,bp(r.normal(size=len(c)),500,2400)*env(c,.001,.006),t0+.05+.38*r.random()**1.5,r.uniform(.12,.42)*g)
    return y
def a_fel(s): # três balançadas felizes: "blô, blô, blôo?"
    r=np.random.default_rng(s);D=1.55;y=np.zeros(int(D*SR));y+=.35*folha(r,D,[0,.10,.20,.34,.46,.56,.70,.82,.92,1.15,1.55],[0,.3,1,.2,.4,1,.2,.4,1,.15,0])[:len(y)]
    for i,(t0,f,d,q) in enumerate(((.13,118,.27,1.12),(.49,140,.27,1.12),(.85,158,.42,1.42))):poe(y,blo(r,f*r.uniform(.97,1.03),d,q),t0,.75+.1*i)
    for _ in range(7):poe(y,gota(r,r.uniform(300,520),r.uniform(800,1350),.015),r.uniform(.95,1.38),r.uniform(.08,.2))
    return fecha(y,.7,.06)
def a_dan(s): # apanha: baque nas folhas e um "uôh" que murcha
    r=np.random.default_rng(s);D=.66;t=T(D);y=.9*glide(75+100*np.exp(-t/.026))*env(t,.003,.055)+.8*folha(r,D,[0,.012,.07,.2,.4,.66],[0,1,.6,.25,.08,0])
    d=.46;u=T(d);k=u/d;f0=172*r.uniform(.96,1.04)*np.interp(k,[0,.12,1],[.92,1.12,.62])*(1+.03*np.sin(TAU*11*u)*k)
    v=voz(f0,[(interp(k,[0,.2,.6,1],[330,620,480,300],True),5,1.),(interp(k,[0,.2,1],[760,1150,680],True),6,.45)],1.1)*sil(u,.02,.12,d)*(1+.22*np.sin(TAU*23*u));poe(y,v/np.max(np.abs(v)),.05,.85)
    return fecha(y,.7,.05)
def a_pla(s): # brota da terra, abre as folhas e dá um "blup" de pronta
    r=np.random.default_rng(s);D=1.15;y=terra(r,D,.17);y=y+.55*folha(r,D,[0,.2,.34,.46,.62,.80,1.0,1.15],[0,.05,.55,1,.35,.35,.05,0],700,2800)[:len(y)]
    poe(y,blo(r,122*r.uniform(.97,1.03),.24,1.35),.70,.60);return fecha(y,.7,.05)
def a_mer(s): # entra na piscina: mergulho macio, água fechando e bolhas subindo
    r=np.random.default_rng(s);D=1.18;t=T(D);y=np.zeros(len(t));a=T(1.);n=r.normal(size=len(a))
    poe(y,glide(72+120*np.exp(-a/.05))*env(a,.006,.12),.17,.95);poe(y,svf(n,interp(a,[0,.05,.22,1.],[600,1900,1200,600],True),.8)*np.interp(a,[0,.03,.12,.35,.7,1.],[0,1,.55,.22,.05,0]),.15,1.1)
    b=T(.34);poe(y,glide(150+260*(b/.34)**1.5)*np.sin(np.pi*np.clip(b/.20,0,1))**1.3,.26,.65)
    for i in range(16):poe(y,gota(r,r.uniform(280,620),r.uniform(800,1700),r.uniform(.011,.022)),.32+.72*r.random()**1.1,r.uniform(.08,.22))
    return fecha(y,.7,.08)
def s_fel(s): # pula girando: assobio que sobe, pousa e dá mais dois toques
    r=np.random.default_rng(s);D=1.62;y=np.zeros(int(D*SR));b=nota(3+int(r.integers(0,2)),261.63)
    poe(y,tu(b*.75,.46,1.5,.02),.15,.72);v=T(.6);poe(y,svf(r.normal(size=len(v)),interp(v,[0,.3,.6],[500,1500,600],True),1.4)*np.sin(np.pi*v/.6)**2,.16,.30)
    for t0,g in((.77,.8),(1.41,.55)):a=T(.2);poe(y,glide(78+80*np.exp(-a/.025))*env(a,.004,.045),t0,g)
    poe(y,tu(b*1.0,.15),.80,.62);poe(y,tu(b*1.26,.15),.99,.66);poe(y,tu(b*1.5,.36,1.06,.022),1.17,.74)
    for i,m in enumerate((1.5,2.,2.52)):poe(y,macio(b*m,.10),1.19+.06*i,.20)
    return fecha(y,.7,.06)
def s_dan(s): # apanha: "fuén" abafado saindo do tubo
    r=np.random.default_rng(s);D=.66;t=T(D);y=.9*glide(80+110*np.exp(-t/.026))*env(t,.003,.055)+.45*folha(r,D,[0,.012,.08,.25,.66],[0,1,.4,.08,0],600,2600)
    poe(y,tu(392*r.uniform(.96,1.04),.42,.56,.035),.05,.80);return fecha(y,.7,.05)
def s_nad(s): # não sabe nadar: "ã-ã", dois toques descendo
    r=np.random.default_rng(s);D=.68;y=np.zeros(int(D*SR));q=r.uniform(.98,1.03);poe(y,tu(370*q,.19,.93,.0),.02,.8);poe(y,tu(277*q,.34,.86,.03),.28,.85);return fecha(y,.7,.05)
def s_pla(s): # brota e desabrocha: terra, notinhas abrindo com as pétalas e um "tu!" de bom dia
    r=np.random.default_rng(s);D=1.16;y=terra(r,D,.17,.85);y=y+.35*folha(r,D,[0,.3,.42,.58,.75,1.16],[0,.1,.8,.8,.2,0],700,2600)[:len(y)]
    for i,g in enumerate((2,3,5,6,7,8)):poe(y,macio(nota(g,261.63),.11),.35+.058*i,.30+.02*i)
    poe(y,tu(nota(5,261.63),.24,1.12,.02),.80,.62);return fecha(y,.7,.05)
# ---------- encontro: a ervilha curiosa cutuca a catapulta
def e_cur(s): # "hm-hmm?" curioso, subindo no fim
    r=np.random.default_rng(s);D=.72;y=np.zeros(int(D*SR));q=r.uniform(.97,1.04);poe(y,tu(330*q,.15,1.04,.0),.02,.55);poe(y,tu(349*q,.38,1.46,.02),.25,.75);return fecha(y,.7,.06)
def e_toq(s): # encostou: "boc" oco e macio, com a folha mexendo
    r=np.random.default_rng(s);D=.34;y=np.zeros(int(D*SR));a=T(.3);poe(y,glide(250+260*np.exp(-a/.012))*env(a,.003,.045)+.4*glide(505+300*np.exp(-a/.012))*env(a,.003,.022),.0,1.);y=y+.35*folha(r,D,[0,.02,.09,.2,.34],[0,.8,.5,.15,0],700,2600)[:len(y)];return fecha(y,.7,.04)
def e_sus(s): # susto: "UÔP!" que dispara para cima, folhas arrepiando
    r=np.random.default_rng(s);D=.62;y=.75*folha(r,D,[0,.02,.10,.26,.40,.62],[0,.7,1,.5,.2,0],800,3000);d=.34;u=T(d);k=u/d
    f0=150*r.uniform(.97,1.04)*np.interp(k,[0,.30,.62,1],[.85,2.05,2.30,1.75])*(1+.02*np.sin(TAU*17*u))
    v=voz(f0,[(interp(k,[0,.25,.6,1],[330,760,820,460],True),4.5,1.),(interp(k,[0,.25,1],[800,1350,1000],True),6,.5)],1.05)*sil(u,.014,.07,d);poe(y,v/np.max(np.abs(v)),.02,1.)
    a=T(.2);poe(y,glide(72+85*np.exp(-a/.028))*env(a,.004,.05),.40,.7);return fecha(y,.7,.05)
def e_bra(s): # brava: resmungo rouco "grrrr-hmf! hmf!"
    r=np.random.default_rng(s);D=1.35;y=np.zeros(int(D*SR));q=r.uniform(.96,1.04)
    def ros(f,d,ab,rouco):
        t=T(d);k=t/d;f0=f*q*np.interp(k,[0,.3,1],[.94,1.08,.90]);v=voz(f0,[(interp(k,[0,.5,1],[290,430*ab,300],True),4.5,1.),(interp(k,[0,.5,1],[780,980*ab,720],True),6,.5)],1.0,.05,r)*sil(t,.03,.08,d)*(1-rouco+rouco*np.clip(.5+.5*np.sin(TAU*27*t),0,1)**.8);return v/np.max(np.abs(v))
    poe(y,ros(92,.52,1.,.62),.0,.75)
    for t0 in(.60,.98):
        poe(y,ros(128,.20,1.35,.25),t0,.85);b=T(.2);poe(y,svf(r.normal(size=len(b)),interp(b,[0,.2],[1500,600],True),1.2)*env(b,.012,.045),t0+.10,.42)
    return fecha(y,.7,.06)

# ---------- carnívora: voz grave, rouca e guloso-simpática
def ros(r,f0,d,ab=1.,rouco=.45): # ronco de boca cheia: abre em "ô" e volta
    t=T(d);k=t/d;v=voz(f0*(1+.02*np.sin(TAU*9*t)),[(interp(k,[0,.35,.7,1],[260,520*ab,470*ab,290],True),4.5,1.),(interp(k,[0,.35,1],[700,1020*ab,680],True),6,.42),(2000,6,.05)],1.05,.04,r)
    v*=sil(t,.03,.09,d)*(1-rouco+rouco*np.clip(.5+.5*np.sin(TAU*24*t),0,1)**.8);return v/np.max(np.abs(v))
def nhac(r,g=1.): # mandíbula fechando: "clomp" oco de madeira, abafado
    a=T(.26);y=glide(118+210*np.exp(-a/.013))*env(a,.002,.055)+.42*glide(390+240*np.exp(-a/.010))*env(a,.002,.020);b=T(.05);poe(y,bp(r.normal(size=len(b)),500,2300)*env(b,.001,.009),0,.5);return g*y
def c_arm(s): # arma o bote: puxa o ar e ronca subindo
    r=np.random.default_rng(s);D=.58;t=T(D);y=.55*svf(r.normal(size=len(t)),interp(t,[0,.40,.58],[380,1500,900],True),1.5)*np.interp(t,[0,.08,.38,.50,.58],[0,.35,1,.35,0])
    u=T(.50);poe(y,ros(r,84*r.uniform(.96,1.04)*np.interp(u/.5,[0,.75,1],[.9,1.45,1.5]),.50,1.1,.55),.02,.75);return fecha(y,.62,.05)
def c_boc(s): # o bote: sopro curto e a bocarra fechando
    r=np.random.default_rng(s);D=.52;t=T(D);y=.75*svf(r.normal(size=len(t)),interp(t,[0,.05,.16,.52],[600,1900,800,400],True),1.3)*np.interp(t,[0,.03,.07,.18,.52],[0,.8,.6,.08,0])
    poe(y,nhac(r),.055,1.15);y+=.55*np.concatenate([np.zeros(int(.055*SR)),(glide(58+60*np.exp(-t/.03))*env(t,.004,.085))])[:len(y)];return fecha(y,.76,.05)
def c_mas(s): # "nhoc": mastigada molhada e abafada
    r=np.random.default_rng(s);D=.40;t=T(D);y=np.zeros(len(t));n=r.normal(size=len(t));q=r.uniform(.92,1.08)
    y+=.9*svf(n,interp(t,[0,.05,.12,.22,.40],[380*q,1150*q,520*q,900*q,340],True),3.6)*np.interp(t,[0,.03,.08,.13,.20,.40],[0,.8,.45,.55,.12,0])
    poe(y,nhac(r,.55),.02,1.);poe(y,gota(r,210*q,520*q,.020),.13,.45);poe(y,gota(r,280*q,640*q,.014),.20,.25);return fecha(y,.62,.05)
def c_eng(s): # engole: "gluup" que desce pelo cabo, baque na barriga e um arrotinho
    r=np.random.default_rng(s);D=1.62;y=np.zeros(int(D*SR));q=r.uniform(.96,1.05)
    a=T(.34);k=a/.34;poe(y,glide(q*interp(k,[0,.25,1],[210,330,105],True))*np.sin(np.pi*k)**.8*(1+.25*np.sin(TAU*19*a)),.30,.85);poe(y,gota(r,170*q,560*q,.030),.36,.55)
    for i,t0 in enumerate((.60,.76,.92)):poe(y,gota(r,(260-45*i)*q,(520-80*i)*q,.022),t0,.38)
    b=T(.3);poe(y,glide(56+70*np.exp(-b/.03))*env(b,.006,.075),.90,.85)
    u=T(.30);poe(y,ros(r,96*q*np.interp(u/.3,[0,.3,1],[.85,1.12,.80]),.30,1.35,.75),1.13,.62);return fecha(y,.66,.07)
def c_fel(s): # dois pulinhos: "rô! rôu-rô!" satisfeito
    r=np.random.default_rng(s);D=1.55;y=np.zeros(int(D*SR));q=r.uniform(.96,1.04)
    for t0,f,d in((.13,128,.24),(.66,142,.24),(1.02,166,.34)):u=T(d);poe(y,ros(r,q*f*np.interp(u/d,[0,.3,1],[.85,1.22,1.0]),d,1.2,.28),t0,.8)
    for t0 in(.52,1.06):a=T(.22);poe(y,glide(72+80*np.exp(-a/.026))*env(a,.004,.05),t0,.6)
    y+=.30*folha(r,D,[0,.12,.24,.40,.64,.78,.94,1.2,1.55],[0,.2,1,.2,.3,1,.3,.1,0],700,2600)[:len(y)];return fecha(y,.68,.06)
def c_dan(s): # apanha: baque e um "ôrf" de cara feia
    r=np.random.default_rng(s);D=.64;t=T(D);y=.9*glide(74+100*np.exp(-t/.026))*env(t,.003,.055)+.55*folha(r,D,[0,.012,.08,.25,.64],[0,1,.45,.08,0],700,2600)
    d=.40;u=T(d);poe(y,ros(r,r.uniform(.96,1.04)*146*np.interp(u/d,[0,.12,1],[.95,1.18,.60]),d,1.15,.40),.05,.9);return fecha(y,.68,.05)
def c_nad(s): # não entra na água: resmungo "hum-nrr"
    r=np.random.default_rng(s);D=.74;y=np.zeros(int(D*SR));q=r.uniform(.97,1.04);u=T(.20);poe(y,ros(r,q*132*np.interp(u/.2,[0,1],[1.05,.92]),.20,.7,.2),.02,.8);u=T(.40);poe(y,ros(r,q*100*np.interp(u/.4,[0,1],[1.02,.74]),.40,.75,.6),.28,.9);return fecha(y,.68,.06)
def c_pla(s): # brota, desenrola e estala a boca duas vezes
    r=np.random.default_rng(s);D=1.20;y=terra(r,D,.17,.9);y=y+.40*folha(r,D,[0,.30,.42,.58,.80,1.20],[0,.1,.9,.6,.15,0],700,2600)[:len(y)]
    u=T(.30);poe(y,ros(r,104*r.uniform(.97,1.03)*np.interp(u/.3,[0,1],[.85,1.4]),.30,1.1,.35),.38,.45);poe(y,nhac(r),.67,.60);poe(y,nhac(r),.87,.50);return fecha(y,.7,.05)
# ---------- batalha
def b_gem(s): # gemido de zumbi: "uuuhng" preguiçoso, bem grave
    r=np.random.default_rng(s);D=1.35;y=np.zeros(int(D*SR));d=1.15;u=T(d);k=u/d;f0=r.uniform(74,96)*np.interp(k,[0,.25,.6,1],[.88,1.12,1.0,.72])*(1+.03*np.sin(TAU*4.3*u+r.uniform(0,6)))
    v=voz(f0,[(interp(k,[0,.35,.75,1],[270,480,400,260],True),4.5,1.),(interp(k,[0,.35,1],[640,900,620],True),6,.38)],1.1,.05,r)*sil(u,.14,.28,d)*(.72+.28*np.clip(.5+.5*np.sin(TAU*19*u),0,1));poe(y,v/np.max(np.abs(v)),.05,1.);return fecha(y,.6,.10,.02)
def b_mor(s): # mordida na planta: folha amassada, abafada
    r=np.random.default_rng(s);D=.28;y=.9*folha(r,D,[0,.012,.05,.10,.14,.28],[0,1,.35,.75,.2,0],420,1900);poe(y,nhac(r,.5),.0,1.);return fecha(y,.6,.04)
def b_cai(s): # cai na grama: dois baques fofos
    r=np.random.default_rng(s);D=1.0;y=.30*folha(r,D,[0,.5,.60,.72,.85,1.0],[0,.1,1,.5,.1,0],500,2200);a=T(.3)
    for t0,g in((.52,1.),(.70,.45)):poe(y,glide(54+62*np.exp(-a/.03))*env(a,.005,.07),t0,g)
    d=.42;u=T(d);poe(y,ros(r,92*np.interp(u/d,[0,1],[1.1,.62]),d,.8,.4),.02,.45);return fecha(y,.66,.06)
def b_vas(s): # vaso quebra: toc oco de barro e cacos abafados
    r=np.random.default_rng(s);D=.6;y=.34*folha(r,D,[0,.012,.05,.12,.17,.24,.32,.6],[0,1,.35,.12,.6,.15,.3,0],420,1700);a=T(.3)
    for t0,f,g in((.0,r.uniform(205,230),1.),(.13,r.uniform(290,320),.38),(.21,r.uniform(250,275),.28)):poe(y,(glide(f+70*np.exp(-a/.01))+.35*glide(2.31*f+60*np.exp(-a/.01)))*env(a,.002,.045),t0,g)
    return fecha(y,.62,.06)
def b_pop(s): # a cabeça solta: rolha grave e fofa
    r=np.random.default_rng(s);D=.42;y=.16*folha(r,D,[0,.01,.05,.16,.42],[0,1,.4,.1,0],420,1500);a=T(.26);q=r.uniform(.93,1.07)
    poe(y,glide(q*(118+150*np.clip(a/.045,0,1)*np.exp(-np.maximum(0,a-.045)/.05)))*env(a,.004,.06),.0,1.);poe(y,glide(q*(70+50*np.exp(-a/.02)))*env(a,.004,.05),.13,.5);return fecha(y,.58,.06)
def b_tor(s): # o tronco do gigante bate: pancada funda no chão, madeira e terra caindo
    r=np.random.default_rng(s);D=.85;y=.30*folha(r,D,[0,.012,.06,.18,.30,.55,.85],[0,1,.55,.22,.30,.08,0],260,1300);a=T(.5);q=r.uniform(.94,1.06)
    poe(y,glide(q*(46+96*np.exp(-a/.028)))*env(a,.003,.13),.0,1.2);poe(y,glide(q*(168+90*np.exp(-a/.012)))*env(a,.002,.045),.004,.42);poe(y,glide(q*(60+34*np.exp(-a/.03)))*env(a,.004,.06),.19,.35);return fecha(y,.72,.1)
def b_est(s): # o balão estoura: "pó" cheio e macio, e a borracha murchando
    r=np.random.default_rng(s);D=.55;y=.42*folha(r,D,[0,.004,.03,.09,.2,.55],[0,1,.45,.12,.04,0],380,2100);a=T(.3);q=r.uniform(.93,1.07)
    poe(y,glide(q*(92+210*np.exp(-a/.018)))*env(a,.0015,.055),.0,1.1);u=T(.26);poe(y,glide(q*interp(u,[0,.26],[330,150],True)*(1+.09*np.sin(TAU*27*u)))*env(u,.02,.08),.09,.22);return fecha(y,.66,.08)
def b_ama(s): # o balão leva um golpe e aguenta: "bóin" surdo de borracha
    r=np.random.default_rng(s);D=.42;t=T(D);q=r.uniform(.94,1.07);y=glide(q*(150+70*np.exp(-t/.03))*(1+.10*np.sin(TAU*13*t)*np.exp(-t/.14)))*env(t,.004,.085);y+=.25*glide(q*310*(1+.08*np.sin(TAU*13*t)))*env(t,.004,.04);y+=.22*folha(r,D,[0,.006,.04,.12,.42],[0,1,.3,.05,0],300,1400);return fecha(y,.62,.08)
def b_bal(s): # o balde cai: lata oca, abafada, que quica duas vezes
    r=np.random.default_rng(s);D=.62;y=.25*folha(r,D,[0,.004,.04,.14,.18,.3,.62],[0,1,.2,.03,.4,.05,0],500,2300);a=T(.4);q=r.uniform(.95,1.05)
    for t0,g in((.0,1.),(.17,.45),(.29,.2)):
        for f,p,d in((236,1.,.07),(397,.55,.09),(655,.3,.06),(1010,.13,.035)):poe(y,glide(q*f*(1+.12*np.exp(-a/.008)))*env(a,.0015,d),t0,g*p)
    return fecha(y,.62,.08)
def b_por(s): # o tiro para na porta: tela de arame que treme e a madeira batendo, abafadas
    r=np.random.default_rng(s);D=.42;y=.22*folha(r,D,[0,.004,.03,.12,.42],[0,1,.25,.06,0],450,2000);a=T(.35);q=r.uniform(.94,1.06)
    poe(y,glide(q*(150+70*np.exp(-a/.01)))*env(a,.0015,.04),.0,.9)
    for f,p,d in((318,.5,.08),(487,.28,.07),(742,.13,.045)):poe(y,glide(q*f*(1+.03*np.sin(TAU*31*a)))*env(a,.002,d),.004,p)
    return fecha(y,.56,.07)
def b_pa(s): # a pá: a lâmina raspa e entra na terra, e um punhado cai de volta
    r=np.random.default_rng(s);D=.62;y=terra(r,D,.03,1.);a=T(.3);q=r.uniform(.95,1.05)
    for f,p,d in((612,.16,.05),(905,.07,.03)):poe(y,glide(q*f*np.ones(len(a)))*env(a,.002,d),.02,p)
    poe(y,glide(q*(118+80*np.exp(-a/.016)))*env(a,.003,.06),.03,.7);poe(y,folha(r,.25,[0,.02,.1,.25],[0,1,.4,0],420,1500),.30,.5);return fecha(y,.58,.08)
def b_cru(s): # a coruja do cemitério: "hu, hu-huuu" grave e soprado
    r=np.random.default_rng(s);D=1.7;y=np.zeros(int(D*SR));q=r.uniform(.94,1.05)
    for t0,d,g in((.02,.20,.7),(.42,.16,.75),(.64,.62,1.)):
        a=T(d+.25);f=q*(300+26*np.sin(np.pi*np.clip(a/d,0,1)))*(1+.006*np.sin(TAU*5.5*a));e=np.clip(a/.05,0,1)*np.clip((d+.2-a)/.2,0,1)
        poe(y,(glide(f)+.10*glide(2*f)+.10*lp(r.normal(size=len(a)),900))*e,t0,g)
    return fecha(lp(y,1800),.5,.1)
def b_sal(s): # finca a vara e salta: "toc" de madeira e um sopro que sobe e desce
    r=np.random.default_rng(s);D=.7;t=T(D);a=T(.2);q=r.uniform(.95,1.06);y=.55*svf(r.normal(size=len(t)),interp(t,[0,.1,.4,.7],[380,520,1500,600],True),1.8)*np.interp(t,[0,.08,.32,.55,.7],[0,.15,1,.3,0])
    poe(y,glide(q*(190+160*np.exp(-a/.009)))*env(a,.0015,.045),.03,.9);b=T(.3);poe(y,glide(q*(120+50*np.sin(TAU*16*b)*np.exp(-b/.08)))*env(b,.004,.07),.05,.45)
    return fecha(y,.55,.08)
def b_alm(s): # a alma sobe: "uuuuh" de fantasma, grave e soprado, com três notinhas macias
    r=np.random.default_rng(s);D=2.6;y=np.zeros(int(D*SR));d=2.2;u=T(d);k=u/d;f0=interp(k,[0,.35,1],[128,150,232],True)*(1+.022*np.sin(TAU*5.1*u)*np.clip(k*3,0,1))
    v=voz(f0,[(interp(k,[0,.5,1],[300,360,430],True),5,1.),(interp(k,[0,1],[700,820],True),7,.22)],.75,.10,r)*sil(u,.35,.9,d);poe(y,v/np.max(np.abs(v)),.0,.9)
    for i,n in enumerate((0,2,4)):poe(y,macio(nota(n,196.),.16),.55+.42*i,.24)
    return fecha(y,.52,.25,.03)
def b_sol(s): # recolhe sol: duas notinhas macias de madeira
    r=np.random.default_rng(s);D=.62;y=np.zeros(int(D*SR));g=5+int(r.integers(0,2))
    poe(y,macio(nota(g,261.63),.085),.0,.7);poe(y,macio(nota(g+2,261.63),.11),.075,.8);return fecha(y,.6,.08)
def b_nao(s): # não pode: "tum-tum" surdo
    D=.36;y=np.zeros(int(D*SR));a=T(.2)
    for t0,f in((.0,150),(.13,118)):poe(y,(glide(f+60*np.exp(-a/.012))+.25*glide(2*f+60*np.exp(-a/.012)))*env(a,.004,.045),t0,.9)
    return fecha(y,.6,.05)
def b_ond(s): # onda enorme: tambores e um coro grave que cresce
    r=np.random.default_rng(s);D=2.5;t=T(D);y=np.zeros(len(t));a=T(.6)
    for t0,g in((.0,.8),(.42,.7),(.84,1.),(1.26,.8),(1.47,1.)):poe(y,glide(56+70*np.exp(-a/.03))*env(a,.004,.12),t0,g)
    for m,g in((1,.5),(1.1892,.36),(1.4983,.40),(2,.18)):
        ph=np.cumsum(98*m*(1+.004*np.sin(TAU*5*t)))/SR;y+=.42*g*(np.sin(TAU*ph)+.4*np.sin(TAU*2*ph))*np.interp(t,[0,.7,1.6,1.9,2.5],[0,.35,1,.8,0])
    return fecha(y,.68,.25)
def b_per(s): # perdeu: três notas do tubo descendo, murchas
    D=1.9;y=np.zeros(int(D*SR))
    for t0,f,d in((.0,262,.34),(.40,233,.34),(.80,196,.85)):poe(y,tu(f,d,.90 if d<.5 else .72,.03),t0,.8)
    return fecha(y,.62,.12)
def b_pre(s): # "preparar", "apontar": um toque de madeira com a terra respondendo
    D=.5;y=np.zeros(int(D*SR));a=T(.3);poe(y,macio(nota(5,261.63),.10),.0,.8);poe(y,macio(nota(3,261.63),.08),.0,.4);poe(y,glide(84+60*np.exp(-a/.02))*env(a,.004,.05),.0,.5);return fecha(y,.6,.08)
def b_vai(s): # "plantar!": o acorde se abre, subindo
    r=np.random.default_rng(s);D=1.1;y=.10*folha(r,D,[0,.05,.16,.4,1.1],[0,.5,1,.2,0]);a=T(.4);poe(y,glide(78+80*np.exp(-a/.025))*env(a,.004,.07),.0,.6)
    for i,n in enumerate((5,7,8,10)):poe(y,macio(nota(n,261.63),.17),.045*i,.6)
    return fecha(y,.62,.15)
def b_eng(s): # a última mordida: folha rasgando e um "glup" grave
    r=np.random.default_rng(s);D=.62;y=.75*folha(r,D,[0,.012,.06,.13,.17,.30,.62],[0,1,.4,.9,.3,.05,0],420,1700);poe(y,nhac(r,.6),.0,1.);b=T(.16);q=r.uniform(.94,1.06)
    poe(y,glide(q*(118+190*(b/.16)**1.8))*np.sin(np.pi*b/.16)**1.2,.27,.95);a=T(.2);poe(y,glide(q*(66+40*np.exp(-a/.02)))*env(a,.004,.05),.42,.5);return fecha(y,.62,.08)
def b_peg(s): # pega a carta: "toc" curtinho de papelão
    r=np.random.default_rng(s);D=.16;y=.22*folha(r,D,[0,.006,.04,.16],[0,1,.2,0],500,1900);a=T(.14);q=r.uniform(.96,1.05);poe(y,glide(q*(262+90*np.exp(-a/.008)))*env(a,.002,.022),.0,.9);return fecha(y,.55,.04)
def v_tir(s): # dispara-ervilha atira: "pú" redondo de zarabatana, com um sopro curto
    r=np.random.default_rng(s);D=.34;t=T(D);q=r.uniform(.94,1.06);a=T(.22)
    y=.55*svf(r.normal(size=len(t)),interp(t,[0,.03,.12,.34],[500,1500,700,350],True),1.6)*np.interp(t,[0,.006,.05,.16,.34],[0,1,.45,.08,0]);poe(y,glide(q*(170+260*np.exp(-a/.022)))*env(a,.003,.05),.0,1.);poe(y,glide(q*(330+120*np.clip(a/.04,0,1)))*env(a,.004,.022),.012,.35)
    return fecha(y,.62,.06)
def v_acr(s): # a ervilha acerta: "ploc" de casca e um respingo pequeno
    r=np.random.default_rng(s);D=.32;t=T(D);y=.8*svf(r.normal(size=len(t)),interp(t,[0,.04,.32],[1700,800,350],True),1.3)*env(t,.002,.035);a=T(.2);poe(y,glide(r.uniform(105,125)+150*np.exp(-a/.014))*env(a,.002,.045),.0,1.)
    for i in range(4):poe(y,gota(r,r.uniform(300,480),r.uniform(700,1100),r.uniform(.009,.015)),.03+.13*r.random(),r.uniform(.1,.2))
    return fecha(y,.6,.06)
# ---------- duplaervilha: mais grave e decidida que a Dispara-ervilha
def d_tir(s): # atira: "pó" mais seco e pesado, para dois seguidos soarem como rajada
    r=np.random.default_rng(s);D=.27;t=T(D);q=r.uniform(.95,1.05);a=T(.2)
    y=.6*svf(r.normal(size=len(t)),interp(t,[0,.025,.10,.27],[420,1250,560,300],True),1.6)*np.interp(t,[0,.005,.04,.13,.27],[0,1,.4,.06,0]);poe(y,glide(q*(128+230*np.exp(-a/.018)))*env(a,.003,.045),.0,1.);poe(y,glide(q*(250+90*np.clip(a/.035,0,1)))*env(a,.004,.018),.01,.35)
    return fecha(y,.62,.05)
def d_voz(r,f,d,ab=1.1,rouco=.18): return ros(r,f*np.interp(T(d)/d,[0,.3,1],[.9,1.15,1.]),d,ab,rouco)
def d_fel(s): # feliz: "rá! rá-rá!" de quem ganhou a aposta
    r=np.random.default_rng(s);D=1.2;y=np.zeros(int(D*SR));q=r.uniform(.97,1.04)
    for t0,f,d in((.06,190,.18),(.44,205,.16),(.64,240,.30)):poe(y,d_voz(r,q*f,d),t0,.8)
    return fecha(y,.66,.06)
def d_dan(s): # dano: toque e um "ôu!" indignado
    r=np.random.default_rng(s);D=.56;t=T(D);y=.8*glide(84+110*np.exp(-t/.024))*env(t,.003,.05);d=.34;poe(y,ros(r,r.uniform(.96,1.04)*205*np.interp(T(d)/d,[0,.15,1],[1.,1.2,.68]),d,1.15,.25),.05,.9);return fecha(y,.66,.05)
def d_nad(s): # recusa a água: "nã-nã" firme
    r=np.random.default_rng(s);D=.62;y=np.zeros(int(D*SR));q=r.uniform(.97,1.04);poe(y,d_voz(r,q*186,.17,.8),.02,.8);poe(y,d_voz(r,q*146,.28,.8,.3),.25,.9);return fecha(y,.66,.05)
def d_pla(s): # brota: terra, folhas e dois "pó" de aquecimento
    r=np.random.default_rng(s);D=1.15;y=terra(r,D,.17,.9);y=y+.35*folha(r,D,[0,.3,.42,.58,.8,1.15],[0,.1,.9,.6,.15,0],700,2600)[:len(y)];poe(y,d_tir(s+7),.60,.7);poe(y,d_tir(s+8),.80,.8);return fecha(y,.7,.05)
def d_cur(s): # curiosa: "hmm?" desconfiado
    r=np.random.default_rng(s);D=.60;y=np.zeros(int(D*SR));d=.46;poe(y,ros(r,r.uniform(.97,1.04)*150*np.interp(T(d)/d,[0,.4,1],[1.,.94,1.42]),d,.65,.12),.04,.8);return fecha(y,.62,.06)
# ---------- cacto: voz rouca e seca de quem não gosta de abraço
def k_voz(r,f,d,ab=.9): return ros(r,f*np.interp(T(d)/d,[0,.25,1],[.95,1.1,.88]),d,ab,.42)
def k_esp(s): # cospe o espinho: sopro curto e seco
    r=np.random.default_rng(s);D=.26;t=T(D);q=r.uniform(.95,1.05);a=T(.16)
    y=.8*svf(r.normal(size=len(t)),interp(t,[0,.03,.12,.26],[700,1900,900,500],True),2.)*np.interp(t,[0,.006,.05,.14,.26],[0,1,.4,.06,0]);poe(y,glide(q*(170+260*np.exp(-a/.014)))*env(a,.002,.03),.0,.8);return fecha(y,.58,.05)
def k_fur(s): # o espinho fura: "tchoc" fofo
    r=np.random.default_rng(s);D=.2;y=.5*folha(r,D,[0,.006,.03,.09,.2],[0,1,.35,.08,0],600,2200);a=T(.14);poe(y,glide(r.uniform(.94,1.06)*(150+190*np.exp(-a/.012)))*env(a,.002,.03),.0,1.);return fecha(y,.56,.04)
def k_ent(s): # entra na terra: cavada rápida que desce
    r=np.random.default_rng(s);D=.62;y=terra(r,D,.02,1.);a=T(.34);poe(y,glide(r.uniform(.95,1.05)*np.interp(a,[0,.34],[210,72]))*env(a,.01,.12),.02,.6);return fecha(y,.64,.08)
def k_sai(s): # sai da terra: a cavada ao contrário, com um "hã" seco
    r=np.random.default_rng(s);D=.66;y=terra(r,D,.04,.9);a=T(.26);poe(y,glide(r.uniform(.95,1.05)*np.interp(a,[0,.26],[80,240]))*env(a,.01,.09),.02,.6);poe(y,k_voz(r,150,.2),.26,.6);return fecha(y,.64,.08)
def k_agi(s): # os espinhos se agitam: três raspadas secas na terra
    r=np.random.default_rng(s);D=.42;y=np.zeros(int(D*SR))
    for i in range(3):poe(y,folha(r,.12,[0,.008,.04,.12],[0,1,.3,0],650,2300),.02+.085*i,.9-.18*i)
    a=T(.2);poe(y,glide(92+60*np.exp(-a/.02))*env(a,.003,.05),.0,.6);return fecha(y,.56,.05)
def k_fel(s): # feliz: "rê-rê" contrariado
    r=np.random.default_rng(s);D=1.1;y=np.zeros(int(D*SR));q=r.uniform(.97,1.04)
    for t0,f,d in((.10,158,.16),(.36,172,.16),(.66,190,.28)):poe(y,k_voz(r,q*f,d),t0,.8)
    return fecha(y,.64,.06)
def k_dan(s): # dano: toque e um "ugh" rouco
    r=np.random.default_rng(s);D=.54;t=T(D);y=.8*glide(80+100*np.exp(-t/.024))*env(t,.003,.05);d=.32;poe(y,ros(r,r.uniform(.96,1.04)*160*np.interp(T(d)/d,[0,.15,1],[1.,1.15,.66]),d,.8,.5),.05,.9);return fecha(y,.64,.05)
def k_nad(s): # recusa a água: "nã-ão" rouco
    r=np.random.default_rng(s);D=.62;y=np.zeros(int(D*SR));q=r.uniform(.97,1.04);poe(y,k_voz(r,q*165,.16),.02,.8);poe(y,k_voz(r,q*126,.30),.24,.9);return fecha(y,.64,.05)
def k_pla(s): # brota: terra e um resmungo
    r=np.random.default_rng(s);D=1.1;y=terra(r,D,.17,.9);poe(y,k_voz(r,140,.26,.6),.62,.6);return fecha(y,.68,.05)
def b_cor(s): # cortador de grama: puxa a corda, o motor pega, ronca atravessando o gramado e some longe
    r=np.random.default_rng(s);D=2.5;t=T(D);n=r.normal(size=len(t));f=np.interp(t,[0,.12,.3,.7,1.9,2.5],[34,48,92,112,118,96])*(1+.02*np.sin(TAU*7*t));ph=np.cumsum(f)/SR
    y=sum(np.sin(TAU*k*ph)/k**.8 for k in(1,2,3,4,5,6))*(.62+.38*np.sin(TAU*ph*.5))
    y=lp(y,900)+.5*bp(n,250,1300)*(.45+.55*np.maximum(0,np.sin(TAU*ph)))
    y*=np.interp(t,[0,.03,.1,.16,.3,1.7,2.5],[0,.55,.3,.45,1,.8,0]);return fecha(y,.6,.2,.01,2200)

# (pasta em public, nome do arquivo, função, versões, semente)
# ---------- girassol: voz de sininho de madeira, quente e risonha
def g_voz(f,d,sobe=1.): # "lá" redondo: assobio baixo com um sininho por dentro
    x=.6*tu(f,d,sobe,.016);m=.5*macio(f*2,.09);n=min(len(x),len(m));x[:n]+=.35*m[:n];return x/np.max(np.abs(x))
def g_sol(s): # solta um sol: luz subindo e um "plim" quente quando ele pula
    r=np.random.default_rng(s);D=1.5;y=np.zeros(int(D*SR));q=r.uniform(.98,1.02);t=T(.6);poe(y,glide(196*q*2**(t/.6*.9))*np.sin(np.pi*t/.6*.5)**2*np.exp(-np.maximum(0,t-.56)/.02),0,.42)
    a=T(.3);poe(y,glide(110+120*np.exp(-a/.03))*env(a,.004,.06),.58,.5)
    for i,m in enumerate((1.,1.26,1.5,2.)):poe(y,macio(392*q*m,.17),.60+.055*i,.5-.06*i)
    return fecha(y,.7,.1)
def g_fel(s): # feliz: "lá-lá-lá!" dançando com os pulinhos
    r=np.random.default_rng(s);D=1.4;y=np.zeros(int(D*SR));q=r.uniform(.98,1.03)
    for t0,m,d in((.14,1.,.20),(.42,1.26,.20),(.70,1.5,.20),(.95,1.26,.34)):poe(y,g_voz(330*q*m,d,1.04),t0,.7)
    return fecha(y,.7,.06)
def g_dan(s): # dano: "ôu" curto caindo, com as pétalas chacoalhando
    r=np.random.default_rng(s);D=.62;y=.45*folha(r,D,[0,.012,.1,.28,.62],[0,1,.45,.1,0],600,2600);a=T(.25);poe(y,glide(85+110*np.exp(-a/.026))*env(a,.003,.05),0,.8);poe(y,g_voz(349*r.uniform(.96,1.04),.34,.66),.05,.75);return fecha(y,.7,.05)
def g_nad(s): # recusa a água: "nã-não"
    r=np.random.default_rng(s);D=.7;y=np.zeros(int(D*SR));q=r.uniform(.98,1.03);poe(y,g_voz(330*q,.18,.95),.02,.75);poe(y,g_voz(262*q,.32,.88),.28,.8);return fecha(y,.7,.05)
def g_pla(s): # desabrocha: terra, folhas abrindo e "tchan!"
    r=np.random.default_rng(s);D=1.2;y=terra(r,D,.17,.85);y=y+.4*folha(r,D,[0,.3,.42,.6,.8,1.2],[0,.1,.9,.8,.2,0],700,2600)[:len(y)]
    for i,m in enumerate((1.,1.26,1.5)):poe(y,macio(330*m,.14),.50+.07*i,.32)
    poe(y,g_voz(494,.26,1.08),.78,.6);return fecha(y,.7,.05)
# ---------- noz: casca oca de madeira e voz grave, devagar e bonachona
def n_toc(f,d=.05): # nó dos dedos na casca
    a=T(.3);return (glide(f+90*np.exp(-a/.008))+.4*glide(2.4*f+70*np.exp(-a/.008))+.15*glide(4.1*f))*env(a,.0015,d)
def n_voz(f,d,sobe=1.): # "hum" de boca fechada
    x=lp(tu(f,d,sobe,.02),900);return x/np.max(np.abs(x))
def n_fir(s): # finca o pé: "hmp!" e um baque pesado
    r=np.random.default_rng(s);D=.8;y=np.zeros(int(D*SR));a=T(.4);poe(y,glide(48+80*np.exp(-a/.03))*env(a,.003,.09),.02,1.);poe(y,n_toc(r.uniform(150,165),.06),.02,.5);poe(y,n_voz(140*r.uniform(.97,1.03),.3,.8),.05,.55)
    y=y+.25*terra(r,D,.02,.6)[:len(y)];return fecha(y,.68,.08)
def n_rac(s): # a casca racha: três estalos secos, cada vez menores
    r=np.random.default_rng(s);D=.6;y=np.zeros(int(D*SR))
    for t0,g in((.0,1.),(.055,.6),(.10,.75),(.21,.35)):
        c=T(.05);poe(y,bp(r.normal(size=len(c)),500,2600)*env(c,.0008,.009),t0,1.1*g);poe(y,n_toc(r.uniform(210,330),.035),t0,.7*g)
    return fecha(y,.66,.06)
def n_fel(s): # feliz: "hu-hum!" com a casca batendo a cada pulo
    r=np.random.default_rng(s);D=1.4;y=np.zeros(int(D*SR));q=r.uniform(.98,1.03);poe(y,n_voz(165*q,.22,1.06),.14,.7);poe(y,n_voz(220*q,.36,1.1),.66,.75)
    for t0 in(.54,1.08):poe(y,n_toc(150*q,.07),t0,.65)
    return fecha(y,.68,.06)
def n_dan(s): # dano: toc oco e "uh"
    r=np.random.default_rng(s);D=.55;y=np.zeros(int(D*SR));poe(y,n_toc(r.uniform(170,190),.06),0,1.);poe(y,n_voz(175*r.uniform(.96,1.04),.28,.7),.05,.6);return fecha(y,.68,.05)
def n_nad(s): # recusa a água: "hum-hum", descendo
    r=np.random.default_rng(s);D=.75;y=np.zeros(int(D*SR));q=r.uniform(.98,1.03);poe(y,n_voz(175*q,.2,.95),.02,.75);poe(y,n_voz(139*q,.34,.86),.30,.8);return fecha(y,.68,.05)
def n_pla(s): # brota: terra e o peso assentando
    r=np.random.default_rng(s);D=1.15;y=terra(r,D,.17,.9);a=T(.4);poe(y,glide(46+75*np.exp(-a/.03))*env(a,.003,.09),.62,.9);poe(y,n_toc(155,.07),.62,.5);poe(y,n_voz(165,.24,1.08),.78,.5);return fecha(y,.7,.06)
# ---------- repolho-pulta: folha crocante, cabo de mola e voz de criança animada
def p_voz(r,f,d,sobe=1.,ab=1.): # "êi" redondo, com a boca abrindo no meio
    t=T(d);k=t/d;f0=f*r.uniform(.98,1.02)*np.interp(k,[0,.16,.6,1],[.88,1.,1+(sobe-1)*.7,sobe])*(1+.014*np.sin(TAU*6.5*t))
    v=voz(f0,[(interp(k,[0,.3,1],[380,640*ab,430],True),4.5,1.),(interp(k,[0,.3,1],[900,1500*ab,1050],True),6,.4)],1.35)*sil(t,.018,.07,d);return v/np.max(np.abs(v))
def p_croc(r,D,t0,n,g=1.): # folhas de repolho estalando
    y=np.zeros(int(D*SR))
    for _ in range(n):
        c=T(.03);poe(y,bp(r.normal(size=len(c)),700,3000)*env(c,.0008,r.uniform(.003,.007)),t0+.13*r.random()**1.4,r.uniform(.3,.9)*g)
    return y
def p_arm(s): # arma o cabo: a mola aperta, dente por dente
    r=np.random.default_rng(s);D=.6;y=np.zeros(int(D*SR));t0=.03
    for i in range(7):
        a=T(.07);poe(y,(glide((230+38*i)*np.ones(len(a)))+.4*glide((515+80*i)*np.ones(len(a))))*env(a,.002,.018),t0,.45+.07*i);t0+=.085-.006*i
    return fecha(y+.3*folha(r,D,[0,.1,.4,.6],[0,.3,1,0]),.6)
def p_lan(s): # solta: sopro e "bóim" curto da mola
    r=np.random.default_rng(s);D=.55;t=T(D);y=1.2*svf(r.normal(size=len(t)),interp(t,[0,.08,.3,.55],[600,2000,900,500],True),1.6)*np.interp(t,[0,.02,.08,.22,.55],[0,.6,1,.3,0])
    m=T(.45);f=r.uniform(205,225)+150*np.exp(-m/.05)+34*np.sin(TAU*17*m)*np.exp(-m/.13);poe(y,(glide(f)+.35*glide(2*f))*env(m,.004,.09),.02,.75);return fecha(y,.74)
def p_esp(s): # o repolho se abre no alvo: baque fofo e folhas crocantes
    r=np.random.default_rng(s);D=.55;t=T(D);y=.95*glide(78+130*np.exp(-t/.025))*env(t,.002,.075)+p_croc(r,D,.005,20,.9)+.5*folha(r,D,[0,.03,.15,.35,.55],[0,1,.45,.1,0]);return fecha(y,.74)
def p_fel(s): # feliz: "êi! êi-êê!"
    r=np.random.default_rng(s);D=1.45;y=.3*folha(r,D,[0,.14,.3,.5,.7,.86,1.1,1.45],[0,.3,1,.2,.3,1,.2,0]);poe(y,p_voz(r,262,.22,1.15),.16,.75);poe(y,p_voz(r,294,.18,1.1),.70,.7);poe(y,p_voz(r,349,.38,1.22),.90,.8);return fecha(y,.68,.05)
def p_dan(s): # dano: folha estalando e um "ôi" que cai
    r=np.random.default_rng(s);D=.55;y=p_croc(r,D,0,9,.8);a=T(.3);poe(y,glide(85+100*np.exp(-a/.025))*env(a,.003,.05),0,.8);poe(y,p_voz(r,300,.3,.62,.85),.05,.85);return fecha(y,.68,.05)
def p_nad(s): # recusa a água: "ã-ã", descendo
    r=np.random.default_rng(s);D=.7;y=np.zeros(int(D*SR));poe(y,p_voz(r,277,.18,.96,.8),.02,.75);poe(y,p_voz(r,220,.3,.85,.8),.28,.8);return fecha(y,.68,.05)
def p_pla(s): # brota: terra, folhas abrindo e um "êp!" com a concha chegando por último
    r=np.random.default_rng(s);D=1.15;y=terra(r,D,.17,.9);y=y+.5*folha(r,D,[0,.2,.45,.8,1.15],[0,.1,1,.25,0])[:len(y)];poe(y,p_voz(r,262,.22,1.3),.74,.7);return fecha(y,.7,.05)
def p_sus(s): # susto: "uôp!" fino, que salta para cima
    r=np.random.default_rng(s);D=.6;y=.6*folha(r,D,[0,.02,.12,.35,.6],[0,.8,1,.3,0]);poe(y,p_voz(r,240,.32,2.0),.02,1.);a=T(.2);poe(y,glide(76+85*np.exp(-a/.028))*env(a,.004,.05),.40,.65);return fecha(y,.7,.05)
def p_bra(s): # brava: "hmmm... hã! hã!"
    r=np.random.default_rng(s);D=1.3;y=np.zeros(int(D*SR));u=T(.5);poe(y,p_voz(r,175,.5,1.08,.62)*(.65+.35*np.sin(TAU*24*u)),0,.75)
    for t0 in(.58,.96):poe(y,p_voz(r,233,.2,.82,1.1),t0,.85);b=T(.2);poe(y,svf(r.normal(size=len(b)),interp(b,[0,.2],[1700,700],True),1.2)*env(b,.012,.045),t0+.1,.35)
    return fecha(y,.7,.06)
# ---------- batata-mina: mola do botão, estouro fofo de desenho e voz fininha de batata pequena
def m_ape(s): # o botão afunda: "tchic" de mola e um "ih!" subindo
    r=np.random.default_rng(s);D=.42;y=np.zeros(int(D*SR));a=T(.08);poe(y,(glide(320+260*np.exp(-a/.01))+.4*glide(830*np.ones(len(a))))*env(a,.001,.02),0,.8)
    poe(y,p_voz(r,470,.24,1.7,1.2),.05,.8);return fecha(y,.66,.05)
def m_bum(s): # explosão: baque grave que desce, sopro de ar e torrões caindo
    r=np.random.default_rng(s);D=1.35;t=T(D);f=r.uniform(40,46);y=1.5*glide(f+150*np.exp(-t/.045))*env(t,.002,.17)
    y=y+1.5*svf(r.normal(size=len(t)),interp(t,[0,.05,.3,D],[2600,1500,520,240],True),1.)*env(t,.003,.16)+.5*lp(r.normal(size=len(t)),260)*env(t,.02,.3)
    for _ in range(26):
        c=T(.03);poe(y,bp(r.normal(size=len(c)),450,2200)*env(c,.001,.007),.25+.8*r.random()**1.3,r.uniform(.08,.3))
    return fecha(y,.82,.2)
def m_arm(s): # armou: salta da terra, a mola vibra e ela diz "op!"
    r=np.random.default_rng(s);D=.75;y=.7*terra(r,D,.0,.8)[:int(D*SR)];m=T(.35);f=430+130*np.exp(-m/.04)+46*np.sin(TAU*19*m)*np.exp(-m/.12);poe(y,(glide(f)+.3*glide(2*f))*env(m,.004,.09),.08,.5);poe(y,p_voz(r,440,.2,1.35,1.1),.16,.75);return fecha(y,.68,.05)
def m_fel(s): # feliz: "hi-hi-hii!"
    r=np.random.default_rng(s);D=1.25;y=np.zeros(int(D*SR))
    for t0,g,d,so in((.10,440,.15,1.1),(.38,494,.15,1.1),(.66,587,.36,1.18)):poe(y,p_voz(r,g,d,so,1.15),t0,.8)
    return fecha(y,.66,.05)
def m_dan(s): # dano: toque oco e um "ui" fino
    r=np.random.default_rng(s);D=.5;y=np.zeros(int(D*SR));poe(y,n_toc(r.uniform(230,260),.05),0,.8);poe(y,p_voz(r,500,.26,.6),.05,.8);return fecha(y,.66,.05)
def m_nad(s): # recusa a água: "nã-nã"
    r=np.random.default_rng(s);D=.62;y=np.zeros(int(D*SR));poe(y,p_voz(r,440,.16,.95,.85),.02,.75);poe(y,p_voz(r,349,.26,.85,.85),.25,.8);return fecha(y,.66,.05)
def m_pla(s): # brota: terra, pedras se ajeitando e um "ip!"
    r=np.random.default_rng(s);D=1.1;y=terra(r,D,.17,1.)
    for t0 in(.36,.45,.57):poe(y,n_toc(r.uniform(260,360),.03),t0,.3)
    poe(y,p_voz(r,440,.2,1.4,1.1),.62,.65);return fecha(y,.7,.05)
# ---------- alfaceberg: gelo que tilinta baixinho e voz miúda de quem está com frio
def al_cris(r,y,t0,f,d,g): # uma pedrinha de gelo: sino curto e abafado
    poe(y,lp(sino(f*r.uniform(.985,1.015),d,.22),3000),t0,g)
def al_lasc(r,y,t0,n,d,g): # lascas: estalinhos secos espalhados
    for _ in range(n):
        c=T(.03);poe(y,bp(r.normal(size=len(c)),900,3200)*env(c,.0008,r.uniform(.003,.008)),t0+d*r.random()**1.5,r.uniform(.3,1)*g)
def al_tre(s): # antes de estourar: "brrr" com o queixo batendo
    r=np.random.default_rng(s);D=.42;y=np.zeros(int(D*SR));v=p_voz(r,330,.32,1.5,.8);t=T(D)[:len(v)];poe(y,v*(.55+.45*np.sin(TAU*24*t)),.0,.8)
    for i in range(7):al_cris(r,y,.02+i*.042,1150+70*i,.014,.22)
    return fecha(y,.62,.05)
def al_con(s): # congela: sopro frio que se espalha, estalo fofo e cristais se formando
    r=np.random.default_rng(s);D=1.25;t=T(D);y=np.zeros(len(t));n=r.normal(size=len(t));y+=.9*glide(70+150*np.exp(-t/.035))*env(t,.002,.10)
    y+=1.1*svf(n,interp(t,[0,.06,.35,1.25],[900,2300,1100,500],True),1.3)*np.interp(t,[0,.015,.08,.35,.8,1.25],[0,.9,.6,.28,.06,0]);al_lasc(r,y,.03,18,.45,.5)
    for i,f in enumerate((784,988,1175,1568,1319,1760)):al_cris(r,y,.07+.065*i,f,.085,.30-.02*i)
    return fecha(y,.72,.12)
def al_fel(s): # feliz: "hi-hi-hi!" com três pedrinhas tilintando
    r=np.random.default_rng(s);D=1.35;y=np.zeros(int(D*SR))
    for t0,f,d,so,c in((.12,392,.15,1.12,784),(.48,440,.15,1.12,988),(.82,523,.32,1.2,1175)):poe(y,p_voz(r,f,d,so,1.05),t0,.75);al_cris(r,y,t0+.02,c,.07,.3)
    return fecha(y,.66,.06)
def al_dan(s): # dano: gelo lascando e "ui"
    r=np.random.default_rng(s);D=.52;y=np.zeros(int(D*SR));poe(y,n_toc(r.uniform(300,340),.03),0,.7);al_lasc(r,y,0,9,.12,.6);al_cris(r,y,.01,1047,.04,.3);poe(y,p_voz(r,430,.24,.62),.05,.75);return fecha(y,.66,.05)
def al_rec(s): # recusa a água: "brr-hum"
    r=np.random.default_rng(s);D=.66;y=np.zeros(int(D*SR));v=p_voz(r,392,.2,.95,.8);poe(y,v*(.6+.4*np.sin(TAU*25*T(.2)[:len(v)])),.02,.75);poe(y,p_voz(r,311,.27,.84,.8),.27,.8);return fecha(y,.66,.05)
def al_pla(s): # brota: neve amassada, terra e um cristal
    r=np.random.default_rng(s);D=1.15;y=terra(r,D,.17,.9);al_lasc(r,y,.18,16,.3,.4)
    for t0,f in((.60,784),(.70,1175)):al_cris(r,y,t0,f,.09,.28)
    poe(y,p_voz(r,392,.2,1.3,1.),.74,.6);return fecha(y,.7,.06)
def pf_uu(f0,d,ab=.75): # voz de fantasma: "uuu" redondo e soprado, com vibrato que cresce
    t=T(d)[:len(f0)];k=t/d;v=voz(f0*(1+.022*k*np.sin(TAU*5.2*t)),[(np.full(len(t),330*ab+60),4.5,1.),(np.full(len(t),760*ab),6,.3)],1.1)*sil(t,.05,.12,d);return v/np.max(np.abs(v))
def pf_sop(r,d,f,q,g): # sopro que passa: o tom segue os pontos de f e a força, os de g
    t=T(d);p=np.linspace(0,d,len(f));return svf(r.normal(size=len(t)),interp(t,p,f,True),q)*np.interp(t,np.linspace(0,d,len(g)),g)
def pf_abs(s): # um gole de vida: sopro puxado para dentro e um "uup" curto que sobe
    r=np.random.default_rng(s);D=.46;t=T(D);y=1.5*pf_sop(r,D,[500,800,1500,2100,1300],2.2,[0,.25,.7,1,0]);b=r.uniform(.94,1.06);y+=.42*glide(interp(t,[0,.3,.46],[190*b,430*b,520*b],True))*np.interp(t,[0,.12,.32,.40,.46],[0,.5,1,.3,0]);poe(y,gota(r,330*b,690*b,.03),.35,.5);return fecha(y,.62,.05)
def pf_sum(s): # começa a sumir: "uuuh" que desce e vira ar
    r=np.random.default_rng(s);D=1.15;t=T(D);f=interp(t,[0,.18,1.15],[392,440,247],True)*r.uniform(.98,1.02);y=.9*pf_uu(f,D)*np.interp(t,[0,.1,.5,1.15],[0,1,.7,0]);y+=.7*pf_sop(r,D,[700,1400,900,600],1.6,[0,.5,.8,0]);return fecha(y,.62,.12)
def pf_bat(s): # cada piscada da contagem: batida fofa com um fiapo de ar
    r=np.random.default_rng(s);D=.34;y=.5*pf_sop(r,D,[500,1100,700],2,[0,1,0]);a=T(.25);poe(y,glide(96+70*np.exp(-a/.028))*env(a,.006,.06),0,1.);poe(y,sino(587*r.uniform(.98,1.02),.05,.15),.02,.16);return fecha(y,.62,.06)
def pf_jun(s): # antes de explodir: o ar todo corre para dentro dela
    r=np.random.default_rng(s);D=.36;t=T(D);y=1.5*pf_sop(r,D,[400,900,1900,2400],1.8,[0,.35,1,.1]);y+=.5*glide(interp(t,[0,.36],[150,620],True))*np.interp(t,[0,.1,.31,.36],[0,.4,1,0]);return fecha(y,.6,.03)
def pf_bum(s): # explosão de fantasma: pancada grave e fofa, um uivo que se abre e o ar se espalhando
    r=np.random.default_rng(s);D=1.55;t=T(D);y=1.5*glide(58+190*np.exp(-t/.045))*env(t,.002,.17);y+=1.7*pf_sop(r,D,[900,1900,1000,620,420],1.1,[0,1,.35,.14,0])*np.interp(t,[0,.02,1.55],[.2,1,1])
    for m,g in((1,.55),(1.5,.3)):
        f=interp(t[:int(1.2*SR)],[0,.16,1.2],[262*m,523*m,233*m],True)*r.uniform(.99,1.01);poe(y,pf_uu(f,1.2)*np.exp(-np.arange(len(f))/SR/.5),.03,g)
    return fecha(y,.78,.2)
def pf_fel(s): # feliz: "u-hu-huuu!" assombrando de brincadeira
    r=np.random.default_rng(s);D=1.4;y=np.zeros(int(D*SR))
    for t0,d,a,b in((.10,.17,392,466),(.40,.17,440,523),(.70,.58,494,659)):n=len(T(d));poe(y,pf_uu(np.geomspace(a,b,n)*r.uniform(.985,1.015),d),t0,.8)
    poe(y,pf_sop(r,.7,[600,1500,800],1.8,[0,1,0]),.62,.35);return fecha(y,.66,.08)
def pf_dan(s): # dano: um tapa no lençol e "uh!"
    r=np.random.default_rng(s);D=.52;y=np.zeros(int(D*SR));poe(y,n_toc(r.uniform(210,250),.04),0,.7);poe(y,pf_sop(r,.2,[1500,900,500],1.3,[1,.4,0]),0,.9);n=len(T(.32));poe(y,pf_uu(np.geomspace(466,277,n),.32,1.),.05,.8);return fecha(y,.66,.05)
def pf_rec(s): # recusa a água: "uh-uuh", de cima para baixo
    r=np.random.default_rng(s);D=.72;y=np.zeros(int(D*SR))
    for t0,d,a,b in((.02,.2,370,392),(.28,.38,330,262)):poe(y,pf_uu(np.geomspace(a,b,len(T(d)))*r.uniform(.985,1.015),d),t0,.8)
    return fecha(y,.66,.06)
def pf_pla(s): # brota: a terra se abre e ela sai com um "uuu?" curioso
    r=np.random.default_rng(s);D=1.25;y=terra(r,D,.17,.9);poe(y,pf_sop(r,.6,[400,1300,800],1.8,[0,1,0]),.32,.55);poe(y,pf_uu(np.geomspace(294,466,len(T(.36))),.36),.78,.6);return fecha(y,.7,.06)
def fo_cre(r,y,t0,d,n,g): # estalinhos de brasa espalhados
    for _ in range(n): a=T(.02);poe(y,bp(r.normal(size=len(a)),700,r.uniform(1500,2600))*env(a,.0008,r.uniform(.002,.006)),t0+d*r.random(),g*r.uniform(.3,1)**2)
def fo_son(r,d,f,g): # ronco de fogo: ar grave que treme
    t=T(d);p=np.linspace(0,d,len(f));return svf(r.normal(size=len(t)),interp(t,p,f,True),.9)*np.interp(t,np.linspace(0,d,len(g)),g)*(1+.28*lp(r.normal(size=len(t)),14)*18)
def fo_voz(r,f0,f1,d): # voz dela: rouca, grave e soprada, como lenha
    n=len(T(d));f=np.geomspace(f0,f1,n)*r.uniform(.985,1.015);t=T(d)[:n];v=voz(f*(1+.03*np.sin(TAU*23*t)),[(np.full(n,520.),4,1.),(np.full(n,1050.),6,.4)],1.)*sil(t,.03,.08,d);return v/np.max(np.abs(v))
def fo_abr(s): # abre as folhas: estica, farfalha de uma vez e o fogo sobe rodando até soltar
    r=np.random.default_rng(s);D=1.1;t=T(D);y=np.zeros(len(t))
    for i in range(16): a=T(.05);poe(y,bp(r.normal(size=len(a)),500,2200)*env(a,.004,.014),.34+.16*r.random(),r.uniform(.2,.5))
    poe(y,glide(120+90*np.exp(-T(.3)/.05))*env(T(.3),.004,.07),.44,.8);y+=1.5*fo_son(r,D,[220,260,420,700,1150],[0,.10,.45,.75,1.]);y+=.25*glide(interp(t,[0,.45,1.1],[90,110,260],True))*np.interp(t,[0,.45,1.,1.1],[0,.1,1,0]);fo_cre(r,y,.5,.5,12,.5);return fecha(y,.6,.05)
def fo_tor(s): # o tornado sai e se afasta rodando
    r=np.random.default_rng(s);D=2.5;t=T(D);y=1.3*glide(60+150*np.exp(-t/.05))*env(t,.003,.15);gira=.72+.28*np.sin(TAU*np.cumsum(interp(t,[0,2.5],[6.5,4.2]))/SR);y+=2.*fo_son(r,D,[420,1000,760,560,380],[.5,1,.62,.34,0])*gira;y+=.16*glide(interp(t,[0,.25,2.5],[170,230,120],True)*(1+.05*np.sin(TAU*5.5*t)))*np.interp(t,[0,.2,1.4,2.5],[0,1,.45,0]);fo_cre(r,y,.1,1.6,20,.35);return fecha(y,.72,.35)
def fo_que(s): # o caminho queimando: estalos soltos sobre um ronco baixinho
    r=np.random.default_rng(s);D=3.6;y=fo_son(r,D,[300,380,340,300,240],[0,.55,.5,.4,0]);fo_cre(r,y,.15,3.,75,.95)
    for _ in range(7): a=T(.06);poe(y,glide(r.uniform(150,240)*np.exp(-a/.05))*env(a,.001,.016),.3+2.6*r.random(),.45)
    return fecha(y,.6,.5,.2)
def fo_hit(s): # passa por um zumbi: uma lufada curta
    r=np.random.default_rng(s);D=.42;t=T(D);y=1.5*fo_son(r,D,[500,1100,600,350],[0,1,.35,0]);poe(y,glide(r.uniform(95,120)+80*np.exp(-T(.2)/.03))*env(T(.2),.002,.05),0,.7);return fecha(y,.62,.08)
def fo_fel(s): # feliz: "rá-rá-ráá!" rouco, com estalinhos
    r=np.random.default_rng(s);D=1.25;y=np.zeros(int(D*SR))
    for t0,d,a,b in((.08,.15,165,196),(.34,.15,185,220),(.62,.42,208,262)):poe(y,fo_voz(r,a,b,d),t0,.8)
    fo_cre(r,y,.1,.9,14,.3);return fecha(y,.66,.08)
def fo_dan(s): # dano: folha seca amassada e um "uh!" grave
    r=np.random.default_rng(s);D=.5;y=np.zeros(int(D*SR));a=T(.14);poe(y,bp(r.normal(size=len(a)),350,1700)*env(a,.002,.035),0,.9);poe(y,fo_voz(r,220,150,.26),.04,.85);fo_cre(r,y,0,.25,9,.5);return fecha(y,.66,.05)
def fo_rec(s): # recusa a água: "tsss" de brasa molhada e um resmungo
    r=np.random.default_rng(s);D=.8;t=T(D);y=.8*svf(r.normal(size=len(t)),interp(t,[0,.1,.8],[1500,2600,1300],True),1.2)*np.interp(t,[0,.04,.25,.6],[0,.8,.3,0]);poe(y,fo_voz(r,175,185,.14),.22,.8);poe(y,fo_voz(r,165,130,.26),.44,.85);return fecha(y,.66,.08)
def fo_pla(s): # brota: terra, e a chama pega com um sopro
    r=np.random.default_rng(s);D=1.25;y=terra(r,D,.17,.9);poe(y,fo_son(r,.75,[260,620,420,280],[0,1,.4,0]),.28,1.1);poe(y,glide(85+120*np.exp(-T(.3)/.04))*env(T(.3),.004,.07),.30,.6);fo_cre(r,y,.35,.7,14,.35);return fecha(y,.7,.1)
def b_gel(s): # o gelo que prendia um zumbi se quebra
    r=np.random.default_rng(s);D=.6;y=np.zeros(int(D*SR))
    for t0,g in((.0,1.),(.05,.6),(.11,.45)):poe(y,n_toc(r.uniform(330,430),.022),t0,.7*g)
    al_lasc(r,y,.0,26,.3,.8)
    for i in range(5):al_cris(r,y,.02+.3*r.random(),r.uniform(900,1700),.035,.22)
    return fecha(y,.64,.08)
# ---------- gelevilha: a voz de quem tem o nariz gelado e gelo que estala
def gv_tir(s): # atira: "pú" de zarabatana com um fiapo de ar frio e um tilintar
    r=np.random.default_rng(s);D=.42;t=T(D);f=r.uniform(.96,1.04);y=.95*glide(f*(170+330*np.exp(-t/.030)))*env(t,.002,.055);y+=.8*svf(r.normal(size=len(t)),interp(t,[0,.05,D],[1100,2400,900],True),1.5)*env(t,.003,.05);al_cris(r,y,.03,1319,.05,.22);return fecha(y,.68,.05)
def gv_car(s): # junta frio na boca: sopro puxado e cristais que sobem
    r=np.random.default_rng(s);D=.62;t=T(D);y=1.2*svf(r.normal(size=len(t)),interp(t,[0,.4,D],[500,2200,1300],True),2.)*np.interp(t,[0,.1,.38,.45,D],[0,.3,1,.4,0]);y+=.3*glide(interp(t,[0,.42,D],[196,523,523],True))*np.interp(t,[0,.1,.4,.46,D],[0,.4,.9,.2,0])
    for i,f in enumerate((784,988,1175,1568)):al_cris(r,y,.06+.085*i,f,.07,.3)
    return fecha(y,.62,.06)
def gv_acr(s): # acerta: bolinha de gelo que se desfaz em neve
    r=np.random.default_rng(s);D=.4;y=np.zeros(int(D*SR));poe(y,n_toc(r.uniform(300,350),.028),0,.8);a=T(.2);poe(y,lp(svf(r.normal(size=len(a)),interp(a,[0,.05,.2],[2200,1200,600],True),1.),2800)*env(a,.002,.035),0,1.);al_lasc(r,y,.0,10,.15,.55);al_cris(r,y,.02,r.uniform(1100,1400),.035,.2);return fecha(y,.66,.05)
def gv_fel(s): # feliz: "u-hu-huu!" saindo do tubo, com tremidinha de frio
    r=np.random.default_rng(s);D=1.35;y=np.zeros(int(D*SR))
    for t0,f,d,q,c in((.10,330,.16,1.1,784),(.42,370,.16,1.1,988),(.76,440,.38,1.3,1175)):poe(y,tu(f*r.uniform(.98,1.02),d,q,.025),t0,.75);al_cris(r,y,t0+.03,c,.07,.25)
    return fecha(y,.66,.06)
def gv_dan(s): # dano: toque, gelo que lasca e "uôn"
    r=np.random.default_rng(s);D=.56;y=np.zeros(int(D*SR));poe(y,n_toc(r.uniform(260,300),.035),0,.7);al_lasc(r,y,0,8,.12,.5);poe(y,tu(370*r.uniform(.97,1.03),.34,.6,.03),.05,.8);return fecha(y,.66,.05)
def gv_rec(s): # recusa a água: "nã-ãn" com o queixo batendo
    r=np.random.default_rng(s);D=.68;y=np.zeros(int(D*SR))
    for t0,f,d,q in((.02,370,.2,.95),(.29,311,.28,.82)):v=tu(f,d,q);poe(y,v*(.7+.3*np.sin(TAU*24*T(d)[:len(v)])),t0,.78)
    return fecha(y,.66,.05)
def gv_pla(s): # brota: terra, neve e um assobio que sobe
    r=np.random.default_rng(s);D=1.15;y=terra(r,D,.17,.95);al_lasc(r,y,.2,12,.3,.35);poe(y,tu(294,.26,1.4,.02),.66,.65);al_cris(r,y,.80,1175,.08,.25);return fecha(y,.7,.06)
def gv_cur(s): # curiosa: "uhm?"
    r=np.random.default_rng(s);D=.5;y=np.zeros(int(D*SR));poe(y,tu(330*r.uniform(.97,1.03),.34,1.35,.015),.03,.8);return fecha(y,.62,.05)
# ---------- es-garg-ot: bicho enorme, molhado e de casca dura. Tudo grave e macio
def eg_voz(r,f0,f1,d,ab=.9): # rugido borbulhante
    t=T(d);f=np.geomspace(f0,f1,len(t))*r.uniform(.98,1.02)*(1+.04*np.sin(TAU*17*t));v=voz(f,[(np.full(len(t),300.*ab),4,1.),(np.full(len(t),720.*ab),5,.45)],1.,.10,r)*sil(t,.05,.16,d)*(1+.3*np.sin(TAU*np.cumsum(19+5*np.sin(TAU*1.7*t))/SR));return v/np.max(np.abs(v))
def eg_mel(r,d,f,g,q=2.2): # gosma: ruído grosso que escorrega
    t=T(d);p=np.linspace(0,d,len(f));return svf(r.normal(size=len(t)),interp(t,p,f,True),q)*np.interp(t,np.linspace(0,d,len(g)),g)*(.7+.3*np.sin(TAU*13*t+r.uniform(0,6)))
def eg_che(s): # entra em cena: passos de gosma e um ronco comprido
    r=np.random.default_rng(s);D=2.1;y=np.zeros(int(D*SR));a=T(.5);poe(y,glide(44+70*np.exp(-a/.05))*env(a,.004,.16),.02,1.1);poe(y,eg_voz(r,92,62,1.5),.25,.95);poe(y,eg_mel(r,1.6,[260,700,420,300],[0,.8,.5,0]),.3,.7);return fecha(y,.74,.2,.01,2600)
def eg_cus(s): # cospe: puxa o ar, "blôrf" e a onda de gosma que corre
    r=np.random.default_rng(s);D=1.3;y=np.zeros(int(D*SR));a=T(.4);poe(y,glide(60+190*np.exp(-a/.05))*env(a,.004,.10),.02,1.1);poe(y,eg_voz(r,150,78,.5,1.1),.0,.8);poe(y,eg_mel(r,1.1,[500,1500,900,500,320],[.2,1,.7,.35,0],1.4),.06,1.3)
    for _ in range(16):poe(y,gota(r,r.uniform(170,380),r.uniform(420,900),r.uniform(.014,.03)),.15+.9*r.random(),r.uniform(.08,.22))
    return fecha(y,.72,.15)
def eg_enc(s): # encolhe para dentro da concha: gosma sugada e "toc" oco
    r=np.random.default_rng(s);D=.8;y=np.zeros(int(D*SR));poe(y,eg_mel(r,.55,[300,800,1300],[0,1,.2],2.5),.0,1.1);poe(y,glide(interp(T(.5),[0,.5],[90,230],True))*np.sin(np.pi*T(.5)/.5),.02,.5);poe(y,n_toc(r.uniform(130,150),.09),.55,1.);return fecha(y,.68,.08)
def eg_gir(s): # gira parado: zunido grave que acelera
    r=np.random.default_rng(s);D=1.15;t=T(D);g=np.cumsum(interp(t,[0,D],[6,19],True))/SR;y=eg_mel(r,D,[300,520,900],[.1,.7,1,.0],1.5)*(.45+.55*np.maximum(0,np.sin(TAU*g)));y+=.55*glide(interp(t,[0,D],[70,150],True))*np.interp(t,[0,.3,1.05,D],[0,.5,1,0])*(.7+.3*np.sin(TAU*g));return fecha(y,.66,.08)
def eg_bat(s): # o giro acerta: pancada funda e gosma para todo lado
    r=np.random.default_rng(s);D=1.15;t=T(D);y=1.5*glide(46+150*np.exp(-t/.045))*env(t,.002,.16);y+=1.4*svf(r.normal(size=len(t)),interp(t,[0,.05,.3,D],[2100,1100,520,300],True),1.)*env(t,.003,.12)
    for _ in range(22):poe(y,gota(r,r.uniform(180,420),r.uniform(450,1000),r.uniform(.012,.028)),.05+.8*r.random()**1.3,r.uniform(.1,.28))
    return fecha(y,.8,.15)
def eg_cai(s): # pousa do salto: o chão treme e o corpo balança
    r=np.random.default_rng(s);D=.9;y=np.zeros(int(D*SR));a=T(.6);poe(y,glide(42+95*np.exp(-a/.05))*env(a,.003,.15),0,1.3);poe(y,eg_mel(r,.7,[900,500,350],[1,.5,0],1.3),0,.9);b=T(.4);poe(y,glide(95+28*np.sin(TAU*8*b))*env(b,.02,.11),.08,.35);return fecha(y,.76,.12)
def eg_rac(s): # a concha racha: estalo de pedra e cacos
    r=np.random.default_rng(s);D=.95;y=np.zeros(int(D*SR))
    for t0,f,g in((0,150,1.),(.045,210,.7),(.10,180,.6),(.30,260,.3),(.43,300,.25)):poe(y,n_toc(f*r.uniform(.95,1.05),.05),t0,g)
    al_lasc(r,y,.0,34,.45,.8)
    for _ in range(4):al_cris(r,y,.08+.45*r.random(),r.uniform(700,1300),.05,.18)
    return fecha(y,.72,.1)
def eg_esm(s): # passa por cima de uma planta: folha espremida embaixo de muito peso
    r=np.random.default_rng(s);D=.6;y=np.zeros(int(D*SR));a=T(.4);poe(y,glide(54+70*np.exp(-a/.04))*env(a,.006,.09),.02,1.);poe(y,folha(r,.5,[0,.03,.15,.3,.5],[0,1,.6,.15,0],350,1700),0,1.);poe(y,eg_mel(r,.5,[700,400,260],[.6,.7,0]),.04,.7);return fecha(y,.72,.08)
def eg_que(s): # a gosma do chão queima uma planta: chiado baixinho de bolhas
    r=np.random.default_rng(s);D=.5;y=eg_mel(r,D,[900,1500,1000],[0,.8,.3,0],1.8)
    for _ in range(7):poe(y,gota(r,r.uniform(260,520),r.uniform(620,1200),r.uniform(.008,.016)),.35*r.random(),r.uniform(.1,.25))
    return fecha(y,.6,.08)
def eg_bra(s): # com pouca vida: ruge e bate a placa
    r=np.random.default_rng(s);D=1.5;y=np.zeros(int(D*SR));poe(y,eg_voz(r,118,88,1.1,1.2),.02,1.);poe(y,n_toc(190,.05),.25,.5);poe(y,n_toc(175,.05),.52,.5);a=T(.5);poe(y,glide(50+60*np.exp(-a/.06))*env(a,.005,.14),0,.8);return fecha(y,.76,.15,.01,2800)
def eg_fim(s): # a concha estoura: pancada, chuva de cacos e cristais
    r=np.random.default_rng(s);D=2.;t=T(D);y=1.5*glide(44+150*np.exp(-t/.05))*env(t,.002,.2);y+=1.3*svf(r.normal(size=len(t)),interp(t,[0,.05,.4,D],[2200,1200,500,260],True),1.)*env(t,.003,.2);al_lasc(r,y,.05,60,1.2,.7)
    for i in range(9):al_cris(r,y,.12+1.1*r.random(),r.uniform(620,1400),.09,.2);poe(y,n_toc(r.uniform(150,320),.04),.1+1.1*r.random(),.3)
    return fecha(y,.8,.3)
def eg_fug(s): # foge de ré: "ai-ai-ai" murcho e gosma correndo
    r=np.random.default_rng(s);D=2.2;y=np.zeros(int(D*SR))
    for i,(f,d) in enumerate(((190,.22),(175,.22),(160,.24),(140,.5))):poe(y,eg_voz(r,f*1.15,f*.8,d,1.3),.05+.34*i,.8)
    poe(y,eg_mel(r,1.9,[420,700,500,300],[0,.7,.5,0]),.2,.7);return fecha(y,.68,.3)
SOUNDS = [
    ('plants/emaranhalga-lancadora/sounds', 'windup', pux, 2, 20),
    ('plants/emaranhalga-lancadora/sounds', 'throw', lan, 3, 21),
    ('plants/emaranhalga-lancadora/sounds', 'splat', spl, 3, 21),
    ('plants/emaranhalga-lancadora/sounds', 'plunk', agu, 2, 21),
    ('plants/emaranhalga-lancadora/sounds', 'happy', a_fel, 2, 21),
    ('plants/emaranhalga-lancadora/sounds', 'hurt', a_dan, 2, 20),
    ('plants/emaranhalga-lancadora/sounds', 'planted', a_pla, 2, 22),
    ('plants/emaranhalga-lancadora/sounds', 'splash', a_mer, 2, 20),
    ('plants/emaranhalga-lancadora/sounds', 'startled', e_sus, 2, 21),
    ('plants/emaranhalga-lancadora/sounds', 'angry', e_bra, 2, 21),
    ('plants/dispara-ervilha-solar/sounds', 'charge', car, 2, 20),
    ('plants/dispara-ervilha-solar/sounds', 'shoot', tir, 3, 19),
    ('plants/dispara-ervilha-solar/sounds', 'burst', est, 3, 22),
    ('plants/dispara-ervilha-solar/sounds', 'happy', s_fel, 2, 22),
    ('plants/dispara-ervilha-solar/sounds', 'hurt', s_dan, 2, 21),
    ('plants/dispara-ervilha-solar/sounds', 'refuse', s_nad, 2, 21),
    ('plants/dispara-ervilha-solar/sounds', 'planted', s_pla, 2, 23),
    ('plants/dispara-ervilha-solar/sounds', 'curious', e_cur, 2, 24),
    ('plants/carnivora/sounds', 'windup', c_arm, 2, 30),
    ('plants/carnivora/sounds', 'bite', c_boc, 3, 31),
    ('plants/carnivora/sounds', 'chew', c_mas, 4, 32),
    ('plants/carnivora/sounds', 'swallow', c_eng, 2, 33),
    ('plants/carnivora/sounds', 'happy', c_fel, 2, 34),
    ('plants/carnivora/sounds', 'hurt', c_dan, 2, 35),
    ('plants/carnivora/sounds', 'refuse', c_nad, 2, 36),
    ('plants/carnivora/sounds', 'planted', c_pla, 2, 37),
    ('plants/dispara-ervilha/sounds', 'shoot', v_tir, 3, 60),
    ('plants/dispara-ervilha/sounds', 'hit', v_acr, 3, 61),
    ('plants/dispara-ervilha/sounds', 'happy', s_fel, 2, 62),
    ('plants/dispara-ervilha/sounds', 'hurt', s_dan, 2, 63),
    ('plants/dispara-ervilha/sounds', 'refuse', s_nad, 2, 64),
    ('plants/dispara-ervilha/sounds', 'planted', s_pla, 2, 65),
    ('plants/dispara-ervilha/sounds', 'curious', e_cur, 2, 66),
    ('plants/girassol/sounds', 'shine', g_sol, 3, 70),
    ('plants/girassol/sounds', 'happy', g_fel, 2, 71),
    ('plants/girassol/sounds', 'hurt', g_dan, 2, 72),
    ('plants/girassol/sounds', 'refuse', g_nad, 2, 73),
    ('plants/girassol/sounds', 'planted', g_pla, 2, 74),
    ('plants/noz/sounds', 'stomp', n_fir, 2, 80),
    ('plants/noz/sounds', 'crack', n_rac, 2, 81),
    ('plants/noz/sounds', 'happy', n_fel, 2, 82),
    ('plants/noz/sounds', 'hurt', n_dan, 2, 83),
    ('plants/noz/sounds', 'refuse', n_nad, 2, 84),
    ('plants/noz/sounds', 'planted', n_pla, 2, 85),
    ('plants/repolho-pulta/sounds', 'windup', p_arm, 2, 90),
    ('plants/repolho-pulta/sounds', 'throw', p_lan, 3, 91),
    ('plants/repolho-pulta/sounds', 'splat', p_esp, 3, 92),
    ('plants/repolho-pulta/sounds', 'plunk', agu, 2, 93),
    ('plants/repolho-pulta/sounds', 'happy', p_fel, 2, 94),
    ('plants/repolho-pulta/sounds', 'hurt', p_dan, 2, 95),
    ('plants/repolho-pulta/sounds', 'refuse', p_nad, 2, 96),
    ('plants/repolho-pulta/sounds', 'planted', p_pla, 2, 97),
    ('plants/repolho-pulta/sounds', 'startled', p_sus, 2, 98),
    ('plants/repolho-pulta/sounds', 'angry', p_bra, 2, 99),
    ('plants/batata-mina/sounds', 'press', m_ape, 2, 110),
    ('plants/batata-mina/sounds', 'boom', m_bum, 3, 111),
    ('plants/batata-mina/sounds', 'armed', m_arm, 2, 112),
    ('plants/batata-mina/sounds', 'happy', m_fel, 2, 113),
    ('plants/batata-mina/sounds', 'hurt', m_dan, 2, 114),
    ('plants/batata-mina/sounds', 'refuse', m_nad, 2, 115),
    ('plants/batata-mina/sounds', 'planted', m_pla, 2, 116),
    ('plants/duplaervilha/sounds', 'shoot', d_tir, 4, 120),
    ('plants/duplaervilha/sounds', 'hit', v_acr, 3, 121),
    ('plants/duplaervilha/sounds', 'happy', d_fel, 2, 122),
    ('plants/duplaervilha/sounds', 'hurt', d_dan, 2, 123),
    ('plants/duplaervilha/sounds', 'refuse', d_nad, 2, 124),
    ('plants/duplaervilha/sounds', 'planted', d_pla, 2, 125),
    ('plants/duplaervilha/sounds', 'curious', d_cur, 2, 126),
    ('plants/cacto/sounds', 'shoot', k_esp, 4, 130),
    ('plants/cacto/sounds', 'hit', k_fur, 3, 131),
    ('plants/cacto/sounds', 'dig', k_ent, 2, 132),
    ('plants/cacto/sounds', 'rise', k_sai, 2, 133),
    ('plants/cacto/sounds', 'stab', k_agi, 3, 134),
    ('plants/cacto/sounds', 'happy', k_fel, 2, 135),
    ('plants/cacto/sounds', 'hurt', k_dan, 2, 136),
    ('plants/cacto/sounds', 'refuse', k_nad, 2, 137),
    ('plants/cacto/sounds', 'planted', k_pla, 2, 138),
    ('battle/sounds', 'groan', b_gem, 3, 41),
    ('battle/sounds', 'dig', b_pa, 2, 58),
    ('battle/sounds', 'owl', b_cru, 2, 59),
    ('battle/sounds', 'bite', b_mor, 3, 42),
    ('battle/sounds', 'fall', b_cai, 2, 43),
    ('battle/sounds', 'sun', b_sol, 2, 44),
    ('battle/sounds', 'pot', b_vas, 2, 49),
    ('battle/sounds', 'pop', b_pop, 2, 50),
    ('battle/sounds', 'soul', b_alm, 1, 51),
    ('battle/sounds', 'mower', b_cor, 1, 52),
    ('battle/sounds', 'smash', b_tor, 2, 53),
    ('battle/sounds', 'burst', b_est, 2, 54),
    ('battle/sounds', 'dent', b_ama, 2, 178),
    ('battle/sounds', 'bucket', b_bal, 2, 55),
    ('battle/sounds', 'vault', b_sal, 2, 56),
    ('battle/sounds', 'door', b_por, 2, 57),
    ('battle/sounds', 'deny', b_nao, 1, 45),
    ('battle/sounds', 'wave', b_ond, 1, 46),
    ('battle/sounds', 'lose', b_per, 1, 48),
    ('battle/sounds', 'ready', b_pre, 1, 60),
    ('battle/sounds', 'go', b_vai, 1, 61),
    ('battle/sounds', 'gulp', b_eng, 2, 62),
    ('battle/sounds', 'lift', b_peg, 2, 63),
    ('battle/sounds', 'crack', b_gel, 2, 147),
    ('plants/alfaceberg/sounds', 'shiver', al_tre, 2, 141),
    ('plants/alfaceberg/sounds', 'freeze', al_con, 2, 142),
    ('plants/alfaceberg/sounds', 'happy', al_fel, 2, 143),
    ('plants/alfaceberg/sounds', 'hurt', al_dan, 2, 144),
    ('plants/alfaceberg/sounds', 'refuse', al_rec, 2, 145),
    ('plants/alfaceberg/sounds', 'planted', al_pla, 2, 146),
    ('plants/pimenta-fantasma/sounds', 'absorb', pf_abs, 3, 150),
    ('plants/pimenta-fantasma/sounds', 'fade', pf_sum, 2, 151),
    ('plants/pimenta-fantasma/sounds', 'beat', pf_bat, 2, 152),
    ('plants/pimenta-fantasma/sounds', 'gather', pf_jun, 2, 153),
    ('plants/pimenta-fantasma/sounds', 'boom', pf_bum, 2, 154),
    ('plants/pimenta-fantasma/sounds', 'happy', pf_fel, 2, 155),
    ('plants/pimenta-fantasma/sounds', 'hurt', pf_dan, 2, 156),
    ('plants/pimenta-fantasma/sounds', 'refuse', pf_rec, 2, 157),
    ('plants/pimenta-fantasma/sounds', 'planted', pf_pla, 2, 158),
    ('plants/folha-infernal/sounds', 'open', fo_abr, 2, 170),
    ('plants/folha-infernal/sounds', 'tornado', fo_tor, 2, 171),
    ('plants/folha-infernal/sounds', 'burn', fo_que, 2, 172),
    ('plants/folha-infernal/sounds', 'hit', fo_hit, 3, 173),
    ('plants/folha-infernal/sounds', 'happy', fo_fel, 2, 174),
    ('plants/folha-infernal/sounds', 'hurt', fo_dan, 2, 175),
    ('plants/folha-infernal/sounds', 'refuse', fo_rec, 2, 176),
    ('plants/folha-infernal/sounds', 'planted', fo_pla, 2, 177),
    ('plants/gelevilha/sounds', 'shoot', gv_tir, 3, 180),
    ('plants/gelevilha/sounds', 'charge', gv_car, 2, 181),
    ('plants/gelevilha/sounds', 'hit', gv_acr, 3, 182),
    ('plants/gelevilha/sounds', 'happy', gv_fel, 2, 183),
    ('plants/gelevilha/sounds', 'hurt', gv_dan, 2, 184),
    ('plants/gelevilha/sounds', 'refuse', gv_rec, 2, 185),
    ('plants/gelevilha/sounds', 'planted', gv_pla, 2, 186),
    ('plants/gelevilha/sounds', 'curious', gv_cur, 2, 187),
    ('battle/sounds', 'boss-arrive', eg_che, 1, 190),
    ('battle/sounds', 'boss-spit', eg_cus, 2, 191),
    ('battle/sounds', 'boss-hide', eg_enc, 2, 192),
    ('battle/sounds', 'boss-spin', eg_gir, 2, 193),
    ('battle/sounds', 'boss-splat', eg_bat, 2, 194),
    ('battle/sounds', 'boss-land', eg_cai, 2, 195),
    ('battle/sounds', 'boss-crack', eg_rac, 2, 196),
    ('battle/sounds', 'boss-crush', eg_esm, 2, 197),
    ('battle/sounds', 'slime', eg_que, 3, 198),
    ('battle/sounds', 'boss-rage', eg_bra, 1, 199),
    ('battle/sounds', 'boss-break', eg_fim, 1, 200),
    ('battle/sounds', 'boss-flee', eg_fug, 1, 201),
    ('interactions/curious-poke', 'touch', e_toq, 2, 16),
]

def metade(y): # guarda com metade da taxa: acima de 7,5 kHz os sons não têm nada
    n=len(y)//2*2;return np.clip(np.fft.irfft(np.fft.rfft(y[:n])[:n//4+1],n//2)/2,-1,1)

if __name__ == '__main__':
    public = Path(__file__).resolve().parents[2] / 'public'
    for folder, name, create, versions, seed in SOUNDS:
        (public / folder).mkdir(parents=True, exist_ok=True)
        for i in range(versions):
            samples = np.round(metade(create(seed + 97 * i)) * 32767).astype('<i2')
            path = public / folder / f'{name}-{i + 1}.wav'
            with wave.open(str(path), 'wb') as file:
                file.setnchannels(1)
                file.setsampwidth(2)
                file.setframerate(SR // 2)
                file.writeframes(samples.tobytes())
            print(path.relative_to(public), f'{len(samples) * 2 / SR:.2f}s')
