"""The only current-outcome interface available to a search strategy is ask."""
from replay import root,inputs,json
from collections import Counter,defaultdict
from itertools import groupby
from bisect import bisect_left
from itertools import accumulate

def binary(ask,lo=0,hi=255):
    while lo<hi:
        mid=(lo+hi+1)//2
        if ask(mid): lo=mid
        else: hi=mid-1
    return lo

def gallop(ask,start):
    # The domain guarantees zero passes. 256 is a failing sentinel.
    step=1
    if start==0 or ask(start):
        lo=start
        while start+step<256 and ask(start+step):
            lo=start+step
            step*=2
        return binary(ask,lo,min(255,start+step-1))
    hi=start-1
    while start-step>0 and not ask(start-step):
        hi=start-step-1
        step*=2
    return binary(ask,max(0,start-step),hi)

def weighted(ask,start,history,limit=9):
    # Each child must fit the remaining depth, even under a bad prediction.
    weights=[1/(1+abs(i-start))**2 for i in range(256)]
    norm=sum(weights)
    prefix=list(accumulate((w/norm+history[i-start] for i,w in enumerate(weights)),initial=0))
    lo,hi=0,255
    while lo<hi:
        limit-=1
        cap=2**limit
        left,right=max(lo+1,hi+1-cap),min(hi,lo+cap)
        target=(prefix[lo]+prefix[hi+1])/2
        j=bisect_left(prefix,target,left,right)
        split=min([j,max(left,j-1)],key=lambda i:abs(prefix[i]-target))
        if ask(split): lo=split
        else: hi=split-1
    return lo

def run(fn,answer,*args):
    trace=[]
    def ask(x):
        assert 0<=x<256
        trace.append(x)
        return x<=answer
    assert fn(ask,*args)==answer
    return trace

def score():
    models={m:iter(map(json.loads,(root/(m+'.jsonl')).read_text().splitlines())) for m in ['Qwen','Smol']}
    hist=defaultdict(Counter)
    for (domain,date),batch in groupby(inputs(),lambda r:(r['domain'],r['date'])):
        changes=[]
        for row in batch:
            answer,old=row['answer'],row['previous']
            guesses={'Previous':old}
            traces={'Binary':run(binary,answer),'Previous':run(gallop,answer,old),
                'Fixed':run(weighted,answer,old,Counter()),'Learned':run(weighted,answer,old,hist[domain])}
            for model,records in models.items():
                for suffix in ['',' + history']:
                    rec=next(records)
                    assert rec['prompt']==row['task']+(f' The previous result was {old}. It may have changed.' if suffix else '')+' Reply with three digits from 000 to 255 only.'
                    key=model+suffix
                    guesses[key]=int(rec['result'])
                    traces[key]=run(gallop,answer,guesses[key])
            yield dict(**row,guesses=guesses,traces=traces)
            changes.append(answer-old)
        hist[domain].update(changes)
    assert all(next(records,None) is None for records in models.values())

if __name__=='__main__':
    data=list(score())
    print(json.dumps(data,separators=(',',':')))
