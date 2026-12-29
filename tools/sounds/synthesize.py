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

# (pasta em public, nome do arquivo, função, versões, semente)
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
    ('interactions/curious-poke', 'touch', e_toq, 2, 16),
]

if __name__ == '__main__':
    public = Path(__file__).resolve().parents[2] / 'public'
    for folder, name, create, versions, seed in SOUNDS:
        (public / folder).mkdir(parents=True, exist_ok=True)
        for i in range(versions):
            samples = np.round(create(seed + 97 * i) * 32767).astype('<i2')
            path = public / folder / f'{name}-{i + 1}.wav'
            with wave.open(str(path), 'wb') as file:
                file.setnchannels(1)
                file.setsampwidth(2)
                file.setframerate(SR)
                file.writeframes(samples.tobytes())
            print(path.relative_to(public), f'{len(samples) / SR:.2f}s')
