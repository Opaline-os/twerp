import sherpa_onnx as s, numpy as np, random, glob, os, sys
from scipy.signal import resample_poly
from math import gcd
part=int(sys.argv[1]); random.seed(part)
def load(n):
    d=os.path.dirname(glob.glob(f'x/vits-piper-{n}-medium/**/*.onnx',recursive=True)[0])+'/'
    return s.OfflineTts(s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(vits=s.OfflineTtsVitsModelConfig(model=glob.glob(d+'*.onnx')[0],tokens=d+'tokens.txt',data_dir=d+'espeak-ng-data',noise_scale=random.choice([.5,.667,.8])),num_threads=1)))
POS=['Hey Twerp.','Hey Twerp!','Hey Twerp?','Hey, Twerp.','hey twerp','Hey Twerp...','HEY TWERP!']
NEAR='''Hey there.|Hey.|Twerp.|What a twerp.|You little twerp.|Hey, what?|Hey, wait.|Hey, work.|Hey, that works.|Hey, trip.|Hey, terp.|Hey, burp.|Hey, derp.|Hey, chirp.|Hey Dirk.|Hey Turk.|Hey, shirt.|Hey girl.|Hey Kurt.|Hey, purple.|Hey, tweet.|Hey, twelve.|Hey, twenty.|Hey, twirl.|Hey, twist.|Hey, twin.|Hey, twice.|Hey, two.|Hey, turn.|Hey, turtle.|Hey, Tori.|Hey, Taylor.|Hey, Tom.|Hey, Trevor.|Hey, trap.|Hey, troop.|Hey, tarp.|Hey, sharp.|Hey, stirrup.|Hey, syrup.|Hey, world.|Hey, word.|Hey, worm.|Hey, were you there?|Hey, wake up.|Hey, warp speed.|Hey, twerk.|Hey, quirk.|Hey, clerk.|Hey, jerk.|Hey, bird.|Hey, dude.|Hey, buddy.|Hey, Whiskey.|Hey, Bella.|Hey, Rudi.|Hey Siri.|Hey Google.|Alexa.|Okay Google.|Hey Jarvis.|Okay, twerp.|Play work.|Day trip.|They work.|They were.|They chirp.|Say word.|A twerp.|The twerp.|Hate work.|Stay, Turk.|Pay per view.|Hay to earth.|Hey, to work.|Hey, Twitter.|Hey, tour up.|Hey, stop.|Hey, two worlds.|Hey, it worked.|Hey, the work.|He twirped.|High twerp.|Hi there.|Hello.|Yay.|Say please.|Hey, tweak.|Hey, do her part.|Hey, slurp.|Hey, usurp.|Late to work.|Eight twerps.|Way to work.|Today, work.|Hey, top.|Hey, tip.|Hey, type.|Hey, tape.|Hey, wrap it up.|Hey, group.'''.split('|')
VOX=[('en_US-libritts_r',904,.62),('en_US-l2arctic',24,.13),('en_US-arctic',18,.12),('en_US-lessac',1,.03),('en_US-ryan',1,.05),('en_US-amy',1,.05)]
def trim(a):
    e=np.convolve(np.abs(a),np.ones(320)/320,'same'); i=np.where(e>e.max()*.035)[0]; return a[max(0,i[0]-160):i[-1]+320]
def run(name,sid,text,t):
    a=t.generate(text,sid=sid,speed=random.uniform(.75,1.35)); g=gcd(16000,a.sample_rate); return trim(resample_poly(np.array(a.samples,np.float32),16000//g,a.sample_rate//g)).astype(np.float32)
def make(vox,npos,nneg,tag):
    P=[];N=[]
    for name,ns,w in vox:
        t=load(name)
        for k in range(int(npos*w)):
            sid=k%min(ns,800) if tag=='train' else (800+k%104 if ns>800 else k%ns)
            a=run(name,sid,random.choice(POS),t)
            if 4000<len(a)<20000: P.append((name,sid,a))
        for k in range(int(nneg*w)):
            x=random.choice(NEAR); sid=random.randrange(min(ns,800)) if tag=='train' else (random.randrange(800,904) if ns>800 else random.randrange(ns)); N.append((x,sid,run(name,sid,x,t)))
        print(tag,name,len(P),len(N),flush=True)
    np.save(f'syn/{tag}{part}_pos.npy',np.array(P,dtype=object),allow_pickle=True); np.save(f'syn/{tag}{part}_neg.npy',np.array(N,dtype=object),allow_pickle=True)
make([('en_GB-vctk',109,.6),('en_US-libritts_r',904,.4)],150,200,'val'); make(VOX,1300,1500,'train')
