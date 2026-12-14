import json,urllib.request,concurrent.futures,sys
from decimal import Decimal
from pathlib import Path
root=Path(__file__).parent
def inputs(extended=False):
    base={}
    last={}
    for domain,date,name,value in json.loads((root/'observations.json').read_text()):
        if not extended and domain=='Budget' and date>='2025-08': continue
        initial=base.setdefault(name,value)
        if domain=='Meeting':
            task=f'The UTC offset in {name} is {value} minutes. Find the last ten-minute UTC slot from midnight that is no later than 18:00 local. Calculate floor((1080 - ({value}))/10).'
            answer=(1080-value)//10
        else:
            task=f'One euro buys {value} {name} today and bought {initial} initially. Find how many whole units of the initial basket 100 euros buys. Calculate floor(100 * {value} / {initial}).'
            answer=int(100*Decimal(value)//Decimal(initial))
        assert 0<=answer<=255
        if name in last:
            yield dict(domain=domain,date=date,name=name,previous=last[name],answer=answer,task=task)
        last[name]=answer
def infer(config):
    model,port=config
    with (root/(model+'.jsonl')).open('w') as out:
        for row in inputs():
            for hint in [False,True]:
                prompt=row['task']
                if hint: prompt+=f" The previous result was {row['previous']}. It may have changed."
                prompt+=' Reply with three digits from 000 to 255 only.'
                params=dict(messages=[dict(role='user',content=prompt)],max_tokens=4,temperature=0,seed=17,grammar='root ::= [01] [0-9] [0-9] | "2" [0-4] [0-9] | "25" [0-5]')
                req=urllib.request.Request(f'http://127.0.0.1:{port}/v1/chat/completions',json.dumps(params).encode(),{'Content-Type':'application/json'})
                data=json.load(urllib.request.urlopen(req,timeout=90))
                result=data['choices'][0]['message']['content']
                assert len(result)==3 and 0<=int(result)<=255
                print(json.dumps(dict(prompt=prompt,result=result,usage=data['usage'])),file=out,flush=True)
if __name__=='__main__':
    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        list(pool.map(infer,[('Qwen',8731),('Smol',8732)]))
