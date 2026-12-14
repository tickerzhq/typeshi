"""Local stdio tools. No filesystem paths accepted from callers."""
from mcp.server.fastmcp import FastMCP
from pydantic import StrictInt
from stability import certificate,contains,study
from agent import audit,canonical
from pathlib import Path
import json
app=FastMCP('Tickerz Virgil')
@app.tool()
def compare_losses(csv_text:str,receipt_json:dict[str,object]|None=None)->dict[str,object]:
    """Check matched losses from ticker,n,base,transfer,alwaysBlend CSV. Optionally replay a receipt."""
    if len(csv_text)>1000000 or (receipt_json and len(canonical(receipt_json))>1000000):
        raise ValueError('File too large')
    receipt=audit(csv_text.encode())
    return dict(receipt=receipt,match=None if receipt_json is None else canonical(receipt)==canonical(receipt_json))
@app.tool()
def revision_range(selected:StrictInt,recent:StrictInt,fixed:StrictInt,outcome:StrictInt)->dict[str,object]:
    """Inclusive whole-number outcome interval where selected beats both on absolute error. Null bounds are open-ended unless empty."""
    c=certificate(selected,recent,fixed)
    return dict(interval=c,strict_win=contains(c,outcome))
@app.tool()
def payroll_replay(month:str)->dict[str,object]:
    """Reconstruct the original, third and December 2026 snapshot judgments for a YYYY-MM payroll month."""
    for row in study():
        if row['month']==month:return row
    raise ValueError('Reference month must be 1995-01 through 2026-08')
@app.tool()
def virgil_sample()->dict[str,object]:
    """Recalculate Virgil's archived September through November 2026 comparison from bundled totals."""
    return audit(Path(__file__).with_name('scores.csv').read_bytes())
@app.tool()
def economic_replay(series:str,month:str)->dict[str,object]:
    """Look up a CPI (cpi), unemployment (ruc) or industrial production (ipt) decision by YYYY-MM."""
    data=json.loads(Path(__file__).with_name('external.json').read_text())
    if series not in data: raise ValueError('Expected cpi, ruc or ipt')
    src=data[series]
    for date,early,late in src['cases']:
        if date==month:
            return dict(series=series,month=date,earliest_available_win=early,later_win=late,
                        changed=early!=late,vintage=src['vintage'],source=src['source'],sha256=src['sha256'])
    raise ValueError('Month outside comparable data')
if __name__=='__main__':app.run(transport='stdio')
