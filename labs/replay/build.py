import json,pathlib
P=pathlib.Path
def read(name):return P(name).read_text()
fields='ticker,n,base,transfer,alwaysBlend'
data=json.loads(read('virgil-transfer.json'))
csv=fields+'\n'+''.join(','.join(str(row[k]) for k in fields.split(','))+'\n' for row in data['scores'])
P('scores.csv').write_text(csv)
payload='const weights='+read('model.json')+',gateLean='+json.dumps(read('Gate.lean'))+',sample='+json.dumps(csv)+';\n'
payload+='const cases='+read('cases.json')+',stabilityLean='+json.dumps(read('Payroll.lean'))+';\n'
script=payload+read('gate.js')+read('core.js')
P('Virgil.html').write_text(read('page.html').replace('<!--REV-->',read('revisions.html')).replace('/*APP*/',script+read('ui.js')+read('revisions.js')))
code=read('stability.py').split('def study')[0]+read('extend.py').replace('from stability import certificate,contains','')
P('virgil-reproduce.txt').write_text('# Save as reproduce.py. Install openpyxl. Run python reproduce.py DIR with ruc.xlsx, cpi.xlsx and ipt.xlsx in DIR.\n'+code)
extra='const externalStudy='+read('external.json')+',ruleProof='+json.dumps(read('Stability.lean'))+';\n'
page=read('Virgil.html').replace('</main>',read('external.html')+'</main>').replace('</script>',extra+read('external.js')+'</script>')
P('Virgil.html').write_text(page)
