// Legacy filename retained for source templates. The active provider is Adsterra.
(function () {
  'use strict';
  const choiceKey = 'tripdistill-adsterra-consent-v1';
  const key = 'fd6e32d7025a51383bee44b33d5e3e1d';
  const copy = {
    en: ['Advertisement', 'Allow Adsterra ads', 'Turn off ads', 'Adsterra may use cookies'],
    zh: ['廣告', '允許 Adsterra 廣告', '停用廣告', 'Adsterra 可能使用 Cookie'],
    ja: ['広告', 'Adsterra の広告を許可', '広告をオフ', 'Adsterra は Cookie を使用する場合があります'],
    ko: ['광고', 'Adsterra 광고 허용', '광고 끄기', 'Adsterra가 쿠키를 사용할 수 있습니다'],
    th: ['โฆษณา', 'อนุญาตโฆษณา Adsterra', 'ปิดโฆษณา', 'Adsterra อาจใช้คุกกี้']
  };
  const labels = copy[document.documentElement.lang.toLowerCase().split('-')[0]] || copy.en;
  const info = 'https://adsterra.com/privacy-policy-managed/';
  const srcdoc = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<style>html,body{margin:0;width:320px;height:50px;overflow:hidden}</style>' +
    '<script>window.atOptions={key:"' + key + '",format:"iframe",height:50,width:320,params:{}};</script>' +
    '<script data-cfasync="false" src="https://bauval.org/22/' + key + '"></script>';
  let activeHost;
  let enabled = false;
  try { enabled = localStorage.getItem(choiceKey) === 'yes'; } catch {}
  const path = location.pathname.replace(/^\/(?:zh|ja|ko|th)(?=\/|$)/, '');

  function init() {
    const all = [...document.querySelectorAll('.ad-slot[data-ad-slot]')];
    const eligible = !/^\/(?:about|contact|privacy-policy|terms-of-use|404\.html|qa)(?:\/|$)/.test(path);
    const host = activeHost || (eligible && (document.querySelector('main .ad-slot[data-ad-slot]') ||
      document.querySelector('.footer-ad[data-ad-slot]')));
    for (const item of all) item.toggleAttribute('data-trip-ad-suppressed', item !== host);
    if (!host || activeHost) return;
    activeHost = host;
    host.dataset.tripAdsterra = '';
    const control = document.createElement('div');
    control.className = 'trip-ad-controls';
    const button = document.createElement('button');
    button.type = 'button';
    const privacy = document.createElement('a');
    privacy.href = info;
    privacy.textContent = labels[3];
    privacy.target = '_blank';
    privacy.rel = 'noopener noreferrer';
    const space = document.createElement('div');
    space.className = 'trip-ad-space';
    host.setAttribute('aria-label', labels[0]);
    control.append(button, privacy);
    host.replaceChildren(control, space);
    function render() {
      button.textContent = enabled ? labels[2] : labels[1];
      if (!enabled || space.clientWidth < 320 || matchMedia('print').matches) {
        space.replaceChildren();
      } else if (!space.firstChild) {
        const frame = document.createElement('iframe');
        frame.width = '320';
        frame.height = '50';
        frame.title = labels[0] + ' · Adsterra';
        frame.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox');
        frame.loading = 'lazy';
        frame.srcdoc = srcdoc;
        space.append(frame);
      }
    }
    button.addEventListener('click', function () {
      enabled = !enabled;
      try { localStorage.setItem(choiceKey, enabled ? 'yes' : 'no'); } catch {}
      render();
    });
    window.addEventListener('storage', function (event) {
      if (event.key !== choiceKey) return;
      enabled = event.newValue === 'yes';
      render();
    });
    new ResizeObserver(render).observe(space);
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.addEventListener('tripdistill:components-ready', init);
})();
