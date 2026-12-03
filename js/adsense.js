// The legacy filename is retained for site templates. Adsterra is the active provider.
(function () {
  'use strict';
  const choiceKey = 'tripdistill-adsterra-consent-v2';
  const primary = { name: 'mobile', width: 320, height: 50 };
  const wide = { name: 'wide', width: 468, height: 60 };
  const copy = {
    en: ['Advertisement', 'Advertising preferences', 'Allow Adsterra banners', 'Turn off Adsterra banners', 'Preference saved.', 'TripDistill uses Adsterra banners. If enabled, Adsterra may receive browser and network information and use cookies to serve and measure ads. Ads load only if you allow them. You can change your choice below.'],
    zh: ['廣告', '廣告偏好', '允許 Adsterra 橫幅', '停用 Adsterra 橫幅', '已儲存偏好。', 'TripDistill 使用 Adsterra 橫幅。啟用時，Adsterra 可能收到瀏覽器及網路資訊，並使用 Cookie 放送及衡量廣告。廣告只在你同意後載入。你可以在下方變更偏好。'],
    ja: ['広告', '広告の設定', 'Adsterra のバナーを許可', 'Adsterra のバナーを無効化', '設定を保存しました。', 'TripDistill は Adsterra のバナーを使用します。有効時には、配信や測定のためにブラウザーやネットワークの情報が Adsterra に送信され、Cookie が使用されることがあります。広告は同意した場合のみ読み込まれます。'],
    ko: ['광고', '광고 설정', 'Adsterra 배너 허용', 'Adsterra 배너 끄기', '설정이 저장되었습니다.', 'TripDistill은 Adsterra 배너를 사용합니다. 배너를 허용하면 광고 게재 및 측정을 위해 브라우저와 네트워크 정보가 Adsterra에 전달되고 쿠키가 사용될 수 있습니다. 광고는 동의한 경우에만 표시됩니다.'],
    th: ['โฆษณา', 'การตั้งค่าโฆษณา', 'อนุญาตแบนเนอร์ Adsterra', 'ปิดแบนเนอร์ Adsterra', 'บันทึกการตั้งค่าแล้ว', 'TripDistill ใช้แบนเนอร์ Adsterra เมื่อเปิดใช้งาน Adsterra อาจได้รับข้อมูลเบราว์เซอร์และเครือข่าย และใช้คุกกี้เพื่อแสดงและวัดผลโฆษณา โฆษณาจะโหลดต่อเมื่อคุณอนุญาต']
  };
  const adOrigin = "https://trip-68e.pages.dev";
  const allowedParent = ["https://tripdistill.com","https://www.tripdistill.com"].includes(location.origin);
  const labels = copy[document.documentElement.lang.toLowerCase().split('-')[0]] || copy.en;
  const path = location.pathname.replace(/^\/(?:zh|ja|ko|th)(?=\/|$)/, '');
  const excluded = /^\/(?:about|contact|privacy-policy|terms-of-use|404\.html|qa)(?:\/|$)/.test(path);
  const privacySignal = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
  const active = new Map();
  const observed = new WeakSet();
  let choice = null;
  let notice;
  let componentsReady = false;
  try { choice = localStorage.getItem(choiceKey) || (localStorage.getItem('tripdistill-adsterra-consent-v1') === 'no' ? 'no' : null); } catch {}

  function frameFor(unit) {
    const frame = document.createElement('iframe');
    frame.width = String(unit.width);
    frame.height = String(unit.height);
    frame.title = labels[0] + ' · Adsterra';
    // The frame is intentionally cross-origin, so its scripts cannot access TripDistill.
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');
    frame.loading = 'lazy';
    frame.src = adOrigin + '/adframes/' + unit.name + '/';
    frame.referrerPolicy = 'strict-origin';
    return frame;
  }

  function available(host) {
    if (!host || !host.parentElement) return 0;
    const parent = host.parentElement;
    const style = getComputedStyle(parent);
    return Math.min(document.documentElement.clientWidth,
      parent.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0));
  }

  function reconcile() {
    const chosen = new Map();
    if (allowedParent && !excluded && !privacySignal && choice !== 'no' && choice === 'yes' && !matchMedia('print').matches) {
      const main = document.querySelector('main .ad-slot[data-ad-slot]:not(.footer-ad)');
      const footer = document.querySelector('.footer-ad[data-ad-slot]');
      if (!footer && !componentsReady && document.getElementById('layout-footer')) return;
      const footWidth = available(footer);
      if (footWidth >= wide.width) {
        chosen.set(footer, wide);
        if (available(main) >= primary.width) chosen.set(main, primary);
      } else if (footWidth >= primary.width) {
        // Narrow screens prioritize the requested footer; never duplicate a unit on one page.
        chosen.set(footer, primary);
      } else if (available(main) >= primary.width) {
        chosen.set(main, primary);
      }
    }
    for (const [host, current] of active) {
      if (chosen.get(host) === current) continue;
      host.removeAttribute('data-trip-ad-active');
      host.replaceChildren();
      active.delete(host);
    }
    for (const [host, unit] of chosen) {
      if (active.has(host)) continue;
      host.setAttribute('data-trip-ad-active', String(unit.width));
      host.setAttribute('aria-label', labels[0]);
      host.style.setProperty('--trip-ad-width', unit.width + 'px');
      host.style.setProperty('--trip-ad-height', unit.height + 'px');
      host.replaceChildren(frameFor(unit));
      active.set(host, unit);
    }
  }

  function mountPreferences() {
    if (!/^\/privacy-policy(?:\/|$)/.test(path)) return;
    const heading = document.getElementById('advertising');
    if (!heading || document.getElementById('trip-ad-preferences')) return;
    const disclosure = document.createElement('p');
    disclosure.textContent = labels[5] + ' ';
    const policy = document.createElement('a');
    policy.href = 'https://adsterra.com/privacy-policy-managed/';
    policy.rel = 'noopener noreferrer';
    policy.textContent = 'Adsterra Privacy Policy';
    disclosure.append(policy);
    const preferences = document.createElement('div');
    preferences.id = 'trip-ad-preferences';
    preferences.setAttribute('aria-label', labels[1]);
    const status = document.createElement('span');
    status.setAttribute('role', 'status');
    for (const [value, label] of [['yes', labels[2]], ['no', labels[3]]]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      if (value === 'yes' && privacySignal) button.disabled = true;
      button.addEventListener('click', function () {
        try { localStorage.setItem(choiceKey, value); status.textContent = labels[4]; }
        catch { status.textContent = ''; }
      });
      preferences.append(button);
    }
    preferences.append(status);
    heading.after(disclosure, preferences);
  }

  const prompts = {
    en: ['Cookie choices', 'TripDistill and its advertising partner use cookies to show and measure ads only if you allow them. You can still use the site if you decline.', 'Allow ad cookies', 'Essential only', 'Privacy policy'],
    zh: ['Cookie 選項', 'TripDistill 和廣告合作夥伴只會在你同意後使用 Cookie 來顯示廣告及衡量成效。不同意也能照常使用網站。', '允許廣告 Cookie', '僅必要 Cookie', '隱私權政策'],
    ja: ['Cookie の設定', 'TripDistill と広告パートナーは、同意がある場合にのみ、広告の表示と効果測定に Cookie を使用します。同意しなくてもサイトをご利用いただけます。', '広告 Cookie を許可', '必須のみ', 'プライバシーポリシー'],
    ko: ['쿠키 설정', 'TripDistill과 광고 파트너는 동의한 경우에만 광고 표시와 효과 측정에 쿠키를 사용합니다. 동의하지 않아도 사이트를 이용할 수 있습니다.', '광고 쿠키 허용', '필수 쿠키만', '개인정보 처리방침'],
    th: ['ตัวเลือกคุกกี้', 'TripDistill และพันธมิตรโฆษณาจะใช้คุกกี้เพื่อแสดงและวัดผลโฆษณาเมื่อคุณอนุญาตเท่านั้น คุณยังใช้งานเว็บไซต์ได้แม้ไม่อนุญาต', 'อนุญาตคุกกี้โฆษณา', 'เฉพาะคุกกี้ที่จำเป็น', 'นโยบายความเป็นส่วนตัว']
  };
  const locale = document.documentElement.lang.toLowerCase().split('-')[0];
  const prompt = prompts[locale] || prompts.en;

  function mountNotice() {
    if (excluded || privacySignal || choice === 'yes' || choice === 'no') {
      if (notice) { notice.remove(); notice = null; }
      return;
    }
    if (notice) return;
    const header = document.getElementById('layout-header');
    if (!header) return;
    notice = document.createElement('aside');
    notice.className = 'site-cookie-choice';
    notice.setAttribute('aria-label', prompt[0]);
    const details = document.createElement('p');
    details.textContent = prompt[1] + ' ';
    const link = document.createElement('a');
    link.href = (['zh','ja','ko','th'].includes(locale) ? '/' + locale : '') + '/privacy-policy/#advertising';
    link.textContent = prompt[4];
    details.append(link);
    const actions = document.createElement('div');
    actions.className = 'site-cookie-actions';
    for (const [value, label] of [['yes', prompt[2]], ['no', prompt[3]]]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', function () {
        choice = value;
        try { localStorage.setItem(choiceKey, value); } catch {}
        mountNotice();
        reconcile();
      });
      actions.append(button);
    }
    notice.append(details, actions);
    header.after(notice);
  }

  const observer = new ResizeObserver(reconcile);
  function init() {
    mountPreferences();
    mountNotice();
    if (excluded) return;
    const footer = document.querySelector('.footer-ad[data-ad-slot]');
    const outerFooter = footer?.closest?.('.site-footer');
    if (outerFooter && footer.parentElement?.parentElement === outerFooter) {
      outerFooter.insertBefore(footer, footer.parentElement);
    }
    for (const host of document.querySelectorAll('.ad-slot[data-ad-slot]')) {
      const parent = host.parentElement;
      if (parent && !observed.has(parent)) {
        observer.observe(parent);
        observed.add(parent);
      }
    }
    reconcile();
  }

  window.addEventListener('storage', function (event) {
    if (event.key !== choiceKey && event.key !== null) return;
    choice = event.newValue;
    init();
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.addEventListener('tripdistill:components-ready', function () { componentsReady = true; init(); });
})();
