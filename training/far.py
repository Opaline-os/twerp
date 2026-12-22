"""Can the untouched "Hey Twerp" model hear further? Same weights, different ways of listening."""
import torch,numpy as np,glob,soundfile as sf,random
from train import *; import data
from scipy.signal import resample_poly,lfilter
torch.set_num_threads(1); net=Net(); net.load_state_dict(torch.load('syn/net.pt')); net.eval(); R=np.random.default_rng(7)
P=[r[2] for i in (1,2) for r in np.load(f'syn/val{i}_pos.npy',allow_pickle=True)][::2]; noise=data.wavs('noise/snsd/noise_test',99,0); fs=sorted(glob.glob('noise/snsd/clean_test/*.wav')); random.Random(2).shuffle(fs)
def yell(a):  # higher, brighter, squashed
    k=int(R.choice([12,13,14])); a=resample_poly(a,k,16); a=lfilter([1,-.75],[1],a); a=np.tanh(3*a/np.abs(a).max()); return a.astype('f')
def far(a,snr,rt,drr):
    x=np.concatenate([np.zeros(28000),a,np.zeros(16000)]); r=data.rms(a); n=int(rt*16000); d=R.normal(size=n)*10**(-3*np.arange(n)/n); d[:R.integers(40,160)]=0; d=lfilter([.35],[1,-.65],d); d/=np.sqrt((d**2).sum()); h=d*10**(-drr/20); h[0]=1; x=data.fftconvolve(x,h)[:len(x)]
    n=.7*data.crop(R,noise[R.integers(len(noise))],len(x)); n=n/data.rms(n)+.5*data.pink(R,len(x)); x=x+n*r/data.rms(n)*10**(-snr/20); x=x*10**(-46/20)/data.rms(x); return (np.round(x*32768)/32768).astype('f')
S={'yell, across room':[far(yell(a),12,.5,-3) for a in P],'yell, far + echoey':[far(yell(a),7,.7,-7) for a in P],'talking, far':[far(a,7,.6,-6) for a in P]}
sp=np.concatenate([sf.read(f,dtype='float32')[0] for f in fs])*.05; nz=np.concatenate(noise)*.1; hrs=len(sp)/576e5
def frames(a):
    with torch.no_grad(): return torch.cat([logmel(torch.tensor(a[max(0,i):i+1600000+352])[None])[0] for i in range(0,len(a)-600,1600000)],1)
def score(f,hop=8,sub=0.):
    if sub: # take out the steady part of the room: a slow per-band floor
        q=torch.quantile(f[:, ::4][:, :4000],.15,dim=1,keepdim=True) if f.shape[1]<4000 else torch.cat([torch.quantile(f[:,max(0,i-300):i+100],.15,dim=1,keepdim=True).expand(-1,min(100,f.shape[1]-i)) for i in range(0,f.shape[1],100)],1)
        f=torch.log(torch.clamp(torch.exp(f)-sub*torch.exp(q),min=0)+.12*torch.exp(q)+1e-7)
    with torch.no_grad(): w=f.unfold(1,T,hop).permute(1,0,2); return torch.cat([net(norm(w[i:i+1024])) for i in range(0,len(w),1024)]).numpy()
def agree(s,n=2): return np.min(np.stack([s[i:len(s)-n+1+i] for i in range(n)]),0)
def ev(s,t,g): i=np.where(s>t)[0]; return 0 if len(i)==0 else 1+int((np.diff(i)>g).sum())
FS={k:[frames(a) for a in v] for k,v in S.items()}; Fp,Fn=frames(sp),frames(nz)
M={'as shipped':lambda f:agree(score(f)),'2x as often':lambda f:agree(score(f,4)),'noise removed':lambda f:agree(score(f,8,1.)),'both, best of':lambda f:np.maximum(agree(score(f,8)),agree(score(f,8,1.))),'both, 2x':lambda f:np.maximum(agree(score(f,4)),agree(score(f,4,1.)))}
if __name__=='__main__':
    print(len(P),'voices',round(hrs,2),'h speech')
    for n,m in M.items():
        v={k:np.array([m(f).max() for f in x]) for k,x in FS.items()}; b,z=m(Fp),m(Fn); g=24 if '2x' in n else 12
        for t in (-1.5,-1,-.5,0,.3,.8): print(f'{n:14} thr {t:5}',{k:round(100*(x>t).mean()) for k,x in v.items()},'false/h %.2f'%(ev(b,t,g)/hrs),'noise',ev(z,t,g))
