"""Explicit local-only FMI public-data capture; no database access. Resume validated chunks."""
import argparse, calendar, datetime as dt, gzip, hashlib, json, math, pathlib, time, urllib.parse, urllib.request, xml.etree.ElementTree as E
PARAMS = ["tday", "tmin", "tmax", "rrday", "snow"]
NS = {"g":"http://www.opengis.net/gml/3.2", "t":"http://xml.fmi.fi/namespace/om/atmosphericfeatures/1.1", "s":"http://www.opengis.net/swe/2.0", "c":"http://www.opengis.net/gmlcov/1.0"}
def parse(body, start, end):
    if len(body)>4000000 or b"<!DOCTYPE" in body.upper() or b"<!ENTITY" in body.upper(): raise ValueError("unsafe XML")
    root=E.fromstring(body)
    if root.tag != "{http://www.opengis.net/wfs/2.0}FeatureCollection" or root.get("numberMatched") != root.get("numberReturned"): raise ValueError("partial response")
    fields=[e.get("name") for e in root.findall(".//s:field",NS)]
    if fields != PARAMS: raise ValueError("field contract")
    coords={e.get("{http://www.opengis.net/gml/3.2}id"):list(map(float,e.find("g:pos",NS).text.split())) for e in root.findall(".//g:Point",NS)}
    stations=[]; lookup={}
    for e in root.findall(".//t:Location",NS):
        sid=e.find("g:identifier",NS).text
        name=next(n.text for n in e.findall("g:name",NS) if n.get("codeSpace","").endswith("/name"))
        ref=e.find("t:representativePoint",NS).get("{http://www.w3.org/1999/xlink}href")[1:]
        lat,lon=coords[ref]
        region=e.find("t:region",NS)
        station={"id":sid,"name":name,"region":region.text if region is not None else "","latitude":lat,"longitude":lon}
        key=(lat,lon)
        if key in lookup: raise ValueError("ambiguous colocated stations")
        lookup[key]=sid;stations.append(station)
    pos=root.find(".//{http://www.opengis.net/gml/3.3/rgrid}positions")
    if pos is None: pos=next(e for e in root.iter() if e.tag.endswith("}positions"))
    positions=[x.split() for x in pos.text.splitlines() if x.strip()]
    values=[x.split() for x in next(e for e in root.iter() if e.tag.endswith("}doubleOrNilReasonTupleList")).text.splitlines() if x.strip()]
    if len(positions)!=len(values) or len(values)>40000: raise ValueError("row contract")
    rows=[];seen=set()
    for point,vs in zip(positions,values):
        if len(point)!=3 or len(vs)!=5: raise ValueError("dimension contract")
        lat,lon,epoch=map(float,point);date=dt.datetime.fromtimestamp(epoch,dt.timezone.utc).date().isoformat();sid=lookup[(lat,lon)]
        if not start<=date<=end or (sid,date) in seen: raise ValueError("date/duplicate")
        seen.add((sid,date)); nums=[None if v=="NaN" else float(v) for v in vs]
        for i,v in enumerate(nums):
            if v is not None and (not math.isfinite(v) or not ((-100<=v<=65) if i<3 else (v == -1 or 0<=v<=2000))): raise ValueError("range")
        rows.append([sid,date,*nums])
    if not rows: raise ValueError("empty chunk")
    return {"start":start,"end":end,"stations":stations,"rows":rows,"sha256":hashlib.sha256(body).hexdigest(),"retrieved":dt.datetime.now(dt.timezone.utc).isoformat()}
def main():
    ap=argparse.ArgumentParser();ap.add_argument("--live",action="store_true");ap.add_argument("--start-year",type=int,choices=[2024,2025],default=2025);args=ap.parse_args()
    if not args.live: raise SystemExit("Explicit --live required; public requests, local artifacts only")
    out=pathlib.Path("artifacts/fmi-history");out.mkdir(parents=True,exist_ok=True)
    yesterday=dt.datetime.now(dt.timezone.utc).date()-dt.timedelta(days=1)
    end=min(yesterday,dt.date(2026,12,31)); cursor=dt.date(args.start_year,1,1); chunks=[];requests=0
    while cursor<=end:
        last=min(dt.date(cursor.year,cursor.month,calendar.monthrange(cursor.year,cursor.month)[1]),end)
        target=out/(cursor.isoformat()+"_"+last.isoformat()+".json.gz")
        if target.exists():
            item=json.loads(gzip.decompress(target.read_bytes()))
            if item["start"]!=cursor.isoformat() or item["end"]!=last.isoformat(): raise ValueError("checkpoint mismatch")
        else:
            q={"service":"WFS","version":"2.0.0","request":"getFeature","storedquery_id":"fmi::observations::weather::daily::multipointcoverage","bbox":"19,59,32,71","starttime":cursor.isoformat()+"T00:00:00Z","endtime":last.isoformat()+"T23:59:59Z","parameters":",".join(PARAMS)}
            requests+=1
            if requests>36: raise ValueError("request budget")
            with urllib.request.urlopen("https://opendata.fmi.fi/wfs?"+urllib.parse.urlencode(q),timeout=45) as response: body=response.read(4000001)
            item=parse(body,cursor.isoformat(),last.isoformat())
            tmp=target.with_suffix(".tmp");tmp.write_bytes(gzip.compress(json.dumps(item,ensure_ascii=False,separators=(",",":")).encode()));tmp.replace(target)
            time.sleep(1)
        chunks.append(target.name);print(item["start"],item["end"],len(item["stations"]),len(item["rows"]),flush=True)
        cursor=last+dt.timedelta(days=1)
    manifest={"version":1,"start":f"{args.start_year}-01-01","end":end.isoformat(),"chunks":chunks,"parameters":PARAMS,"source":"FMI daily observations; CC BY 4.0","scope":"FMI stations returned within Finland bounding box; not municipality averages"}
    temp=out/"manifest.tmp";temp.write_text(json.dumps(manifest,indent=2));temp.replace(out/"manifest.json")
if __name__=="__main__":main()
