"""python3 train4.py hey|any   Bigger ears (80 channels), natural voices, then drilled on what fooled them."""
import glob,soundfile as sf,sys; from train import *; torch.manual_seed(1)
w=sys.argv[1]; X,Y=torch.load(f'k/{w}1.pt'); net=Net(C=80); print(w,X.shape,sum(p.numel() for p in net.parameters()),flush=True)
def mine(cap,thr,seed):
    net.eval(); fs=sorted(glob.glob('noise/snsd/clean_train/*.wav'))+sorted(glob.glob('noise/snsd/noise_train/*.wav')); random.Random(seed).shuffle(fs); H,S=[],[]
    for k in range(0,len(fs),100):
        p=[]
        for f in fs[k:k+100]:
            a,r=sf.read(f,dtype='float32'); a=a[:,0] if a.ndim>1 else a; p.append(a if r==16000 else data.resample_poly(a,16000,r).astype('f'))
        a=np.concatenate(p)[:1590000]; s=stream(net,a); i=np.where(s>thr)[0]
        if len(i): f=logmel(torch.tensor(a)[None])[0]; H.append(norm(torch.stack([f[:,j*8:j*8+T] for j in i])).half()); S.append(torch.tensor(s[i]))
    if not H: return X[:0]
    H=torch.cat(H); S=torch.cat(S); print('fooled by',len(H),flush=True); return H[S.argsort(descending=True)[:cap]]
train(net,X,Y,8,4e-3,1.0); torch.save(net.state_dict(),f'k/{w}_a.pt'); H=mine(14000,-2.5,1); X=torch.cat([X,H]); Y=torch.cat([Y,torch.zeros(len(H))]); del H
train(net,X,Y,6,2.5e-3,1.0); torch.save(net.state_dict(),f'k/{w}_b.pt'); H=mine(8000,-2.5,2); r=max(1,min(3,6000//max(1,len(H)))); X=torch.cat([X]+[H]*r); Y=torch.cat([Y,torch.zeros(len(H)*r)]); del H
train(net,X,Y,5,1.5e-3,1.0); net.eval(); torch.save(net.state_dict(),f'k/{w}.net')
