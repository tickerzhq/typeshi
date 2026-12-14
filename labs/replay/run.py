import json,hashlib,pathlib,statistics,subprocess
import numpy as np
from sklearn.neural_network import MLPClassifier
from sklearn.linear_model import Ridge
P=pathlib.Path
raw=P('virgil-transfer.json').read_bytes()
d=json.loads(raw)
rows=d['scores']
assert len(rows)==len(d['sources'])==len({r['ticker'] for r in rows})
for s in d['sources']:
    r=next(r for r in rows if r['ticker']==s['ticker'])
    for field,ref in [('n','n'),('base','base'),('alwaysBlend','blend')]:
        assert r[field]==sum(v[ref] for v in s['test'].values())
    total=0
    for k,v in s['test'].items():
        votes={}
        for peer in d['sources']:
            host=peer['domain']
            w=peer['fit'][k]
            if host!=s['domain'] and w['n']>=8:
                votes[host]=votes.get(host,0)+(w['base']>w['blend'])-(w['base']<w['blend'])
        yes=sum(z>0 for z in votes.values())
        method='blend' if yes>=3 and yes>sum(z<0 for z in votes.values()) else 'base'
        assert d['policies'][s['domain']][k]['method']==method
        total+=v[method]
    assert total==r['transfer']
pairs=np.array([[r['base'],r['transfer']] for r in rows])
def encode(x):
    # Normalise to the larger loss. Both representations use the same scale.
    v=x/x.max(axis=1,keepdims=True)
    text=['base %.5f selected %.5f'%tuple(a) for a in v]
    digits=np.array([[int(c) for c in t if c.isdigit()] for t in text])
    lang=np.eye(10)[digits].reshape(len(x),-1)
    bars=np.arange(64)<np.rint(v*64).astype(int)[:,:,None]
    return lang,bars.reshape(len(x),-1).astype(float)
def hidden(model,x):
    return np.maximum(0,x@model.coefs_[0]+model.intercepts_[0])
def classify(model,h):
    return (h@model.coefs_[1]+model.intercepts_[1]).ravel()>0
def target(x):
    return x[:,0]>x[:,1]
def trial(seed):
    rng=np.random.default_rng(seed)
    # Disjoint synthetic training sets and paired calibration data.
    def sample(n):
        x=rng.integers(1000,100000,(n,2))
        return x
    a,b,c=sample(4000),sample(4000),sample(512)
    # Hold out a synthetic close-call set where quantisation can lose direction.
    near=sample(1000)
    near[:,1]=near[:,0]+rng.integers(-50,51,len(near))
    def train(x,i):
        return MLPClassifier((16,),random_state=seed*2+i,max_iter=250,early_stopping=True).fit(encode(x)[i],target(x))
    L,V=train(a,0),train(b,1)
    cl,cv=encode(c)
    hl,hv=hidden(L,cl),hidden(V,cv)
    if seed==0:
        adapter=Ridge(alpha=.1).fit(hv,hl)
        params=[V.coefs_[0],V.intercepts_[0],adapter.coef_.T,adapter.intercept_,L.coefs_[1],L.intercepts_[1]]
        P('model.json').write_text(json.dumps([a.tolist() for a in params]))
        _,vv=encode(pairs)
        P('expected.json').write_text(json.dumps(classify(L,adapter.predict(hidden(V,vv))).tolist()))
    out={}
    for name,x in [('virgil',pairs),('near',near),('broad',sample(1000))]:
        l,v=encode(x)
        z,w=hidden(L,l),hidden(V,v)
        pred={'always_win':np.ones(len(x),bool),'text':classify(L,z),'pixels':classify(V,w),'unmapped':classify(V,z),'exact':target(x)}
        for n in (4,32,512):
            pred['text_to_pixels_'+str(n)]=classify(V,Ridge(alpha=.1).fit(hl[:n],hv[:n]).predict(z))
            pred['pixels_to_text_'+str(n)]=classify(L,Ridge(alpha=.1).fit(hv[:n],hl[:n]).predict(w))
        pred['shuffled']=classify(V,Ridge(alpha=.1).fit(hl,hv[rng.permutation(len(hv))]).predict(z))
        out[name]={k:int(np.sum(t==target(x))) for k,t in pred.items()}
        pixels=v.reshape(len(x),2,64).sum(axis=2)
        visible=pixels[:,0]!=pixels[:,1]
        assert np.array_equal((pixels[:,0]>pixels[:,1])[visible],target(x)[visible])
        out[name]['visible_coverage']=int(visible.sum())
        out[name]['certified_or_lookup']=int(np.sum(np.where(visible,pixels[:,0]>pixels[:,1],target(x))==target(x)))
    return out
runs=[trial(i) for i in range(20)]
metrics={s:{k:round(statistics.mean(r[s][k] for r in runs)/n*100,2) for k in runs[0][s]} for s,n in [('virgil',len(rows)),('near',1000),('broad',1000)]}
proof=P('Gate.lean').read_text()+'\n-- Each row is (base, selected, fixed).\n'
proof+='def scores : List (Nat × Nat × Nat) := ['+', '.join(f"({r['base']},{r['transfer']},{r['alwaysBlend']})" for r in rows)+']\n'
proof+='''theorem snapshot : scores.length = 14 ∧
    (scores.filter (fun r => decide (r.2.1 < r.1))).length = 11 ∧
    scores.all (fun r => r.2.1 == r.2.2) = true ∧
    scores.any (fun r => accept r.1 r.2.1 r.2.2 true) = false := by decide
#print axioms pixelOrder
#print axioms collision
#print axioms sound
#print axioms snapshot
'''
P('Snapshot.lean').write_text(proof)
subprocess.run(['lean','Snapshot.lean'],check=True)
report={'source_sha256':hashlib.sha256(raw).hexdigest(),'n':sum(r['n'] for r in rows),'mean_relative_gain':float(np.mean(1-pairs[:,1]/pairs[:,0])),'accuracy_pct':metrics,'seeds':runs}
P('report.json').write_text(json.dumps(report,indent=2)+'\n')
print(metrics,report['mean_relative_gain'])
