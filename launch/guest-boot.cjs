'use strict';
// Public launch only. Keep the initial and recovery UI usable before other assets arrive.
function initializeBoot() {
  const root = document.documentElement;
  let prefs = {};
  try { prefs = JSON.parse(localStorage.getItem('capsicum-ui518') || '{}') || {}; } catch {}
  const theme = ['light', 'dark'].includes(prefs.theme) ? prefs.theme :
    (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  root.dataset.cap518Theme = theme;
  root.dataset.cap518Reading = prefs.reading === 'large' ? 'large' : 'standard';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme === 'dark' ? '#111a20' : '#193e32';

  // A slow stream can leave the body absent when the timer fires. Store the
  // notice on the root so it survives until the browser parses the retry control.
  root.dataset.capBoot = 'opening';
  const timer = setTimeout(() => {
    if (root.dataset.capBoot === 'opening') root.dataset.capBoot = 'slow';
  }, 20000);
  function failed() {
    if (root.dataset.capLaunch === 'loading') root.dataset.capBoot = 'failed';
  }
  function assetError(event) {
    if (event.target?.tagName === 'SCRIPT') failed();
  }
  window.addEventListener('error', assetError, true);
  window.CAP_PUBLIC_UI_FAILED = failed;
  window.CAP_PUBLIC_UI_READY = () => {
    if (root.dataset.capLaunch !== 'loading') return;
    clearTimeout(timer);
    window.removeEventListener('error', assetError, true);
    root.dataset.capLaunch = 'ready';
    delete root.dataset.capBoot;
    document.getElementById('capLaunchBoot')?.remove();
  };
}

exports.head = `<style>
#capLaunchBoot, #capLaunchBoot p, #capLaunchRetry {display:none}
html[data-cap-launch=loading] :is(.shell,#cap521Recovery,.v5skip) {visibility:hidden!important}
html[data-cap-launch=loading] {
  --boot-bg:#f4f5f3; --boot-ink:#182720; --boot-muted:#4f6257;
  --boot-brand:#176343; --boot-on:#fff; background:var(--boot-bg);
  color-scheme:light; overflow:hidden
}
html[data-cap-launch=loading][data-cap518-theme=dark] {
  --boot-bg:#000; --boot-ink:#edf5ef; --boot-muted:#b7c9bd;
  --boot-brand:#a8dfa8; --boot-on:#17352c; color-scheme:dark
}
@media (prefers-color-scheme:dark) {
  html[data-cap-launch=loading]:not([data-cap518-theme]) {
    --boot-bg:#000; --boot-ink:#edf5ef; --boot-muted:#b7c9bd;
    --boot-brand:#a8dfa8; --boot-on:#17352c; color-scheme:dark
  }
}
html[data-cap-launch=loading] #capLaunchBoot {
  display:flex; position:fixed; inset:0; z-index:10000; text-align:center;
  padding:24px; overflow:auto; background:var(--boot-bg); color:var(--boot-ink)
}
#capLaunchBoot .boot-inner {margin:auto; max-width:25rem; min-width:0; overflow-wrap:anywhere}
#capLaunchBoot .boot-mark {
  display:grid; place-items:center; margin:0 auto 16px; width:48px; height:48px;
  background:var(--boot-brand); color:var(--boot-on); border-radius:14px; font-size:1.6rem
}
#capLaunchBoot strong {font-size:1.375rem; line-height:1.3}
#capLaunchBoot p {margin:10px 0 0; line-height:1.6; color:var(--boot-muted)}
#capLaunchBoot p [lang=hi] {display:block; margin-top:4px}
html[data-cap-boot=opening] #capLaunchBoot .opening,
html[data-cap-boot=slow] #capLaunchBoot .slow,
html[data-cap-boot=failed] #capLaunchBoot .failed,
html:not([data-cap-boot]) #capLaunchBoot noscript p {display:block}
html:is([data-cap-boot=slow],[data-cap-boot=failed]) #capLaunchRetry {
  display:inline-block; margin-top:20px; padding:12px 18px; min-height:48px;
  line-height:1.6; font-weight:650; color:var(--boot-on); background:var(--boot-brand);
  border-radius:12px; border:1px solid transparent
}
#capLaunchRetry:focus-visible {outline:3px solid var(--boot-brand); outline-offset:4px}
@media(forced-colors:active) {#capLaunchRetry:focus-visible {outline-color:Highlight}}
</style><script>(${initializeBoot.toString()})();</script>`;

exports.body = `<section id="capLaunchBoot" aria-labelledby="capLaunchTitle">
  <div class="boot-inner">
    <span class="boot-mark" aria-hidden="true">✿</span>
    <strong id="capLaunchTitle">Capsicum Academy</strong>
    <div id="capLaunchStatus" role="status" aria-atomic="true">
      <p class="opening">Opening your learning workspace…<span lang="hi">अध्ययन पृष्ठ खुल रहा है…</span></p>
      <p class="slow">This is taking longer than usual. You can wait or try again.<span lang="hi">पृष्ठ खुलने में समय लग रहा है। थोड़ा रुकें या फिर से कोशिश करें।</span></p>
      <p class="failed">Part of this page didn’t load. Check your connection and try again.<span lang="hi">पूरा पृष्ठ नहीं खुला। इंटरनेट कनेक्शन जाँचकर फिर से कोशिश करें।</span></p>
      <noscript><p>Enable JavaScript in your browser to open the Academy.<span lang="hi">अकादमी खोलने के लिए अपने ब्राउज़र में JavaScript चालू करें।</span></p></noscript>
    </div>
    <a id="capLaunchRetry" href="">Retry loading / <span lang="hi">फिर से खोलें</span></a>
  </div>
</section>`;
