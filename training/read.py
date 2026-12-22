import pickle,numpy as np
D,NG,S,Z,hrs=pickle.load(open('k/final.pkl','rb')); runs=lambda m:(lambda i:0 if len(i)==0 else 1+int((np.diff(i)>12).sum()))(np.where(m)[0])
SR=['hey natural','hey robot','hey MINE','other natural','other robot','okay MINE']; CC=['near','yell','yell+echo','talk far']
def rep(n,g): print('%-26s'%n,' | '.join(s+' '+'/'.join('%3d'%round(100*np.mean([g(x).any() for x in D[(s,c)]])) for c in CC) for s in SR),'| false/h %.2f noise %d alike %.1f%%'%(runs(g(S))/hrs,runs(g(Z)),100*np.mean([g(x).any() for _,x in NG])))
if __name__=='__main__':
    print('columns:',CC,'n',{s:len(D[(s,'near')]) for s in SR})
    for t in (.3,): rep('OLD hey > %s'%t,lambda x:x['old hey']>t)
    for k in ('new hey','new any'):
        for t in (-1,-.5,0,.5,1,2,3): rep('%s > %s'%(k,t),lambda x:x[k]>t)
