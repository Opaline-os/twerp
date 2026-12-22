"""Training mix with natural voices (Kokoro) as well as the robotic ones. python3 data3.py hey|any seed batches"""
import sys,numpy as np,torch,random
import data,data2; from data import *; from data2 import yell
which,seed,NB=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); torch.set_num_threads(1); R=np.random.default_rng(900+seed); random.seed(seed)
KO=[np.load(f'k/train{i}.npy',allow_pickle=True).item() for i in (1,2)]; ko=lambda g:[(r[0],r[2]) for k in KO for r in k[g]]
def L2(d,k,n): v=[(r[0],r[2]) for i in (1,2) for r in np.load(f'{d}/train{i}_{k}.npy',allow_pickle=True)]; random.shuffle(v); return v[:n]
noise=wavs('noise/snsd/noise_train',200,0); talk=wavs('noise/snsd/clean_train',4000,40+seed)
kh,ko_,kn=[a for _,a in ko('hey')],[a for _,a in ko('other')],[a for _,a in ko('neg')]; rh=[r[1] for r in L2('syn','pos',2600)]; ro=[r[1] for r in L2('syn2','pos',2500)]
neg=[a for x,a in L2('syn','neg',3000)+L2('syn2','neg',3400) if 'twerp' not in x.lower() and 'twirp' not in x.lower()]
pos=[(kh,.62),(rh,.38)] if which=='hey' else [(ko_,.40),(kh,.25),(ro,.22),(rh,.13)]
hard=[(kn,.45),(neg,.55)] if which=='any' else [(kn,.32),(neg,.38),(ko_,.18),(ro,.12)] # for "hey", okay-twerp and plain twerp are wrong answers
def pick(g):
    u,c=R.random(),0
    for l,w in g:
        c+=w
        if u<c: return l[R.integers(len(l))]
    return g[-1][0][0]
print(which,len(kh),len(ko_),len(kn),len(neg),flush=True); F,Y=[],[]
for b in range(NB):
    xs,ys=[],[]
    for _ in range(512):
        y=R.random()<.30
        if y: a=pick(pos); x=posi(R,yell(R,a) if R.random()<.33 else a,noise,talk)
        else: a=pick(hard); x=negi(R,[yell(R,a) if R.random()<.25 else a],noise,talk)
        if x is not None: xs.append(x);ys.append(float(y))
    F.append(feats(xs));Y+=ys
    if b%20==0: print(b,flush=True)
torch.save((torch.cat(F),torch.tensor(Y)),f'k/{which}{seed}.pt')
