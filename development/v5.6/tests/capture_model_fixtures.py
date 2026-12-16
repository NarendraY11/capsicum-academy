"""Generate synthetic combined documents from the actual pinned browser test flows.
The checked-in original tests remain byte-for-byte unchanged. Only disposable copies
receive an additive capture statement; all original assertions still execute.
"""
import json, os, pathlib, subprocess, sys, time, urllib.request

ROOT=pathlib.Path(__file__).resolve().parents[3]
BASELINE='3340c75f498ce5ea60452a9bf662ac1ddef314d1'
CASES=[
 ('v5/test-pages.cjs','page-fixture','const backup=await p.evaluate(async()=>CAP5_VALIDATE_BACKUP(await CAP5_SNAPSHOT()));','require("node:fs").writeFileSync(process.env.CAPTURE_PATH,JSON.stringify(backup));'),
 ('ops38/test-browser.cjs','operations-fixture','assert.deepEqual(errors,[]);console.log("PASS real Chromium mobile emulation: service worker, reload, offline reload, IndexedDB, local quote retention, telemetry, chapters");','const capturedModel=await page.evaluate(async()=>CAP5_VALIDATE_BACKUP(await CAP5_SNAPSHOT()));require("node:fs").writeFileSync(process.env.CAPTURE_PATH,JSON.stringify(capturedModel));')
]

def capture(checkout,out):
    assert subprocess.check_output(['git','-C',str(checkout),'rev-parse','HEAD'],text=True).strip()==BASELINE
    server=subprocess.Popen([sys.executable,'-m','http.server','8080','--bind','127.0.0.1'],cwd=checkout,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try:
                with urllib.request.urlopen('http://127.0.0.1:8080/',timeout=1) as r:
                    if r.status==200:break
            except OSError:time.sleep(.1)
        else:raise RuntimeError('Synthetic fixture server not ready')
        assert server.poll() is None
        for path,name,anchor,statement in CASES:
            original=(checkout/path).read_bytes()
            assert original==(ROOT/path).read_bytes(),path
            source=original.decode('utf-8');assert source.count(anchor)==1,path
            temp=(checkout/path).with_name('.synthetic-model-capture.cjs')
            assert not temp.exists()
            dest=out/(name+'.json')
            try:
                temp.write_text(source.replace(anchor,anchor+statement,1),encoding='utf-8')
                subprocess.run(['node',str(temp.relative_to(checkout))],cwd=checkout,env={**os.environ,'CAPTURE_PATH':str(dest)},check=True,timeout=290)
                assert dest.is_file() and 0<dest.stat().st_size<=15_000_000
                payload=json.loads(dest.read_text());assert payload['format']=='capsicum-backup-v5'
                print('CAPTURED '+name+' after unchanged assertions passed',flush=True)
            finally:temp.unlink(missing_ok=True)
    finally:
        server.terminate();server.wait(timeout=10)
