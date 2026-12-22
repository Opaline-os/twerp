import numpy as np, torch
SR,N,HOP,M,T=16000,512,160,40,128
def melbank():
    hz=lambda m:700*(10**(m/2595)-1); mel=lambda f:2595*np.log10(1+f/700); p=hz(np.linspace(mel(90),mel(7600),M+2)); f=np.arange(N//2+1)*SR/N; B=np.zeros((M,N//2+1),np.float32)
    for i in range(M): B[i]=np.maximum(0,np.minimum((f-p[i])/(p[i+1]-p[i]),(p[i+2]-f)/(p[i+2]-p[i+1])))
    return B/np.maximum(B.sum(1,keepdims=True),1e-6)
BANK=torch.tensor(melbank()); WIN=torch.tensor((.5-.5*np.cos(2*np.pi*np.arange(N)/N)).astype(np.float32))
def logmel(x):  # x [B,samples] in -1..1 -> [B,M,frames]
    fr=x.unfold(1,N,HOP)*WIN; p=torch.fft.rfft(fr).abs()**2; return torch.log(p@BANK.T+1e-7).transpose(1,2)
def norm(f):    # one window [B,M,T]
    f=torch.maximum(f,f.amax((1,2),keepdim=True)-11); return (f-f.mean((1,2),keepdim=True))/2.5
