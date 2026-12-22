import numpy as np, torch, glob, random, soundfile as sf, sys
from feat import *
from scipy.signal import fftconvolve, resample_poly
L=N+HOP*(T-1)
def load(tag,k): return [r[2] for i in (1,2) for r in np.load(f'syn/{tag}{i}_{k}.npy',allow_pickle=True)]
def wavs(d,n,seed):
    fs=sorted(glob.glob(d+'/*.wav')); random.Random(seed).shuffle(fs); o=[]
    for f in fs[:n]:
        a,r=sf.read(f,dtype='float32')
        if a.ndim>1: a=a[:,0]
        o.append(a if r==16000 else resample_poly(a,16000,r).astype(np.float32))
    return o
def ir(R):
    rt=R.uniform(.12,.55); n=int(rt*16000); d=R.normal(size=n)*10**(-3*np.arange(n)/n); d[:R.integers(20,120)]=0; d/=np.sqrt((d**2).sum())+1e-9; h=d*10**(-R.uniform(-2,14)/20); h[0]=1; return h.astype(np.float32)
def pink(R,n):
    f=np.fft.rfft(R.normal(size=n)); f/=np.maximum(1,np.arange(len(f)))**R.uniform(0,.8); a=np.fft.irfft(f,n); return a/(a.std()+1e-9)
def crop(R,a,n):
    if len(a)<n: a=np.tile(a,n//len(a)+1)
    i=R.integers(0,len(a)-n+1); return a[i:i+n]
def rms(a): return np.sqrt((a**2).mean())+1e-6
def speed(R,a): # resampling also shifts pitch, which stands in for kids and deep voices
    k=R.choice([14,15,16,16,16,17,18,19,20,21]); return a if k==16 else resample_poly(a,16,int(32-k)).astype(np.float32) if k<16 else resample_poly(a,16,int(k)).astype(np.float32)
def dirty(R,x,ref,noise,talk):
    if R.random()<.65: x=fftconvolve(x,ir(R))[:len(x)]
    if R.random()<.5:
        f=np.fft.rfft(x); w=np.linspace(0,1,len(f)); g=10**((R.uniform(-9,9)*(w-.3)+R.uniform(-5,5)*np.sin(w*R.uniform(2,14)+R.uniform(0,6)))/20); x=np.fft.irfft(f*g,len(x))
    snr=R.uniform(2,32); q=R.random(); n=pink(R,len(x)) if q<.35 else crop(R,noise[R.integers(len(noise))],len(x)) if q<.9 else crop(R,talk[R.integers(len(talk))],len(x))
    if q>=.9: snr=max(snr,8)
    x=x+n*ref/rms(n)*10**(-snr/20)+R.normal(size=len(x))*ref*10**(-R.uniform(25,45)/20)
    x=x*(10**(R.uniform(-42,-14)/20)/rms(x)); return np.clip(x,-1,1).astype(np.float32)
def posi(R,a,noise,talk):
    a=speed(R,a); x=np.zeros(L+800,np.float32); end=len(x)-R.integers(300,4200); 
    if len(a)>end: a=a[len(a)-end:] if len(a)-end<1200 else a[:0]
    if not len(a): return None
    r=rms(a); x[end-len(a):end]+=a
    if R.random()<.35: # keeps talking right after his name
        t=talk[R.integers(len(talk))]; g=end+R.integers(0,1500); m=len(x)-g
        if m>400: s=crop(R,t,m+1)[:m]; x[g:]+=s*r/rms(s)*R.uniform(.5,1.2)
    if R.random()<.15 and end-len(a)>1500: s=crop(R,talk[R.integers(len(talk))],end-len(a)-800); x[:len(s)]+=s*r/rms(s)*R.uniform(.3,1)
    return dirty(R,x,r,noise,talk)[800:]
def negi(R,near,noise,talk):
    q=R.random()
    if q<.42:
        a=speed(R,near[R.integers(len(near))]); x=np.zeros(L+800,np.float32); r=rms(a); s=R.integers(-len(a)//3,len(x)-len(a)//2); i=max(0,s); b=a[max(0,-s):][:len(x)-i]; x[i:i+len(b)]+=b
        if R.random()<.4:
            e=i+len(b)+R.integers(0,2500)
            if e<len(x)-500: t=crop(R,talk[R.integers(len(talk))],len(x)-e); x[e:]+=t*r/rms(t)
        return dirty(R,x,r,noise,talk)[800:]
    if q<.9: x=crop(R,speed(R,talk[R.integers(len(talk))]),L+800); return dirty(R,x,rms(x),noise,talk)[800:]
    if q<.98: x=crop(R,noise[R.integers(len(noise))],L).copy(); return (x*(10**(R.uniform(-60,-12)/20)/rms(x))).astype(np.float32)
    return (pink(R,L)*10**(R.uniform(-70,-20)/20)).astype(np.float32)
def feats(xs): return torch.cat([norm(logmel(torch.tensor(np.stack(xs[i:i+256])))) for i in range(0,len(xs),256)]).half()
if __name__=='__main__':
    part=int(sys.argv[1]); torch.set_num_threads(1); R=np.random.default_rng(part); random.seed(part)
    noise=wavs('noise/snsd/noise_train',200,0); talk=wavs('noise/snsd/clean_train',9000,1); pos=load('train','pos'); near=load('train','neg'); print(len(noise),len(talk),sum(map(len,talk))/576e5,'h',len(pos),len(near),flush=True)
    F,Y=[],[]
    for b in range(110):
        xs=[];ys=[]
        for _ in range(512):
            if R.random()<.25: x=posi(R,pos[R.integers(len(pos))],noise,talk); y=1
            else: x=negi(R,near,noise,talk); y=0
            if x is not None: xs.append(x);ys.append(y)
        F.append(feats(xs));Y+=ys
        if b%20==0: print(part,b,flush=True)
    torch.save((torch.cat(F),torch.tensor(Y,dtype=torch.float32)),f'syn/f{part}.pt')
