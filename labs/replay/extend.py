"""python extend.py /directory/containing/ruc.xlsx/cpi.xlsx/ipt.xlsx
Use the vintage files from the three source pages below.
Requires openpyxl. Only derived comparison outcomes go into the public study.
"""
import sys,hashlib,json,re
from decimal import Decimal,ROUND_HALF_UP
from pathlib import Path
import openpyxl.reader.excel as rx
from stability import certificate,contains
rx.ExcelReader.read_properties=lambda self:None # invalid date in workbook document metadata

def process(key):
    file=Path(sys.argv[1])/(key+'.xlsx')
    wb=rx.load_workbook(file,read_only=True,data_only=True)
    rows=iter(wb.worksheets[0].values)
    header=next(rows)
    monthly=key=="ipt"
    pattern=r"\d\dM[0-9]{1,2}" if monthly else r"\d\dQ[1-4]"
    cols=[i for i,h in enumerate(header) if re.fullmatch(key.upper()+pattern,str(h))]
    end=cols.index(header.index(key.upper()+('26M11' if monthly else '26Q4')))
    cols=cols[:end+1]
    history=[]
    previous={}
    for row in rows:
        y,m=map(int,row[0].split(':'))
        month=f'{y:04}-{m:02}'
        current={i:Decimal(str(row[i])) for i in cols if isinstance(row[i],(int,float))}
        if key in ('cpi','ipt'):
            vals={i:(v/previous[i]-1)*10000 for i,v in current.items() if i in previous}
        else:
            vals={i:v*10 for i,v in current.items()}
        previous=current
        if not vals or cols[-1] not in vals:continue
        first=min(vals)
        rounded=lambda v:int(v.quantize(Decimal('1'),rounding=ROUND_HALF_UP))
        history.append((month,first,rounded(vals[first]),rounded(vals[cols[-1]])))
    cases=[];proof=[]
    for month,v,a,z in history:
        if month<'1995-01' or month>'2026-08':continue
        past=[x for mm,t,x,_ in history if mm<month and t<v]
        if len(past)<12:continue
        s,b,f=sum(past[-3:])//3,past[-1],sum(past[-12:])//12
        limits=certificate(s,b,f)
        wins=[abs(k-s)<min(abs(k-b),abs(k-f)) for k in (a,z)]
        if wins!=[contains(limits,k) for k in (a,z)]:raise ValueError(month)
        cases.append([month,*wins])
        proof.append([a,z,s,b,f])
    assert len(set(x[0] for x in cases))==len(cases)
    print(key,len(cases),cases[0],cases[-1],sum(x for _,x,y in cases),sum(y for _,x,y in cases),sum(x!=y for _,x,y in cases))
    Path(key+'-proof.json').write_text(json.dumps(proof))
    return dict(source='https://www.philadelphiafed.org/surveys-and-data/real-time-data-research/'+key,
                file=key+('MvMd.xlsx' if monthly else 'QvMd.xlsx'),sha256=hashlib.sha256(file.read_bytes()).hexdigest(),
                vintage=header[cols[-1]],cases=cases)

if __name__=='__main__':
    Path('external.json').write_text(json.dumps({k:process(k) for k in ['ruc','cpi','ipt']},separators=(',',':')))
