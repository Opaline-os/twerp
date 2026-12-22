"""The final exam. real/*.wav are recordings of a real person, which are not in this repo: point me() at your own."""
import sys; from far import *; from data2 import ir
def LN(w,C):
    n=Net(C=C); n.load_state_dict(torch.load(w)); n.eval(); return n
NET={'old hey':LN('syn/net.pt',64),'new hey':LN('k/hey.net',80),'new any':LN('k/any.net',80)}; K=5
def sc(n,f):
    with torch.no_grad(): w=f.unfold(1,T,8).permute(1,0,2); s=torch.cat([n(norm(w[i:i+1024])) for i in range(0,len(w),1024)]).numpy()
    s=np.minimum(s[1:],s[:-1]); return np.array([s[max(0,i-K+1):i+1].max() for i in range(len(s))])
sct=lambda x:{k:sc(n,x if torch.is_tensor(x) else frames(x)) for k,n in NET.items()}
KO=np.load('k/test.npy',allow_pickle=True).item(); V=lambda d,k:[(r[0],r[2]) for i in (1,2) for r in np.load(f'{d}/val{i}_{k}.npy',allow_pickle=True)]
def me(f,a,b): x,_=sf.read(f'real/{f}.wav',dtype='float32'); return x[int(a*16000):int(b*16000)]
ME={'hey':[me('c2-hey-fast',.40,1.15),me('c3-hey-quiet',.72,1.55)],'okay':[me('c4-okay',.80,1.65)]}
near=lambda a:far(a,24,.25,8); room=lambda a:far(yell(a),12,.5,-3); echo=lambda a:far(yell(a),7,.7,-7); talkf=lambda a:far(a,7,.6,-6); C={'near':near,'yell':room,'yell+echo':echo,'talk far':talkf}
SRC={'hey natural':[r[2] for r in KO['hey']],'hey robot':[a for _,a in V('syn','pos')][::6],'hey MINE':ME['hey']*12,'other natural':[r[2] for r in KO['other']],'other robot':[a for _,a in V('syn2','pos')][::6],'okay MINE':ME['okay']*24}
if __name__=='__main__':
    D={(s,c):[sct(g(a)) for a in v] for s,v in SRC.items() for c,g in C.items()}; NG=[(n,sct(talkf(a))) for n,a in [(r[0],r[2]) for r in KO['neg']]+V('syn2','neg')[::4]+V('syn','neg')[::4] if 'twerp' not in n.lower()]; spS,nzS=sct(Fp),sct(Fn)
    import pickle; pickle.dump((D,NG,spS,nzS,hrs),open('k/final.pkl','wb')); print('saved')
