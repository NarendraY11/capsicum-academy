"""Read-only local Home Assistant telemetry gateway for Capsicum Academy.
Run on the farm gateway computer, not Vercel. No pump/fan/valve commands.
HA_URL and HA_TOKEN come from your local environment; never commit them.
"""
import argparse
import datetime as dt
import html
import json
import math
import os
import pathlib
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer

METRICS = {"temperature": ("°C",-20,80), "humidity": ("%",0,100),
           "flow": ("L/h",0,1000000), "pressure": ("bar",0,30),
           "moisture": ("%",0,100), "ec": ("mS/cm",0,50),
           "ph": ("pH",0,14), "pump": ("state",0,1)}
def now():
    return dt.datetime.now(dt.timezone.utc).isoformat()
def validate_config(items):
    if not isinstance(items,list) or not 1 <= len(items) <= 50:
        raise ValueError("Configure 1–50 sensor entities")
    seen=set()
    for x in items:
        if (not isinstance(x,dict) or not re.fullmatch(r"(sensor|binary_sensor|switch)\.[a-z0-9_]+",str(x.get("id","")))
            or x["id"] in seen or x.get("metric") not in METRICS
            or not isinstance(x.get("zone"),str) or not 1<=len(x["zone"].strip())<=100):
            raise ValueError("Invalid or duplicate sensor configuration")
        unit,lo,hi=METRICS[x["metric"]]
        limits=x.get("limits")
        if limits is not None and (not isinstance(limits,list) or len(limits)!=2
            or any(type(v) not in (int,float) or not math.isfinite(v) for v in limits)
            or not lo<=limits[0]<=limits[1]<=hi):
            raise ValueError("Invalid configured inspection limits")
        stale=x.get("stale_seconds",300)
        if type(stale) is not int or not 30<=stale<=86400:
            raise ValueError("Invalid stale_seconds")
        seen.add(x["id"])
        if x["metric"]=="pump" and not x["id"].startswith(("binary_sensor.","switch.")):
            raise ValueError("Pump state must be a binary_sensor or switch read-only observation")
    return items

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def collect(items, base, token, opener):
    captured=now()
    rows=[]
    for x in items:
        unit,lo,hi=METRICS[x["metric"]]
        val=None
        stamp=captured
        try:
            url=base+"/api/states/"+urllib.parse.quote(x["id"],safe=".")
            req=urllib.request.Request(url,headers={"Authorization":"Bearer "+token,"Accept":"application/json"})
            with opener.open(req,timeout=4) as r:
                raw=json.loads(r.read(128000))
            if raw.get("entity_id")!=x["id"]:
                raise ValueError("Entity mismatch")
            stamp=raw.get("last_updated",captured)
            parsed=dt.datetime.fromisoformat(stamp.replace("Z","+00:00"))
            if parsed.tzinfo is None:
                raise ValueError("Missing timezone")
            if x["metric"]=="pump":
                val={"on":1,"off":0}.get(raw.get("state"))
            elif raw.get("attributes",{}).get("unit_of_measurement")==unit:
                candidate=float(raw["state"])
                if math.isfinite(candidate) and lo<=candidate<=hi:
                    val=candidate
        except (OSError,ValueError,KeyError,TypeError,AttributeError):
            val=None
            stamp=captured
        rows.append({"id":x["id"],"zone":x["zone"],"metric":x["metric"],"unit":unit,"value":val,"at":stamp})
    return {"schema":"capsicum-telemetry-v1","source":"home-assistant","capturedAt":captured,"readings":rows}

def status(row, stale=300, limits=None):
    if row["value"] is None:
        return "UNAVAILABLE"
    age=(dt.datetime.now(dt.timezone.utc)-dt.datetime.fromisoformat(row["at"].replace("Z","+00:00"))).total_seconds()
    if age < -120:
        return "CLOCK MISMATCH"
    if age>stale:return "STALE"
    if limits is not None:
        if row["value"]<limits[0]:return "BELOW CONFIGURED LIMIT"
        if row["value"]>limits[1]:return "ABOVE CONFIGURED LIMIT"
    return "RECEIVED"

def dashboard(snapshot, items=()):
    config={x['id']:x for x in items}
    def state(x):
        c=config.get(x.get('id'),{})
        return status(x,c.get('stale_seconds',300),c.get('limits'))
    flags=sum(state(x)!='RECEIVED' for x in snapshot['readings'])
    def cell(s): return html.escape(str(s))
    rows="".join("<tr>"+"".join("<td>"+cell(v)+"</td>" for v in (x["zone"],x["metric"],"—" if x["value"] is None else x["value"],x["unit"],x["at"],state(x)))+"</tr>" for x in snapshot["readings"])
    return ("<!doctype html><html lang='en'><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><meta http-equiv='refresh' content='30'><title>Capsicum local telemetry</title>"
    "<style>body{font:16px system-ui;background:#eef4ec;color:#203d35;margin:18px}table{border-collapse:collapse;background:white}td,th{padding:12px;border:1px solid #ccd8cf}a{color:#285d48}.scroll{overflow:auto}</style>"
    "<h1>Capsicum local sensor dashboard</h1><p>Read-only Home Assistant snapshots; automatic page refresh every 30 seconds. Received does not mean calibrated or safe. Local hardware alarms and safety interlocks remain independent.</p>"
    "<p>Inspection flags: "+cell(flags)+" / "+cell(len(snapshot["readings"]))+" (not safety alarms; only while this page refreshes).</p><p>Collected "+cell(snapshot["capturedAt"])+"</p><p><a href='/snapshot.json' download='capsicum-telemetry.json'>Download JSON for Capsicum Academy</a></p><div class='scroll'><table><thead><tr><th>Zone</th><th>Metric</th><th>Value</th><th>Unit</th><th>Sensor update</th><th>Status</th></tr></thead><tbody>"+rows+"</tbody></table></div></html>").encode()

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--config",type=pathlib.Path,required=True)
    p.add_argument("--port",type=int,default=8765)
    p.add_argument("--once",type=pathlib.Path,help="Write one snapshot to a NEW file then exit")
    a=p.parse_args()
    items=validate_config(json.loads(a.config.read_text(encoding="utf-8")))
    base=os.environ.get("HA_URL","").rstrip("/")
    token=os.environ.get("HA_TOKEN","")
    u=urllib.parse.urlparse(base)
    if u.scheme not in ("http","https") or not u.hostname or u.username or u.password or u.path or u.query or u.fragment or not token:
        p.error("Set HA_URL to the exact local HA origin and HA_TOKEN in local environment")
    if u.scheme!="https" and u.hostname not in ("localhost","127.0.0.1","::1"):
        p.error("Use HTTPS to a remote HA gateway; HTTP permitted only on localhost")
    opener=urllib.request.build_opener(NoRedirect(),urllib.request.ProxyHandler({}))
    if a.once:
        with a.once.open("x",encoding="utf-8") as f:
            json.dump(collect(items,base,token,opener),f,indent=2,ensure_ascii=False)
        return
    cached=None
    collected=0
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            nonlocal cached,collected
            if self.headers.get("Host") not in (f"127.0.0.1:{a.port}",f"localhost:{a.port}"):
                self.send_error(403);return
            if self.path not in ("/","/snapshot.json"):
                self.send_error(404);return
            if cached is None or time.monotonic()-collected>=30:
                cached=collect(items,base,token,opener);collected=time.monotonic()
            data=dashboard(cached,items) if self.path=="/" else json.dumps(cached,ensure_ascii=False).encode()
            self.send_response(200)
            self.send_header("Content-Type","text/html; charset=utf-8" if self.path=="/" else "application/json; charset=utf-8")
            self.send_header("Cache-Control","no-store")
            self.send_header("X-Content-Type-Options","nosniff")
            self.send_header("Content-Security-Policy","default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'")
            self.send_header("Content-Length",str(len(data)))
            self.end_headers();self.wfile.write(data)
    if not 1024<=a.port<=65535:
        p.error("Choose port 1024–65535")
    print(f"Local dashboard: http://127.0.0.1:{a.port} (do not expose this port)")
    HTTPServer(("127.0.0.1",a.port),Handler).serve_forever()

if __name__=="__main__":
    main()
