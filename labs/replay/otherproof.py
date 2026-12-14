from pathlib import Path
import json
from prove import generate
for key in ['cpi','ruc','ipt']:
    cases=json.loads(Path('external.json').read_text())[key]['cases']
    rows=[dict(zip(['original','later','selected','recent','fixed'],vals),win=a,laterWin=b) for vals,(_,a,b) in zip(json.loads(Path(key+'-proof.json').read_text()),cases,strict=True)]
    counts=tuple(sum(z) for z in zip(*[(a,b,a!=b) for _,a,b in cases]))
    generate(rows,key+'.lean',counts)
