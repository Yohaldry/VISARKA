import numpy as np, soundfile as sf, json, math, librosa
SR=44100; C=json.load(open('cuts.json')); D=C[-1]; N=int(SR*D); rng=np.random.default_rng(9)
TAPS=json.load(open('taps.json'))
def add(buf,sig,t,g=1.0):
    i=int(t*SR)
    if i<0: sig=sig[-i:]; i=0
    j=min(len(buf),i+len(sig))
    if j>i: buf[i:j]+=sig[:j-i]*g
def F(x,cut,hp=False):
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); X*=(1/(1+(cut/np.maximum(f,1))**4)) if hp else (1/(1+(f/cut)**4)); return np.fft.irfft(X,len(x))
def env(n,a,r): t=np.arange(n)/SR; return np.minimum(1,t/a)*np.exp(-t/r)
mf=lambda m:440*2**((m-69)/12)
# soft lofi bed
BPM=78; b=60/BPM; bar=4*b
prog=[[62,65,69,72],[58,62,65,69],[55,58,62,65],[57,60,64,67]]; bass=[38,34,31,33]
def ep(ms,d):
    n=int(d*SR); t=np.arange(n)/SR; s=np.zeros(n)
    for m in ms: f=mf(m); s+=np.sin(2*np.pi*f*t+.6*np.sin(2*np.pi*f*t)*np.exp(-t*2))*np.exp(-t*.9)
    return s/len(ms)*np.minimum(1,t/.02)
def kick():
    n=int(.4*SR); t=np.arange(n)/SR; return np.sin(2*np.pi*np.cumsum(45+70*np.exp(-t*30))/SR)*np.exp(-t*8)
def hat(): n=int(.05*SR); return F(rng.standard_normal(n),7000,True)*env(n,.001,.012)
def snr(): n=int(.25*SR); return F(rng.standard_normal(n),1800,True)*env(n,.002,.05)
mus=np.zeros(N); t=0; bi=0
while t<D:
    add(mus,ep(prog[bi%4],bar),t,.25)
    for k in range(4):
        tb=t+k*b; add(mus,kick(),tb,.35 if k in(0,2) else 0); 
        if k in(1,3): add(mus,snr(),tb,.12)
        add(mus,hat(),tb+b/2,.06); add(mus,hat(),tb,.04)
    n=int(bar*SR); tt=np.arange(n)/SR; add(mus,np.sin(2*np.pi*mf(bass[bi%4])*tt)*np.minimum(1,tt/.02)*np.minimum(1,(bar-tt)/.05),t,.2)
    t+=bar; bi+=1
mus=F(mus,5000); mus=mus/np.max(np.abs(mus))*.9; fe=int(2.5*SR); mus[-fe:]*=np.linspace(1,0,fe); mus[:int(SR)]*=np.linspace(0,1,int(SR))
sf.write('music.wav',mus,SR)
fx=np.zeros(N)
def click():
    n=int(.04*SR); t=np.arange(n)/SR; return (F(rng.standard_normal(n),2500,True)*env(n,.0005,.006)+np.sin(2*np.pi*1800*t)*env(n,.001,.01)*.5)
def whoosh(d=.45): n=int(d*SR); t=np.arange(n)/SR; return F(rng.standard_normal(n),2200)*np.sin(np.pi*t/d)**2
def chime(m): n=int(1.0*SR); t=np.arange(n)/SR; f=mf(m); return (np.sin(2*np.pi*f*t)+.3*np.sin(4*np.pi*f*t))*env(n,.003,.3)
for st in TAPS:
    for x in st: add(fx,click(),x,.45)
CH=[1,3,7,8,12,15,21,25,27,30,31,33,36,37]
for i in CH: add(fx,whoosh(),C[i]-.2,.25)
add(fx,chime(84),C[0]+.3,.25); add(fx,chime(91),C[0]+.45,.2)
# successes
def at(i,k): return C[i]+k*(C[i+1]-C[i])
for i,k in [(6,.55),(7,.88),(10,.66),(11,.55),(14,.88),(18,.8),(22,.9),(23,.3),(28,.84),(31,.66),(34,.5)]: add(fx,chime(88),at(i,k),.22); add(fx,chime(95),at(i,k)+.12,.18)
add(fx,chime(96),C[-2]+.3,.25)
sf.write('sfx.wav',fx,SR)
L=json.load(open('vo/lines.json')); vo=np.zeros(N); t=0.5
for i,l in enumerate(L):
    y,sr=sf.read(f'vo/l{i:02d}.wav'); add(vo,librosa.resample(y,orig_sr=sr,target_sr=SR),t); t+=l['dur']+0.5
sf.write('vo_raw.wav',vo,SR); print('ok',D)
