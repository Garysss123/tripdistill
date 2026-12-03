const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const code = fs.readFileSync('js/adsense.js', 'utf8');

class El {
  constructor(width = 0) {
    this.children = []; this.dataset = {}; this.attrs = {}; this.listeners = {};
    this.style = {setProperty: (name, value) => { this.style[name] = value; }};
    this.clientWidth = width; this.isConnected = true;
  }
  replaceChildren(...children) { this.children = children; }
  append(...children) { this.children.push(...children); }
  setAttribute(name, value) { this.attrs[name] = value; }
  toggleAttribute(name, on) { if (on) this.attrs[name] = ''; else delete this.attrs[name]; }
  addEventListener(name, run) { this.listeners[name] = run; }
  get firstChild() { return this.children[0]; }
}

function boot({lang = 'en', path = '/', hasMain = true, consent, mainWidth = 600, footerWidth = 600} = {}) {
  const main = new El(mainWidth), footer = new El(footerWidth), extra = new El(mainWidth);
  const listeners = {}, observed = new Map();
  let footerLoaded = false;
  vm.runInNewContext(code, {
    location: {pathname: path},
    localStorage: {getItem: () => consent, setItem: (_, value) => { consent = value; }},
    matchMedia: () => ({matches: false}),
    ResizeObserver: class {
      constructor(run) { this.run = run; }
      observe(host) { observed.set(host, this.run); }
    },
    window: {addEventListener: (name, run) => { listeners[name] = run; }},
    document: {
      readyState: 'complete', documentElement: {lang},
      querySelectorAll: () => [...(hasMain ? [main, extra] : []), ...(footerLoaded ? [footer] : [])],
      querySelector: selector => selector.startsWith('main') ? (hasMain ? main : null) : (footerLoaded ? footer : null),
      createElement: tag => Object.assign(new El(), {tag})
    }
  });
  return {main, footer, extra, listeners, addFooter() { footerLoaded = true; listeners['tripdistill:components-ready'](); },
    getConsent: () => consent, resize(host, width) { host.clientWidth = width; observed.get(host)(); }};
}

const frame = host => host.children[1].firstChild;
const button = host => host.children[0].firstChild;
function checkUnit(host, width, height, key) {
  const actual = frame(host);
  assert.equal(actual.tag, 'iframe');
  assert.equal(actual.width, String(width));
  assert.equal(actual.height, String(height));
  const options = JSON.parse(actual.srcdoc.match(/window\.atOptions=(\{[^;]+\});/)[1]);
  assert.equal(options.key, key); assert.equal(options.format, 'iframe');
  assert.equal(options.width, width); assert.equal(options.height, height);
  assert.ok(actual.srcdoc.includes('data-cfasync="false" src="https://bauval.org/22/' + key + '"'));
  assert.ok(!actual.attrs.sandbox.includes('allow-same-origin'));
  assert.ok(!actual.attrs.sandbox.includes('allow-top-navigation'));
}

for (const [lang, label] of [['en','Allow Adsterra ads'],['zh-Hant','允許 Adsterra 廣告'],
  ['ja','Adsterra の広告を許可'],['ko','Adsterra 광고 허용'],['th','อนุญาตโฆษณา Adsterra']]) {
  const h = boot({lang});
  h.addFooter();
  assert.equal(h.extra.attrs['data-trip-ad-suppressed'], '');
  assert.equal(button(h.main).textContent, label);
  assert.equal(button(h.footer).textContent, label);
  assert.equal(frame(h.main), undefined);
  assert.equal(frame(h.footer), undefined);
  button(h.main).listeners.click();
  checkUnit(h.main, 320, 50, 'fd6e32d7025a51383bee44b33d5e3e1d');
  checkUnit(h.footer, 468, 60, '5264a7b002da84fe43423f6a9ba1d242');
  const first = frame(h.footer); h.addFooter(); assert.equal(frame(h.footer), first);
  const saved = boot({lang, consent: h.getConsent()}); saved.addFooter();
  assert.ok(frame(saved.main)); assert.ok(frame(saved.footer));
  h.resize(h.main, 319); assert.equal(frame(h.main), undefined); assert.ok(frame(h.footer));
  h.resize(h.main, 320); assert.ok(frame(h.main));
  h.resize(h.footer, 467); assert.equal(frame(h.footer), undefined); assert.ok(frame(h.main));
  h.resize(h.footer, 468); assert.ok(frame(h.footer));
  button(h.footer).listeners.click();
  assert.equal(frame(h.main), undefined); assert.equal(frame(h.footer), undefined); assert.equal(h.getConsent(), 'no');
}
const mobile = boot({consent: 'yes', mainWidth: 345, footerWidth: 345}); mobile.addFooter();
assert.ok(frame(mobile.main)); assert.equal(frame(mobile.footer), undefined);
const greece = boot({path: '/zh/greece/', hasMain: false, consent: 'yes'}); greece.addFooter();
assert.equal(greece.main.children.length, 0); assert.equal(frame(greece.footer).width, '468');
const privacy = boot({path: '/zh/privacy-policy/', consent: 'yes'}); privacy.addFooter();
assert.equal(privacy.main.children.length, 0); assert.equal(privacy.footer.attrs['data-trip-ad-suppressed'], '');
console.log('PASS: five editions, two independent units, consent, opt-out, 319/320 and 467/468 width thresholds, utility exclusions.');
