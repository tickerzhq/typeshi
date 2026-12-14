from pathlib import Path
import json
for key in ['cpi','ruc']:
    cases=json.loads(Path('external.json').read_text())[key]['cases']
    rows=[dict(zip(['original','later','selected','recent','fixed'],vals),win=a,laterWin=b) for vals,(_,a,b) in zip(json.loads(Path(key+'-proof.json').read_text()),cases,strict=True)]
    counts=tuple(sum(z) for z in zip(*[(a,b,a!=b) for _,a,b in cases]))
    src=Path('prove.py').read_text().replace('rows=study()','').replace('(111,108,93)',str(counts)).replace('Payroll.lean',key+'.lean')
    exec(compile(src,'prove.py','exec'))
