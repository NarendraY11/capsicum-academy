'use strict';
(() => {
  const get = id => document.getElementById(id);
  const settings = get('cap550SettingsButton');
  const menuButton = get('cap550MenuButton');
  const directory = get('cap550MenuBody');
  const toolbar = menuButton?.closest('.cap550-tools');
  if (!settings || !toolbar || !directory || !menuButton) return;
  const make = (tag, cls) => Object.assign(document.createElement(tag), {className: cls});
  const local = (en, hi) => window.CAP_LOCALE?.t(en, hi) ?? en;

  // Match tab order to the visual layout. On wide screens Settings remains direct.
  function arrange() {
    if (!toolbar.querySelector('#academyAccountButton')) return false;
    toolbar.append(settings);
    return true;
  }
  if (!arrange()) {
    const observe = new MutationObserver(() => { if (arrange()) observe.disconnect(); });
    observe.observe(toolbar, {childList:true});
  }
  const labelSettings = () => { settings.dataset.guestLabel = local('Settings', 'सेटिंग्स'); };
  labelSettings();
  window.addEventListener('cap:locale', labelSettings);

  function organizeMenu() {
    const sections = Array.from(directory.children).filter(section => section.tagName === 'SECTION');
    if (!sections.length) return;
    const shortcuts = make('div', 'capGuestUtilities');
    const title = make('h3', 'capGuestUtilitiesTitle');
    title.textContent = local('Quick settings', 'त्वरित सेटिंग्स');
    shortcuts.append(title);
    const links = make('div', 'cap550-directory');
    for (const route of ['settings', 'cloud']) {
      const button = directory.querySelector('[data-go="' + route + '"]');
      if (button) links.append(button); // Keep existing actions, labels, and route IDs.
    }
    if (links.childElementCount) {
      shortcuts.append(links);
      directory.prepend(shortcuts);
    }

    for (const original of sections) {
      const list = original.querySelector('.cap550-directory');
      const heading = original.querySelector('h3');
      if (!list?.childElementCount || !heading) {
        original.remove();
        continue;
      }
      const group = make('details', 'capGuestMenuGroup');
      const summary = make('summary', 'capGuestMenuSummary');
      const name = make('span', 'capGuestGroupName');
      name.append(...heading.childNodes);
      const count = make('span', 'capGuestGroupCount');
      count.setAttribute('aria-hidden', 'true');
      count.textContent = String(list.childElementCount);
      summary.append(name, count);
      group.open = original === sections[0] || !!list.querySelector('[aria-current="page"]');
      group.append(summary, list);
      original.replaceWith(group);
    }
  }
  // The original click handler builds the directory, then opens it before this
  // listener restructures the result. No new events or route handlers are needed.
  menuButton.addEventListener('click', organizeMenu);
  document.documentElement.classList.add('capGuestChrome');
})();
