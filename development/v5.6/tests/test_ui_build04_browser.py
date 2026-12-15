"""Synthetic-only browser acceptance. Stop immediately on administrator policy restriction.
Uses an authorized fresh disposable browser context; never uses the user's actual farm origin or records.
"""
import pathlib,threading,http.server,functools,json,shutil
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parent.parent/'candidate'
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(root)))
threading.Thread(target=srv.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{srv.server_port}'
result={'status':'NOT_RUN','tests':[],'errors':[]}
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=shutil.which('chromium') or None)
        try:
            c=browser.new_context(viewport={'width':390,'height':844},service_workers='block')
            c.route('**/*',lambda route:route.continue_() if route.request.url.startswith(origin+'/') else route.abort())
            page=c.new_page();page.on('pageerror',lambda e:result['errors'].append(str(e)))
            def visit(view):
                page.goto(origin+'/?view='+view,wait_until='domcontentloaded',timeout=10000)
                page.wait_for_function("window.CAP521_READY&&!document.querySelector('.shell').inert",timeout=10000)
            def check(label,condition):
                assert condition,label;result['tests'].append(label)
            visit('home')
            page.set_viewport_size({'width':320,'height':740})
            check('one compact application safety region',page.locator('section[aria-label="Phase A R2 safety hold"].ux59-safety').count()==1)
            safety=page.locator('.ux59-safety')
            check('compact mobile warning <= 200 CSS pixels',safety.bounding_box()['height']<=200)
            check('write and sync warning visible','not saved' in safety.locator('.ux59-safety-message').inner_text() and 'sync blocked' in safety.locator('.ux59-safety-message').inner_text())
            check('recovery action accessible',safety.get_by_role('button',name='Download private recovery and drafts').is_visible())
            safety.locator('summary').click()
            check('complete original warning available','Other old tabs may still write' in safety.inner_text())
            safety.locator('summary').click()
            check('primary learning action above bottom navigation',page.locator('.ux56-mainaction').bounding_box()['y']+page.locator('.ux56-mainaction').bounding_box()['height']<=page.locator('#nav3bottom').bounding_box()['y'])
            check('cloud remains disabled',page.evaluate("CAP530_CONFIG.enabled===false&&CAP530_CONFIG.automatic===false"))
            check('redundant primary Home breadcrumb removed',not page.locator('.main>.top').is_visible())
            check('visible recovery label included in accessible name',safety.get_by_role('button',name='Export draft — Download private recovery and drafts').is_visible())
            visit('education5')
            check('primary University breadcrumb removed',not page.locator('.main>.top').is_visible())
            entry=page.locator('#view>.ux56-intro').bounding_box()
            university=page.locator('#cap517-university').bounding_box()
            check('University entry and reader have compact separation',0<=university['y']-(entry['y']+entry['height'])<=40)
            visit('dpr')
            filters=page.locator('.ux57-directory>.ux56-filter').first
            a=filters.locator('input').bounding_box()
            b=filters.locator('select').bounding_box()
            check('commercial filters share mobile row',abs(a['y']-b['y'])<=4)
            check('commercial filters keep 44px targets',a['height']>=44 and b['height']>=44)
            page.set_viewport_size({'width':390,'height':844})
            visit('atlas')
            check('seven symptom buttons',page.locator('[data-observation]').count()==7)
            page.locator('[data-observation="wilt"]').click()
            check('HOLD shown with original observation', 'HOLD' in page.locator('#ux57-observation').inner_text())
            page.locator('[data-profile-kind="pest"]').click()
            check('original category selection',page.locator('#cap5491-kind').input_value()=='pest')
            page.locator('#cap5491-list button').first.click()
            check('original monograph opened',page.locator('#cap5491-detail').is_visible())
            visit('market')
            check('commercial directory available',page.locator('.ux57-directory').count()==1)
            page.locator('.ux57-root details > summary').click()
            page.locator('.ux57-tasklist button').filter(has_text='Buyer and supplier contacts').click()
            check('CRM remains mounted',page.locator('#cap525-crm').count()==1)
            visit('education5')
            page.locator('.ux57-labdrawer > summary').click()
            page.locator('.ux57-tasklist button').filter(has_text='Genetics and breeding').click()
            check('original genetics module present',page.locator('#cap5514').count()==1)
            page.set_viewport_size({'width':1536,'height':900})
            page.locator('#cap550SearchButton').click()
            page.locator('#v5search').fill('P01')
            page.locator('#ux57-searchlist button').first.click()
            check('native chapter deep link', 'item=P01' in page.url)
            # New draft and route restoration checks, synthetic inputs only.
            visit('education5')
            page.evaluate("cap517OpenChapter('0-0')")
            page.locator('#cap517note').fill('SYNTHETIC unfinished practice')
            page.evaluate('cap517Start();cap517Answer(0,2)')
            page.evaluate("cap517OpenChapter('0-1');cap517OpenChapter('0-0')")
            check('note restored after chapter switch',page.locator('#cap517note').input_value()=='SYNTHETIC unfinished practice')
            check('answer restored after chapter switch',page.locator('#cap517exam input[data-canonical="2"]').is_checked())
            page.evaluate("go('home');go('education5');cap517OpenChapter('0-0')")
            check('note restored after workspace switch',page.locator('#cap517note').input_value()=='SYNTHETIC unfinished practice')
            page.locator('#cap550SearchButton').click()
            page.locator('#v5search').fill('CAP5514:01')
            page.locator('#ux57-searchlist button').first.click()
            check('advanced anchor URL', 'anchor=cap5514-ch-0' in page.url)
            check('original advanced chapter opened',page.locator('#cap5514-ch-0').get_attribute('open') is not None)
            # A reload warning is expected while drafts exist; no persistence is claimed.
            page.on('dialog', lambda d:d.accept())
            page.reload(wait_until='domcontentloaded')
            page.wait_for_function("window.CAP521_READY&&!document.querySelector('.shell').inert",timeout=10000)
            check('canonical anchor restores on reload',page.locator('#cap5514-ch-0').get_attribute('open') is not None)
            visit('settings')
            page.locator('.ux57-settings select').first.select_option('focus')
            check('session width preference',page.locator('html').get_attribute('data-ux57-width')=='focus')
            page.locator('#cap518theme').select_option('dark')
            check('dark theme',page.locator('html').get_attribute('data-cap518-theme')=='dark')
            for width in [320,390,768,1536]:
                page.set_viewport_size({'width':width,'height':900})
                for v in ['atlas','dpr','tools','settings']:
                    visit(v)
                    check(f'{v} document reflow at {width}',page.evaluate('document.documentElement.scrollWidth<=innerWidth+2'))
            check('zero runtime errors',not result['errors']);result['status']='PASS'
        finally:browser.close()
except Exception as e:
    result['status']='BLOCKED' if 'ERR_BLOCKED_BY_ADMINISTRATOR' in str(e) else 'ERROR';result['reason']=str(e)
finally:
    srv.shutdown();srv.server_close();print(json.dumps(result,indent=2))
raise SystemExit(0 if result['status']=='PASS' else 2 if result['status']=='BLOCKED' else 1)
