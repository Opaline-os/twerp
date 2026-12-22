"""Packs both trained listeners into ../assets for the app, plus reference scores for ../test/java/W.java."""
import struct,sys; from train import *
def ex(src,C,dst,ref=None,seed=5):
    n=Net(C=C); n.load_state_dict(torch.load(src)); n.eval()
    def fold(c,b): g=b.weight/torch.sqrt(b.running_var+b.eps); return (c.weight*g[:,None,None]).detach().numpy(),(b.bias+(c.bias-b.running_mean)*g).detach().numpy()
    with open(dst,'wb') as f:
        w=lambda a:f.write(np.asarray(a,'>f4').tobytes()); f.write(struct.pack('>4i',0x54574b31,C,9,5)); [w(a) for a in fold(n.a,n.ab)]
        for d,p,b in zip(n.d,n.p,n.b): W,B=fold(p,b); w(d.weight.detach().numpy()); w(W); w(B+W[:,:,0]@d.bias.detach().numpy())
        w(n.o.weight.detach().numpy()); w(n.o.bias.detach().numpy())
    if ref: i=np.fromfile('k/x.pcm','<i2'); s=stream(n,i.astype('f')[7*160:]/32768); np.savetxt(ref,np.minimum(s[1:],s[:-1]))
if __name__=='__main__':
    P=[r[2] for r in np.load('k/test.npy',allow_pickle=True).item()['hey']][:20]; R=np.random.default_rng(5); x=np.concatenate([np.concatenate([np.zeros(16000),a*.2,np.zeros(8000)]) for a in P]).astype('f')[:1400000]; x+=R.normal(size=len(x))*.002; np.clip(np.round(x*32768),-32768,32767).astype('<i2').tofile('k/x.pcm')
    ex('k/hey.net',80,'../assets/heytwerp.bin','k/ref-hey.txt'); ex('k/any.net',80,'../assets/twerp.bin','k/ref-any.txt')
