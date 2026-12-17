"""Read-only acceptance of the exact R1 package, with synthetic guest account response."""
import functools, http.server, threading, pathlib, json, hashlib
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/'viewport-evidence'
OUT.mkdir(exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'exact/release-online/public')))
thread=threading.Thread(target=server.serve_forever,daemon=True)
thread.start()
origin=f'http://127.0.0.1:{server.server_port}'
reports=[]
try:
    with sync_playwright() as p:
        browser=p.chromium.launch()
        for width,height,locale,theme in [(320,740,'en','light'),(390,844,'en','dark'),(390,844,'hi','light'),(768,1024,'hi','dark'),(1280,900,'en','dark')]:
            ctx=browser.new_context(viewport={'width':width,'height':height},is_mobile=width<500,has_touch=width<500,color_scheme=theme,reduced_motion='reduce',service_workers='block',device_scale_factor=1)
            page=ctx.new_page()
            prefix=f'{width}-{locale}-{theme}'
            writes=[]; errors=[]
            def guard(r):
                req=r.request
                if req.url==origin+'/api/public-account' and req.post_data_json=={'action':'refresh'}:
                    return r.fulfill(status=503,content_type='application/json',body='{"error":"Public launch disabled"}')
                if req.method not in ('GET','HEAD'):
                    writes.append(req.method);return r.abort()
                if req.url.startswith(origin+'/'):return r.continue_()
                return r.abort()
            ctx.route('**/*',guard);page.on('pageerror',lambda e: errors.append(str(e)))
            page.goto(origin+'/?view=education5',wait_until='domcontentloaded')
            page.wait_for_function("document.documentElement.dataset.capLaunch==='ready' && !document.querySelector('#academyAccountButton').disabled")
            if locale=='hi':page.locator('#capLocaleSwitch').click()
            page.evaluate('document.fonts.ready')
            guided=page.locator('#capLearnGuided')
            guided.locator('summary').click()
            guided.locator('select').select_option('Scientific')
            status=guided.locator('#capLearnGuidedStatus')
            assert status.get_attribute('data-total')=='30'
            hits=[]
            def check(sel):
                loc=guided.locator(sel).first
                loc.evaluate("(e)=>e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'})")
                page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
                hit=loc.evaluate("""e=>{const b=e.getBoundingClientRect(), x=b.left+b.width/2,y=b.top+b.height/2,t=document.elementFromPoint(x,y);return {x,y,top:b.top,bottom:b.bottom,viewport:innerHeight,target:t?.tagName,hit:!!t&&(t===e||e.contains(t))}}""")
                hits.append({'selector':sel,**hit})
                return hit['hit']
            for selector in ['select','[data-cap-guided-key="0-1"]','[data-cap-guided-key="4-2"]','#capLearnGuidedNext']:
                check(selector)
            # Capture the actual current viewport, not a full-page stitched screenshot.
            a=page.screenshot(path=str(OUT/(prefix+'-initial.png')),animations='disabled')
            page.wait_for_timeout(10000)
            b=page.screenshot(path=str(OUT/(prefix+'-10s.png')),animations='disabled')
            next_button=guided.locator('#capLearnGuidedNext')
            next_button.click()
            assert guided.locator('[data-cap-guided-key]').first.get_attribute('data-cap-guided-key')=='P02'
            assert check('#capLearnGuidedPrev')
            guided.locator('#capLearnGuidedPrev').click()
            assert guided.locator('[data-cap-guided-key]').first.get_attribute('data-cap-guided-key')=='0-1'
            page.screenshot(path=str(OUT/(prefix+'-returned.png')),animations='disabled')
            report={'viewport':[width,height],'locale':locale,'theme':theme,'hits':hits,'stable':a==b,'initial_sha256':hashlib.sha256(a).hexdigest(),'after_sha256':hashlib.sha256(b).hexdigest(),'writes':writes,'errors':errors,'hold':page.evaluate('!CAP_SYNTH_STORAGE.ready && CAP5515.release==="HOLD"')}
            reports.append(report)
            (OUT/'report.json').write_text(json.dumps(reports,indent=2))
            ctx.close()
        browser.close()
    assert all(r['stable'] and r['hold'] and not r['writes'] and not r['errors'] and all(h['hit'] for h in r['hits']) for r in reports),reports
finally:
    server.shutdown();server.server_close();thread.join()
