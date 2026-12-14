import asyncio,sys,json,itertools
from pathlib import Path
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client
from stability import certificate,contains,study
from agent import audit
async def check():
    async with stdio_client(StdioServerParameters(command=sys.executable,args=['server.py'])) as (read,write):
        async with ClientSession(read,write) as client:
            await client.initialize()
            assert len((await client.list_tools()).tools)==5
            async def call(tool,**args):
                result=await client.call_tool(tool,args)
                assert not result.isError,result.content
                return result.structuredContent
            source=Path('scores.csv').read_text()
            r=await call('virgil_sample')
            assert r==audit(source.encode())
            assert (await call('compare_losses',csv_text=source,receipt_json=r))['match']
            assert (await call('payroll_replay',month='2026-05'))['laterWin']
            assert not (await call('revision_range',selected=67000,recent=115000,fixed=70000,outcome=68500))['strict_win']
            for key in ('ipt','cpi','ruc'):
                record=await call('economic_replay',series=key,month='2026-05')
                assert record['changed']==(record['earliest_available_win']!=record['later_win'])
            print('MCP replay passed')
if __name__=='__main__':
    assert study()==json.loads(Path('cases.json').read_text())
    for s,b,f in itertools.product(range(-10,11),repeat=3):
        c=certificate(s,b,f)
        for y in range(-12,13):
            assert contains(c,y)==(abs(s-y)<min(abs(b-y),abs(f-y)))
    print('231525 comparisons passed')
    asyncio.run(check())
