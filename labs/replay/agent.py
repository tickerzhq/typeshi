"""Independent replay of the CSV arithmetic. Exit 0 on agreement, 1 on mismatch, 2 on invalid input."""
import argparse,hashlib,json,re,sys
from pathlib import Path

def audit(raw):
    lines=raw.decode().strip().splitlines()
    if not 2<=len(lines)<=501 or lines[0]!='ticker,n,base,transfer,alwaysBlend':
        raise ValueError('Invalid CSV header or row count')
    seen=set()
    results=[]
    for i,line in enumerate(lines[1:],2):
        ticker,*tail=line.split(',')
        if (not re.fullmatch('[A-Z][A-Z0-9_.-]{0,30}',ticker) or ticker in seen
            or len(tail)!=4 or any(not re.fullmatch('0|[1-9][0-9]{0,11}',t) for t in tail)
            or tail[0]=='0'):
            raise ValueError(f'Invalid row {i}')
        seen.add(ticker)
        n,b,s,f=map(int,tail)
        from fractions import Fraction
        bars=[round(Fraction(64*v,max(1,b,s))) for v in [b,s]]
        results.append(dict(ticker=ticker,n=n,base=b,transfer=s,alwaysBlend=f,bars=bars,
                         lookup=bars[0]==bars[1],wins=s<b,**{'pass':s<min(b,f)}))
    return dict(schema='tickerz/comparison/1',rule='strict-loss-v1',source=hashlib.sha256(raw).hexdigest(),results=results)

def canonical(d):
    return json.dumps(d,sort_keys=True,allow_nan=False)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('source',type=Path)
    p.add_argument('receipt',nargs='?',type=Path)
    p.add_argument('--require-all',action='store_true',help='Exit 3 if any candidate fails either comparison')
    args=p.parse_args()
    try:
        result=audit(args.source.read_bytes())
        if args.receipt:
            if canonical(result)!=canonical(json.loads(args.receipt.read_bytes())):
                sys.exit('Mismatch')
            print('Replay matched',file=sys.stderr)
        else:
            print(json.dumps(result,indent=2))
        if args.require_all and not all(r['pass'] for r in result['results']):
            sys.exit(3)
    except (ValueError,OSError,RecursionError) as exc:
        p.error(str(exc))
