"""Freeze 380 observations into Lean and verify aggregate reversals on the supplied integer forecasts."""
from pathlib import Path
from stability import study
import subprocess
def generate(rows,filename,counts):

    text=Path('Stability.lean').read_text()+'''
def better (y s b f : Int) : Bool :=
  decide ((if y ≥ s then y-s else s-y) <
    min (if y ≥ b then y-b else b-y) (if y ≥ f then y-f else f-y))
def tally (y z s b f : Int) : Nat × Nat × Nat :=
  let a := better y s b f
  let c := better z s b f
  (a.toNat, c.toNat, (a != c).toNat)
def plus3 (a b : Nat × Nat × Nat) : Nat × Nat × Nat :=
  (a.1+b.1, a.2.1+b.2.1, a.2.2+b.2.2)
'''
    names=[]
    for i in range(0,len(rows),10):
        name=f'batch{i//10}'
        names.append(name)
        terms=['tally '+' '.join(f"({r[k]})" for k in ['original','later','selected','recent','fixed']) for r in rows[i:i+10]]
        text+=f'def {name} := ['+', '.join(terms)+'].foldl plus3 (0,0,0)\n'
        a,b,c=[sum(int(t) for t in col) for col in zip(*[(r['win'],r['laterWin'],r['win']!=r['laterWin']) for r in rows[i:i+10]])]
        text+=f'theorem check{name} : {name} = ({a},{b},{c}) := by decide\n'
    text+='set_option maxRecDepth 4096\nset_option maxHeartbeats 4000000\n'
    text+='theorem replay : ['+', '.join(names)+'].foldl plus3 (0,0,0) = COUNTS := by\n'
    text+='  rw ['+', '.join('check'+n for n in names)+']\n  decide\n#print axioms replay\n'
    Path(filename).write_text(text.replace('COUNTS',str(counts)))
    subprocess.run(['lean',filename],check=True)

if __name__=='__main__':
    generate(study(),'Payroll.lean',(111,108,93))
