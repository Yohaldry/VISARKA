import numpy as np, soundfile as sf, json, math, librosa
SR=44100; C=json.load(open('cuts.json')); D=C[-1]; N=int(SR*D)
rng=np.random.default_rng(5)
def add(buf,sig,t,g=1.0):
    i=int(t*SR)
    if i<0: sig=sig[-i:]; i=0
    j=min(len(buf),i+len(sig))
    if j>i: buf[i:j]+=sig[:j-i]*g
def F(x,cut,hp=False):
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR)
    X*= (1/(1+(cut/np.maximum(f,1))**4)) if hp else (1/(1+(f/cut)**4)); return np.fft.irfft(X,len(x))
def env(n,a,r): t=np.arange(n)/SR; return np.minimum(1,t/a)*np.exp(-t/r)
mf=lambda m:440*2**((m-69)/12)
def kick():
    n=int(.5*SR); t=np.arange(n)/SR; f=42+110*np.exp(-t*28); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*6)
def snare():
    n=int(.3*SR); t=np.arange(n)/SR; return F(rng.standard_normal(n),1500,True)*env(n,.002,.07)+.3*np.sin(2*np.pi*190*t)*np.exp(-t*30)
def hat(d=.04):
    n=int(d*SR); return F(rng.standard_normal(n),8000,True)*env(n,.0008,d/3)
def keys(ms,d):  # rhodes-ish
    n=int(d*SR); t=np.arange(n)/SR; s=np.zeros(n)
    for m in ms:
        f=mf(m); s+=np.sin(2*np.pi*f*t+ .8*np.sin(2*np.pi*f*t)*np.exp(-t*3))*np.exp(-t*1.2)
    trem=1+.15*np.sin(2*np.pi*4.5*t); return s*trem*np.minimum(1,t/.01)/len(ms)
def sub(m,d):
    n=int(d*SR); t=np.arange(n)/SR; return np.sin(2*np.pi*mf(m)*t)*np.minimum(1,t/.01)*np.minimum(1,(d-t)/.05)
BPM=88; b=60/BPM; bar=4*b
prog=[[62,65,69,72],[58,62,65,69],[60,64,67,70],[57,61,64,67]]  # Dm9-ish Bb C A
bass=[38,34,36,33]
S=C[2]  # drop at reveal
mus=np.zeros(N)
t=S-bar*math.ceil(S/bar); bi=0
while t<D:
    B=t>=S-0.01
    add(mus,keys(prog[bi%4],bar),t,.22 if B else .16)
    for k in range(4):
        tb=t+k*b
        if B:
            if k in(0,2): add(mus,kick(),tb,.7)
            if k==2: add(mus,kick(),tb+b*.75,.4)
            if k in(1,3): add(mus,snare(),tb,.3)
            for h in range(4 if k%2 else 2): add(mus,hat(),tb+h*b/(4 if k%2 else 2),.10)
            add(mus,sub(bass[bi%4],b*.95),tb,.32)
        else:
            if k==0: add(mus,kick(),tb,.45); add(mus,sub(bass[bi%4],bar*.9),tb,.2)
            add(mus,hat(.08),tb+b/2,.05)
    t+=bar; bi+=1
# riser + impact
n=int(1.4*SR); tt=np.arange(n)/SR; add(mus,F(rng.standard_normal(n),2500,True)*(tt/1.4)**2,S-1.4,.2)
mus=mus/np.max(np.abs(mus))*.9; fe=int(2.2*SR); mus[-fe:]*=np.linspace(1,0,fe)
sf.write('music.wav',mus,SR)
fx=np.zeros(N)
def whoosh(d=.5):
    n=int(d*SR); t=np.arange(n)/SR; return F(rng.standard_normal(n),2500)*np.sin(np.pi*t/d)**2
def blip(f0=1200,d=.08):
    n=int(d*SR); t=np.arange(n)/SR; return np.sin(2*np.pi*f0*t)*env(n,.002,d/3)
def chime(m):
    n=int(1.2*SR); t=np.arange(n)/SR; f=mf(m); return (np.sin(2*np.pi*f*t)+.3*np.sin(2*np.pi*2*f*t)+.15*np.sin(2*np.pi*3.01*f*t))*env(n,.003,.35)
def glitch(d=.5):
    n=int(d*SR); s=np.sign(np.sin(2*np.pi*np.cumsum(200+rng.random(n)*1400)/SR))*((np.arange(n)//1500)%2); return s*.5
def impact():
    n=int(1.5*SR); t=np.arange(n)/SR; return np.sin(2*np.pi*np.cumsum(35+80*np.exp(-t*15))/SR)*np.exp(-t*2.5)+.3*F(rng.standard_normal(n),600)*np.exp(-t*4)
def click():
    n=int(.025*SR); return F(rng.standard_normal(n),3000,True)*env(n,.0005,.005)
for c in C[1:-1]: add(fx,whoosh(),c-.25,.28)
s2=C[1]
for i in range(3): add(fx,blip(900+i*200),s2+.3+i*.75,.35)
for i in range(20): add(fx,click(),s2+3.3+i*.1,.3)
add(fx,glitch(.6),s2+6.1,.18)
add(fx,impact(),C[2]+0.05,.6); add(fx,chime(84),C[2]+.6,.25); add(fx,chime(91),C[2]+.75,.2)
s4=C[3]; add(fx,blip(700,.15),s4+1.2,.3); add(fx,chime(88),s4+2.7,.25); add(fx,whoosh(.35),s4+3.7,.25); add(fx,chime(96),s4+4.3,.3); add(fx,chime(100),s4+4.45,.22)
s5=C[4]
for i in range(14): add(fx,blip(600+i*40,.05),s5+.4+i*.07,.15)
for i in range(3): add(fx,whoosh(.3),s5+2.0+i*.35,.18)
s6=C[5]
for i in range(5): add(fx,blip(1000,.05),s6+.4+i*.22,.15)
add(fx,click(),s6+3.4,.6); add(fx,blip(1500,.1),s6+3.45,.25); add(fx,chime(93),s6+4.05,.3); add(fx,click(),s6+5.7,.6)
s7=C[6]
for x in [0,1.9,3.8]: add(fx,whoosh(.4),s7+x,.22)
s8=C[7]; add(fx,impact(),s8+.1,.25)
s9=C[8]
for i in range(10): add(fx,click(),s9+1.2+i*.13,.5)
add(fx,chime(91),s9+2.5,.3); add(fx,chime(98),s9+2.65,.22)
sf.write('sfx.wav',fx,SR)
L=json.load(open('vo/lines.json')); vo=np.zeros(N); t=0.4; G=[0.55,0.55,0.55,0.3,0.3,0.3,0.55,0.55,0.3]
for i,l in enumerate(L):
    y,sr=sf.read(f'vo/l{i:02d}.wav'); add(vo,librosa.resample(y,orig_sr=sr,target_sr=SR),t); t+=l['dur']+G[i]
sf.write('vo_raw.wav',vo,SR); print('ok',D)
