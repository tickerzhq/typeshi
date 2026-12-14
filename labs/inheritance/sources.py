"""Select archived public observations. No host zone fallbacks."""
import urllib.request as web, zipfile,io,datetime as dt,json,csv,hashlib,zoneinfo
from decimal import Decimal
def fetch(url):
    return web.urlopen(url,timeout=40).read()
def observations():
    zones='America/New_York America/Mexico_City America/Asuncion America/Santiago America/Sao_Paulo Europe/London Europe/Paris Africa/Cairo Asia/Almaty Asia/Tokyo Asia/Kolkata Australia/Sydney'.split()
    meeting=dt.datetime(2026,1,15,12,tzinfo=dt.timezone.utc)
    for v in '2022.1 2022.7 2023.3 2024.1 2024.2 2025.2 2025.3'.split():
        info=json.loads(fetch(f'https://pypi.org/pypi/tzdata/{v}/json'))
        file=next(f for f in info['urls'] if f['filename'].endswith('.whl'))
        data=fetch(file['url'])
        assert hashlib.sha256(data).hexdigest()==file['digests']['sha256']
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            for zone in zones:
                tz=zoneinfo.ZoneInfo.from_file(io.BytesIO(z.read('tzdata/zoneinfo/'+zone)))
                yield ['Meeting',v,zone,int(meeting.astimezone(tz).utcoffset().total_seconds()/60)]
    data=fetch('https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.zip')
    rows=list(csv.DictReader(io.StringIO(zipfile.ZipFile(io.BytesIO(data)).read('eurofxref-hist.csv').decode())))
    for year,month in [(2025,m) for m in range(1,13)]+[(2026,m) for m in range(1,7)]:
        row=min((r for r in rows if r['Date'].startswith(f"{year}-{month:02}-")),key=lambda r:r['Date'])
        for currency in 'USD GBP JPY CHF CAD AUD CNY INR BRL TRY MXN ZAR'.split():
            yield ['Budget',row['Date'],currency,row[currency]]
if __name__=='__main__':
    print(json.dumps(list(observations()),indent=1))
