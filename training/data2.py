"""Second listener: anything that ends in "Twerp", learned with yelling and distance. The "Hey Twerp" model is not touched."""
import sys,numpy as np,torch,random
import data; from data import *
from scipy.signal import lfilter
def yell(R,a):
    k=int(R.choice([12,13,14,15])); a=resample_poly(a,k,16); a=lfilter([1,-R.uniform(.3,.85)],[1],a); g=R.uniform(1,5); return np.tanh(g*a/(np.abs(a).max()+1e-6)).astype(np.float32)
def ir(R):
    rt=R.uniform(.12,.85); n=int(rt*16000); d=R.normal(size=n)*10**(-3*np.arange(n)/n); d[:R.integers(20,180)]=0
    if R.random()<.6: q=R.uniform(.2,.75); d=lfilter([1-q],[1,-q],d)
    d/=np.sqrt((d**2).sum())+1e-9; h=d*10**(-R.uniform(-8,13)/20); h[0]=1; return h.astype(np.float32)
data.ir=ir
if __name__=='__main__':
    part=int(sys.argv[1]); torch.set_num_threads(1); R=np.random.default_rng(50+part); random.seed(part); L2=lambda d,k:[r[2] for i in (1,2) for r in np.load(f'{d}/train{i}_{k}.npy',allow_pickle=True)]
    noise=wavs('noise/snsd/noise_train',200,0); talk=wavs('noise/snsd/clean_train',4500,10+part); a=L2('syn2','pos'); h=L2('syn','pos'); near=L2('syn2','neg')+[r[2] for i in (1,2) for r in np.load(f'syn/train{i}_neg.npy',allow_pickle=True) if 'tw' not in r[0].lower() or ('twerp' not in r[0].lower() and 'twirp' not in r[0].lower())]
    print(len(a),len(h),len(near),len(talk),flush=True); F,Y=[],[]
    for b in range(120):
        xs,ys=[],[]
        for _ in range(512):
            y=R.random()<.30
            if y: s=(a if R.random()<.68 else h); s=s[R.integers(len(s))]; x=posi(R,yell(R,s) if R.random()<.4 else s,noise,talk)
            elif R.random()<.3: x=negi(R,[yell(R,near[R.integers(len(near))])],noise,talk)
            else: x=negi(R,near,noise,talk)
            if x is not None: xs.append(x);ys.append(float(y))
        F.append(feats(xs));Y+=ys
        if b%30==0: print(b,flush=True)
    torch.save((torch.cat(F),torch.tensor(Y)),f'syn2/f{part}.pt')
