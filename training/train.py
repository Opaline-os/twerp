import torch, torch.nn as nn, torch.nn.functional as F, numpy as np, time, sys, random
from feat import *; import data
torch.manual_seed(0); torch.set_num_threads(2)
class Net(nn.Module):
    def __init__(s,C=64,K=9,D=5):
        super().__init__(); s.a=nn.Conv1d(M,C,5,stride=2,padding=2); s.ab=nn.BatchNorm1d(C)
        s.d=nn.ModuleList(nn.Conv1d(C,C,K,padding=K//2,groups=C) for _ in range(D)); s.p=nn.ModuleList(nn.Conv1d(C,C,1) for _ in range(D)); s.b=nn.ModuleList(nn.BatchNorm1d(C) for _ in range(D)); s.o=nn.Linear(2*C,1); s.drop=nn.Dropout(.2)
    def forward(s,x):
        x=F.relu(s.ab(s.a(x)))
        for i,(d,p,b) in enumerate(zip(s.d,s.p,s.b)):
            x=x+F.relu(b(p(d(x))))
            if i==1: x=F.max_pool1d(x,2)
        return s.o(s.drop(torch.cat([x.mean(2),x.amax(2)],1)))[:,0]
def train(net,X,Y,ep,lr,pw):
    o=torch.optim.AdamW(net.parameters(),lr=lr,weight_decay=1e-3); B=512; n=len(Y)//B; sc=torch.optim.lr_scheduler.OneCycleLR(o,lr,total_steps=ep*n)
    for e in range(ep):
        net.train(); p=torch.randperm(len(Y)); t=time.time(); tot=0
        for i in range(n):
            j=p[i*B:i*B+B]; x=X[j].float()
            a=random.randrange(M-6); x[:,a:a+random.randrange(7)]=0; a=random.randrange(T-14); x[:,:,a:a+random.randrange(14)]=0
            l=F.binary_cross_entropy_with_logits(net(x),Y[j]*.98+.005,pos_weight=torch.tensor(pw)); o.zero_grad(); l.backward(); o.step(); sc.step(); tot+=l.item()
        print('epoch',e,round(tot/n,4),round(time.time()-t,1),'s',flush=True)
def stream(net,a,hop=8):  # score of every 80 ms window in a long recording
    if len(a)>1600000: return np.concatenate([stream(net,a[i:i+1600000]) for i in range(0,len(a),1600000) if len(a)-i>30000])
    with torch.no_grad():
        f=logmel(torch.tensor(a)[None])[0]; w=f.unfold(1,T,hop).permute(1,0,2); return torch.cat([net(norm(w[i:i+1024])) for i in range(0,len(w),1024)]).numpy()
if __name__=='__main__':
    A=[torch.load(f'syn/f{i}.pt') for i in (1,2) if __import__('os').path.exists(f'syn/f{i}.pt')]; X=torch.cat([a[0] for a in A]); Y=torch.cat([a[1] for a in A]); print(X.shape,Y.mean()); net=Net(); print(sum(p.numel() for p in net.parameters()),'params')
    train(net,X,Y,12,4e-3,1.0); net.eval(); torch.save(net.state_dict(),'syn/net0.pt')
    import glob, soundfile as sf
    fs=sorted(glob.glob('noise/snsd/clean_train/*.wav')); random.Random(1).shuffle(fs); H=[]; t=time.time()
    for k in range(0,20500,100):
        a=np.concatenate([sf.read(f,dtype='float32')[0] for f in fs[k:k+100]]); s=stream(net,a); idx=np.where(s>-2)[0]
        if len(idx): f=logmel(torch.tensor(a)[None])[0]; H.append(norm(torch.stack([f[:,i*8:i*8+T] for i in idx])).half())
    H=torch.cat(H) if H else X[:0]; print('fooled by',len(H),'windows',round(time.time()-t),'s',flush=True)
    r=max(1,min(8,6000//max(1,len(H)))); X=torch.cat([X]+[H]*r); Y=torch.cat([Y,torch.zeros(len(H)*r)]); train(net,X,Y,4,1.5e-3,.8); net.eval(); torch.save(net.state_dict(),'syn/net.pt')
