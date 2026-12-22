"""Far more natural voices (Kokoro, 28 English speakers), blended for variety. Half the speakers are only ever used for testing."""
import sherpa_onnx as s,numpy as np,random,time,sys; from scipy.signal import resample_poly
D='k/kokoro-multi-lang-v1_0/'; mode=sys.argv[1]; random.seed(8+int(sys.argv[4]))
t=s.OfflineTts(s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(kokoro=s.OfflineTtsKokoroModelConfig(model=D+'model.onnx',voices=D+'voices.bin',tokens=D+'tokens.txt',data_dir=D+'espeak-ng-data',lexicon=D+'lexicon-us-en.txt',dict_dir=D+'dict' ),num_threads=int(sys.argv[3]) if len(sys.argv)>3 else 2)))
print(t.sample_rate,t.num_speakers,flush=True); TEST=[1,4,7,9,12,14,17,19,21,23,25,27]; TRAIN=[i for i in range(28) if i not in TEST]
def trim(a): e=np.convolve(np.abs(a),np.ones(320)/320,'same'); i=np.where(e>e.max()*.02)[0]; return a[max(0,i[0]-400):i[-1]+900]
def say(x,sid,sp): a=t.generate(x,sid=sid,speed=sp); return trim(resample_poly(np.array(a.samples,np.float32),2,3)).astype(np.float32)
H=['Hey Twerp!','Hey, Twerp.','Hey Twerp?','Hey Twerp...','HEY TWERP!']; O=['Okay, Twerp.','Okay Twerp!','Twerp!','Twerp.','Twerp?','OK Twerp.']; N=['Hey there!','Hey, what are you doing?','Okay, sure.','Hey, wait up.','Okay, that works.','Hey, turn that off.','Work.','Hey Siri.','Okay Google.','Hey, trip.','Hey, tweet it.','Hey, were you up?','Stop it.','Hey, two of them.','Hey, quirky.','To work.','Alexa!','Hey, Derek.','Okay, burp.','Hey, whiskey!']
n=int(sys.argv[2]); S=TEST if mode=='test' else TRAIN; o={'hey':[],'other':[],'neg':[]}; t0=time.time()
for k in range(n):
    for g,L,m in (('hey',H,1),('other',O,1.6),('neg',N,1.4)):
        for _ in range(int(m)+(random.random()<m%1)): x=random.choice(L); sid=random.choice(S); o[g].append((x,sid,say(x,sid,random.choice([.8,.9,1,1.1,1.2,1.35]))))
    if k%20==19 or k==n-1: np.save(f"k/{mode}{sys.argv[4]}.npy",o,allow_pickle=True)
    if k%20==0: print(k,round(time.time()-t0),'s',flush=True)

