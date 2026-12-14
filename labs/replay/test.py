from playwright.sync_api import sync_playwright
import json, subprocess, pathlib, threading, http.server, tempfile, os
from agent import audit
P=pathlib.Path
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),http.server.SimpleHTTPRequestHandler)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as w, tempfile.TemporaryDirectory() as tmp:
    b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width in (390,1440):
        p=b.new_page(viewport=dict(width=width,height=915))
        errors=[]
        p.on('pageerror',lambda exc: errors.append(str(exc)))
        p.goto(f'http://127.0.0.1:{server.server_port}/Virgil.html')
        p.wait_for_selector('#rows tr',timeout=4000)
        assert p.evaluate('receipt.results.map(r=>infer(r.bars).prediction)')==json.loads(P('expected.json').read_text())
        assert p.evaluate('receipt')==audit(P('scores.csv').read_bytes())
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        for f,n in [('lookup',2),('diff',2),('pass',0),('all',14)]:
            p.select_option('#filter',f)
            assert p.locator('#rows tr').count()==n
        p.locator('tbody button').nth(8).click()
        assert p.inner_text('#title')=='HCDRO'
        p.select_option('#pick','BPAA')
        def export(id):
            with p.expect_download() as dl:p.click('#'+id)
            path=P(tmp)/dl.value.suggested_filename
            dl.value.save_as(str(path))
            return path
        src,rec,proof=map(export,('source','save','proof'))
        subprocess.run(['python','agent.py',src,rec],check=True)
        subprocess.run(['lean',proof],check=True)
        p.set_input_files('#json',str(rec))
        p.wait_for_selector('text=Replay matched.',timeout=2000)
        d=json.loads(rec.read_text())
        d['results'][0]['pass']=True
        rec.write_text(json.dumps(d))
        p.set_input_files('#json',str(rec))
        p.wait_for_selector('text=Mismatch.',timeout=2000)
        assert subprocess.run(['python','agent.py',src,rec]).returncode==1
        src.write_text('ticker,n,base,transfer,alwaysBlend\nPASS,3,120,10,30\n')
        p.set_input_files('#csv',str(src));p.wait_for_selector('text=Pass both controls',timeout=2000)
        assert p.evaluate('receipt')==audit(src.read_bytes())
        src.write_text(src.read_text()+'PASS,4,1,1,1\n')
        p.set_input_files('#csv',str(src));p.wait_for_selector('text=CSV rejected.',timeout=2000)
        p.click('#reset')
        p.wait_for_selector('text=Virgil data restored.',timeout=2000)
        p.click('#revTab')
        assert p.inner_text('#flipTitle').startswith('93 ')
        assert p.inner_text('#bound')=='≤ 68,499'
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        p.fill('#actual','68500')
        assert p.inner_text('#whatif').startswith('Loss')
        p.fill('#actual','68499')
        assert p.inner_text('#whatif').startswith('Win')
        p.select_option('#months','1995-01')
        assert p.inner_text('#period')=='1995-01'
        p.locator('#matrix button').last.click()
        assert p.inner_text('#period')=='2026-08'
        assert len(json.loads(export('exportCases').read_text()))==380
        subprocess.run(['lean',export('theorem')],check=True)
        p.click('#checkTab')
        p.click("#externalTab")
        assert p.locator("#reversals tr").count()==34
        p.select_option("#series","ruc")
        assert p.locator("#reversals tr").count()==18
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        p.select_option('#series','ipt')
        assert p.locator('#reversals tr').count()==78
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert not errors,errors
        print(width,'passed')
        p.close()
    b.close()
server.shutdown()
