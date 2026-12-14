"""Minimize expected remaining probes among alphabetic trees of depth <= 10."""
import numpy as np
from score import inputs,Counter,run,weighted,binary,gallop,json
from functools import lru_cache
train=Counter(r['answer']-r['previous'] for r in inputs() if r['domain']=='Budget')
@lru_cache(maxsize=96)
def tree(old,learn):
    i=np.arange(256)
    w=1/(1+abs(i-old))**2
    w=w/w.sum()
    if learn:
        w+=np.array([train[int(x)-old] for x in i])
    prefix=np.r_[0,w.cumsum()]
    # intervals [a,b), singleton leaves cost zero
    cost=np.full((257,257),np.inf)
    decisions=[]
    for depth in range(1,11):
        cost[i,i+1]=0
        nxt=np.full_like(cost,np.inf)
        cuts=np.zeros_like(cost,dtype=np.int16)
        cap=2**(depth-1)
        for a in range(255):
            b=np.arange(a+2,min(256,a+2*cap)+1)
            k=np.arange(a+1,min(255,a+cap)+1)
            sums=cost[a,k,None]+cost[k[:,None],b]
            idx=sums.argmin(axis=0)
            cuts[a,b]=k[idx]
            nxt[a,b]=prefix[b]-prefix[a]+sums[idx,np.arange(len(b))]
        decisions.append(cuts)
        cost=nxt
    assert np.isfinite(cost[0,256])
    return decisions
def optimized(ask,old,learn):
    lo,hi=0,256
    for cuts in reversed(tree(old,learn)):
        if hi-lo==1: break
        x=int(cuts[lo,hi])
        assert lo<x<hi
        if ask(x): lo=x
        else: hi=x
    assert hi==lo+1
    return lo
def evaluate():
    for row in inputs(True):
        if row['domain']!='Budget' or row['date']<'2025-08': continue
        a,o=row['answer'],row['previous']
        traces={'Binary':run(binary,a),'Previous':run(gallop,a,o),
                'Fixed':run(weighted,a,o,Counter()),'Learned':run(weighted,a,o,train),
                'Fixed tree':run(optimized,a,o,False),'Fitted tree':run(optimized,a,o,True)}
        yield dict(row,domain='Holdout',guesses={'Previous':o},traces=traces)
if __name__=='__main__':
    data=list(evaluate())
    print(json.dumps(data,separators=(',',':')))
