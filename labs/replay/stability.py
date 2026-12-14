"""The maximal interval of integer outcomes where the selected point forecast wins strictly."""
from pathlib import Path
import json

def certificate(selected:int,recent:int,fixed:int):
    if any(type(x)!=int for x in [selected,recent,fixed]):
        raise ValueError('Expected integer forecasts')
    lo=hi=None
    for b in (recent,fixed):
        if b==selected:
            return dict(empty=True,lo=None,hi=None)
        mid=selected+b
        if selected>b:
            bound=mid//2+1
            lo=max(lo,bound) if lo is not None else bound
        else:
            bound=(mid-1)//2
            hi=min(hi,bound) if hi is not None else bound
    return dict(empty=False,lo=lo,hi=hi)

def contains(c,y):
    return not c['empty'] and (c['lo'] is None or y>=c['lo']) and (c['hi'] is None or y<=c['hi'])

def study():
    data=json.loads(Path(__file__).with_name('payroll.json').read_bytes())
    cases=[]
    for m,t,y,third,later in data:
        if m<'1995-01' or third is None:continue
        past=[a for mm,tt,a,_,_ in data if tt<t and mm<m]
        b=past[-1]
        s=sum(past[-3:])//3
        f=sum(past[-12:])//12
        c=certificate(s,b,f)
        wins=[]
        for value in (y,third,later):
            exact=abs(s-value)<min(abs(b-value),abs(f-value))
            if contains(c,value)!=exact:raise ValueError(m)
            wins.append(exact)
        cases.append(dict(month=m,selected=s,recent=b,fixed=f,original=y,third=third,later=later,
                          bounds=c,win=wins[0],thirdWin=wins[1],laterWin=wins[2]))
    return cases

if __name__=='__main__':
    rows=study()
    Path('cases.json').write_text(json.dumps(rows,separators=(',',':')))
    for part in (rows,[r for r in rows if r['month']>='2020-01']):
        print(len(part),sum(r['win'] for r in part),sum(r['win']!=r['laterWin'] for r in part),sum(r['win']!=r['thirdWin'] for r in part))
    print(next(r for r in reversed(rows) if r['win']!=r['laterWin']))
