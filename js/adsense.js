// Legacy filename retained for source templates. The active provider is Adsterra.
(function () {
  'use strict';
  const choiceKey = 'tripdistill-adsterra-consent-v1';
  const units = [
    { selector: 'main .ad-slot[data-ad-slot]:not(.footer-ad)', key: 'fd6e32d7025a51383bee44b33d5e3e1d', width: 320, height: 50 },
    { selector: '.footer-ad[data-ad-slot]', key: '5264a7b002da84fe43423f6a9ba1d242', width: 468, height: 60 }
  ];
  const copy = {
    en: ['Advertisement', 'Allow Adsterra ads', 'Turn off ads', 'Adsterra may use cookies'],
    zh: ['廣告', '允許 Adsterra 廣告', '停用廣告', 'Adsterra 可能使用 Cookie'],
    ja: ['広告', 'Adsterra の広告を許可', '広告をオフ', 'Adsterra は Cookie を使用する場合があります'],
    ko: ['광고', 'Adsterra 광고 허용', '광고 끄기', 'Adsterra가 쿠키를 사용할 수 있습니다'],
    th: ['โฆษณา', 'อนุญาตโฆษณา Adsterra', 'ปิดโฆษณา', 'Adsterra อาจใช้คุกกี้']
  };
  const labels = copy[document.documentElement.lang.toLowerCase().split('-')[0]] || copy.en;
  const info = 'https://adsterra.com/privacy-policy-managed/';
  const placements = new Map();
  const path = location.pathname.replace(/^\/(?:zh|ja|ko|th)(?=\/|$)/, '');
  let enabled = false;
  try { enabled = localStorage.getItem(choiceKey) === 'yes'; } catch {}

  function frameFor(unit) {
    const frame = document.createElement('iframe');
    frame.width = String(unit.width);
    frame.height = String(unit.height);
    frame.title = labels[0] + ' · Adsterra';
    frame.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox');
    frame.loading = 'lazy';
    frame.srcdoc = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<style>html,body{margin:0;width:' + unit.width + 'px;height:' + unit.height + 'px;overflow:hidden}</style>' +
      '<script>window.atOptions=' + JSON.stringify({key: unit.key, format: 'iframe', height: unit.height, width: unit.width, params: {}}) + ';</script>' +
      '<script data-cfasync="false" src="https://bauval.org/22/' + unit.key + '"></script>';
    return frame;
  }

  function renderAll() {
    for (const render of placements.values()) render();
  }

  function mount(host, unit) {
    if (placements.has(host)) return;
    host.dataset.tripAdsterra = '';
    host.setAttribute('aria-label', labels[0]);
    host.style.setProperty('--trip-ad-width', unit.width + 'px');
    host.style.setProperty('--trip-ad-height', unit.height + 'px');

    const controls = document.createElement('div');
    controls.className = 'trip-ad-controls';
    const button = document.createElement('button');
    button.type = 'button';
    const policy = document.createElement('a');
    policy.href = info;
    policy.textContent = labels[3];
    policy.target = '_blank';
    policy.rel = 'noopener noreferrer';
    const space = document.createElement('div');
    space.className = 'trip-ad-space';
    controls.append(button, policy);
    host.replaceChildren(controls, space);

    function render() {
      const fits = host.clientWidth >= unit.width && !matchMedia('print').matches;
      host.toggleAttribute('data-trip-ad-narrow', !fits);
      button.textContent = enabled ? labels[2] : labels[1];
      if (!enabled || !fits) space.replaceChildren();
      else if (!space.firstChild) space.append(frameFor(unit));
    }

    button.addEventListener('click', function () {
      enabled = !enabled;
      try { localStorage.setItem(choiceKey, enabled ? 'yes' : 'no'); } catch {}
      renderAll();
    });
    placements.set(host, render);
    new ResizeObserver(render).observe(host);
    render();
  }

  function init() {
    for (const host of placements.keys()) {
      if (!host.isConnected) placements.delete(host);
    }
    const exclude = /^\/(?:about|contact|privacy-policy|terms-of-use|404\.html|qa)(?:\/|$)/.test(path);
    const chosen = new Map();
    if (!exclude) for (const unit of units) {
      const host = document.querySelector(unit.selector);
      if (host) chosen.set(host, unit);
    }
    for (const host of document.querySelectorAll('.ad-slot[data-ad-slot]')) {
      host.toggleAttribute('data-trip-ad-suppressed', !chosen.has(host));
    }
    for (const [host, unit] of chosen) mount(host, unit);
  }

  window.addEventListener('storage', function (event) {
    if (event.key !== choiceKey && event.key !== null) return;
    enabled = event.newValue === 'yes';
    renderAll();
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.addEventListener('tripdistill:components-ready', init);
})();
