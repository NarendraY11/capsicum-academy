/* Capsicum Academy: public UI language only. Never reads or writes farm data. */
(function(root, doc) {
  'use strict';
  const key = 'capsicum-ui-language-v1';
  const supported = v => v === 'en' || v === 'hi';
  function read() {
    try { const value = localStorage.getItem(key); return supported(value) ? value : 'en'; }
    catch { return 'en'; }
  }
  function fromQuery(query) {
    try { decodeURIComponent(query.replace(/\+/g, ' ')); }
    catch { return null; }
    const q = new URLSearchParams(query);
    const lang = q.get('lang');
    const entry = q.get('entry');
    if (!supported(lang) || q.getAll('lang').length !== 1 || q.getAll('entry').length !== 1 ||
        q.getAll('route').length !== 1 || !(routePaths[entry] === q.get('route'))) return null;
    if (q.has('view') || q.has('section') || q.has('code') || q.has('oauth') || q.has('recovery')) return null;
    return lang;
  }
  const routePaths = ROUTE_PATHS_FROM_BUILD;
  let preference = read(), current = fromQuery(location.search) || preference;
  doc.documentElement.lang = current;
  const selected = new WeakMap();
  const escape = value => String(value).replace(/[&<>"']/g, c => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  }[c]));
  const choose = (en, hi, locale=current) => locale === 'hi' && hi ? hi : en;
  function pair(en, hi) {
    return '<span data-cap-en="'+escape(en)+'" data-cap-hi="'+escape(hi)+'" lang="'+
      (current === 'hi' && hi ? 'hi' : 'en')+'">'+escape(choose(en,hi))+'</span>';
  }
  function mark(node, en, hi, attribute) {
    if (!node) return;
    let record = selected.get(node);
    if (!record) { record = {}; selected.set(node, record); node.dataset.capLocale = ''; }
    if(!attribute && !record.textContent){
      // Own one text node so controls appended later to a bound label survive a locale flip.
      record.textNode = Array.from(node.childNodes).find(n=>n.nodeType===3) || doc.createTextNode('');
      if(!record.textNode.parentNode)node.prepend(record.textNode);
    }
    record[attribute || 'textContent'] = [en, hi];
    render(node);
  }
  function render(node) {
    if (node.hasAttribute('data-cap-en')) {
      const en=node.dataset.capEn, hi=node.dataset.capHi;
      node.lang=current === 'hi' && hi ? 'hi' : 'en';
      const value=choose(en,hi);
      if (node.textContent!==value)node.textContent=value;
    }
    const bindings = selected.get(node);
    for (const [attr, values] of Object.entries(bindings || {})) {
      if(attr==='textNode')continue;
      const value = choose(...values);
      if (attr === 'textContent') {
        if (!bindings.textNode.parentNode)node.prepend(bindings.textNode);
        if (bindings.textNode.nodeValue!==value)bindings.textNode.nodeValue=value;
        if (!node.children.length)node.lang=current === 'hi' && values[1] ? 'hi' : 'en';
      } else if (node.getAttribute(attr)!==value) node.setAttribute(attr,value);
    }
  }
  function apply(scope = doc) {
    if (scope.matches?.('[data-cap-en],[data-cap-locale]')) render(scope);
    scope.querySelectorAll('[data-cap-en],[data-cap-locale]').forEach(render);
  }
  function change(locale, origin='route') {
    const next = supported(locale) ? locale : preference;
    if (origin === 'user') {
      preference = next;
      try { localStorage.setItem(key,next); } catch {}
    }
    if (next === current) return;
    current = next;
    doc.documentElement.lang = next;
    apply();
    root.dispatchEvent(new CustomEvent('cap:locale',{detail:{lang:next,origin}}));
  }
  function reset() {
    preference = 'en';
    try { localStorage.removeItem(key); } catch {}
    change('en','reset');
  }
  function localizedQuery(query, locale=current) {
    const q = new URLSearchParams(query);
    if (q.getAll('route').length !== 1 || q.getAll('entry').length !== 1 ||
        routePaths[q.get('entry')] !== q.get('route') ||
        q.has('view') || q.has('section') || q.has('code') || q.has('oauth') || q.has('recovery')) return query;
    q.set('lang',locale);
    return '?'+q.toString();
  }
  root.CAP_LOCALE = Object.freeze({
    get: () => current, preferred: () => preference, isHindi: () => current === 'hi',
    t: choose, pair, mark, apply, set: locale => { if (supported(locale)) change(locale,'user'); },
    route: locale => change(locale), reset, localizedQuery,
    privacy: () => current === 'hi' ? './online/privacy-hi.html' : './online/privacy.html'
  });
})(window,document);
