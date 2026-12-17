"""Compare cold guest startup against an exact, separately packaged baseline.

Loopback only, fresh Chromium contexts, fixed gzip settings and deterministic
account outage. Lab timings are not field Core Web Vitals.
"""
import argparse
import functools
import gzip
import http.server
import json
import os
from pathlib import Path
import statistics
import threading

from playwright.sync_api import TimeoutError as BrowserTimeout
from playwright.sync_api import sync_playwright


WATCH = """(() => {
  const vitals = window.__capGuestPerf = {ready: null, lcp: null, cls: 0};
  new MutationObserver(() => {
    if (vitals.ready === null &&
        document.documentElement.dataset.capLaunch === 'ready') {
      vitals.ready = performance.now();
    }
  }).observe(document, {subtree: true, attributes: true,
                        attributeFilter: ['data-cap-launch']});
  for (const [type, measure] of [
    ['layout-shift', e => { if (!e.hadRecentInput) vitals.cls += e.value; }],
    ['largest-contentful-paint', e => { vitals.lcp = e.startTime; }]
  ]) new PerformanceObserver(list => list.getEntries().forEach(measure))
    .observe({type, buffered: true});
})()"""
PROFILES = {
    'unthrottled': {},
    'constrained': {'cpu_rate': 4, 'latency_ms': 150,
                    'download_bytes_s': 200000, 'upload_bytes_s': 93750}
}


def serve(root):
    cached = {}

    class GzipFixture(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            p = Path(self.translate_path(self.path)).resolve()
            if p.is_dir():
                p /= 'index.html'
            if not p.is_file() or not p.resolve().is_relative_to(root):
                self.send_error(404)
                return
            if p not in cached:
                cached[p] = gzip.compress(p.read_bytes(), compresslevel=6, mtime=0)
            payload = cached[p]
            self.send_response(200)
            self.send_header('Content-Type', self.guess_type(str(p)))
            self.send_header('Content-Encoding', 'gzip')
            self.send_header('Content-Length', str(len(payload)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            try:
                self.wfile.write(payload)
            except (BrokenPipeError, ConnectionResetError):
                pass

    handler = functools.partial(GzipFixture, directory=str(root))
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def measure(browser, origin, profile, scheme):
    ctx = browser.new_context(viewport={'width': 390, 'height': 844},
                              device_scale_factor=2, is_mobile=True,
                              has_touch=True, color_scheme=scheme,
                              locale='en-US', service_workers='block')
    errors, denied, failures = [], [], []

    def route(r):
        url = r.request.url
        if url == origin + '/api/public-account':
            r.fulfill(status=503, content_type='application/json',
                      body='{"error":"Public launch disabled"}')
        elif url.startswith(origin + '/') and r.request.method == 'GET':
            r.continue_()
        else:
            denied.append(r.request.resource_type)
            r.abort()

    try:
        ctx.route('**/*', route)
        ctx.add_init_script(WATCH)
        page = ctx.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('requestfailed', lambda req: failures.append(req.resource_type))
        page.on('response', lambda r: (
            failures.append(str(r.status))
            if r.status >= 400 and r.url != origin + '/api/public-account' else None
        ))
        if profile:
            cdp = ctx.new_cdp_session(page)
            cdp.send('Emulation.setCPUThrottlingRate', {'rate': profile['cpu_rate']})
            cdp.send('Network.emulateNetworkConditions', {
                'offline': False, 'latency': profile['latency_ms'],
                'downloadThroughput': profile['download_bytes_s'],
                'uploadThroughput': profile['upload_bytes_s'],
                'connectionType': 'cellular4g'
            })
        page.goto(origin + '/', wait_until='commit', timeout=30000)
        try:
            page.wait_for_function("""() => document.documentElement.dataset.capLaunch === 'ready'
                                   && document.querySelector('#academyAccountButton')?.disabled === false""",
                                   timeout=40000)
        except BrowserTimeout as err:
            state = page.evaluate("""() => ({
                launch: document.documentElement.dataset.capLaunch,
                boot: document.documentElement.dataset.capBoot,
                available: !!document.querySelector('#academyAccountButton'),
                disabled: document.querySelector('#academyAccountButton')?.disabled
            })""")
            raise AssertionError({'guest_startup': state, 'page_errors': errors,
                                  'outside_or_non_get': denied, 'resource_failures': failures}) from err
        page.wait_for_timeout(450)
        values = page.evaluate("""() => {
           const nav = performance.getEntriesByType('navigation')[0];
           const resources = performance.getEntriesByType('resource');
           const vitals = window.__capGuestPerf;
           return {first_content_ms: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
                   ready_ms: vitals.ready, lcp_ms: vitals.lcp, cls: vitals.cls,
                   first_response_ms: nav.responseStart,
                   resource_count: resources.length,
                   encoded_bytes: nav.encodedBodySize + resources.reduce((n, r) => n + r.encodedBodySize, 0)};
        }""")
        assert not (errors or denied or failures), {
            'page_errors': errors, 'outside_or_non_get': denied, 'resource_failures': failures
        }
        assert all(isinstance(values.get(k), (int, float)) and values[k] > 0
                   for k in ('first_content_ms', 'ready_ms', 'lcp_ms', 'encoded_bytes')), values
        return values
    finally:
        ctx.close()


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--baseline', type=Path, required=True)
    p.add_argument('--candidate', type=Path, required=True)
    p.add_argument('--report', type=Path, default=Path('candidate-guest-performance.json'))
    args = p.parse_args()
    roots = {k: getattr(args, k).resolve() for k in ('baseline', 'candidate')}
    for name, root in roots.items():
        assert (root / 'index.html').is_file(), f'{name}: missing packaged guest release'
    servers = {name: serve(path) for name, path in roots.items()}
    report = {'profiles': PROFILES, 'viewport': [390, 844], 'runs': [], 'limits': {},
              'medians': {}, 'regressions': []}
    try:
        with sync_playwright() as playwright:
            binary = os.getenv('CAP_CHROMIUM_EXECUTABLE')
            options = {'executable_path': binary} if binary else {}
            browser = playwright.chromium.launch(args=['--disable-dev-shm-usage'], **options)
            for profile_name, profile in PROFILES.items():
                runs = {name: [] for name in servers}
                for i in range(3):
                    scheme = 'dark' if i % 2 == 0 else 'light'
                    # Alternate order to reduce bias from host load.
                    for name in list(servers)[::(-1 if i % 2 else 1)]:
                        url = f'http://127.0.0.1:{servers[name].server_port}'
                        values = measure(browser, url, profile, scheme)
                        runs[name].append(values)
                        report['runs'].append({'profile': profile_name, 'stage': name,
                                               'scheme': scheme, **values})
                summary = {name: {key: round(statistics.median(r[key] for r in cases), 2)
                                  for key in cases[0]} for name, cases in runs.items()}
                baseline, candidate = summary['baseline'], summary['candidate']
                limits = {k: round(baseline[k] + max(300, baseline[k] * .10), 2)
                          for k in ('first_content_ms', 'ready_ms', 'lcp_ms')}
                limits.update(encoded_bytes=baseline['encoded_bytes'] + 25 * 1024,
                              resource_count=baseline['resource_count'] + 4, cls=.02)
                report['limits'][profile_name] = limits
                report['medians'][profile_name] = summary
                for key, limit in limits.items():
                    observed = (max(x['cls'] for x in runs['candidate'])
                                if key == 'cls' else candidate[key])
                    if observed > limit:
                        report['regressions'].append(
                            f'{profile_name}: {key} {observed} exceeded {limit}')
                print(f'GUEST PERFORMANCE {profile_name}: ' + json.dumps(summary), flush=True)
            browser.close()
    finally:
        for server in servers.values():
            server.shutdown()
            server.server_close()
        args.report.write_text(json.dumps(report, indent=2) + chr(10), encoding='utf-8')
    assert not report['regressions'], '\n'.join(report['regressions'])
    print('PASS comparable cold guest startup without layout shift or unexpected requests', flush=True)


if __name__ == '__main__':
    main()
