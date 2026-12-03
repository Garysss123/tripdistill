const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const code = fs.readFileSync('js/adsense.js', 'utf8');
const key = 'tripdistill-adsterra-consent-v2';

class El {
  constructor(width = 600) {
    this.children = []; this.attrs = {}; this.listeners = {};
    this.parentElement = {clientWidth: width};
    this.style = {setProperty() {}};
  }
  replaceChildren(...children) { this.children = children; }
  append(...children) { this.children.push(...children); }
  setAttribute(name, value) { this.attrs[name] = value; }
  removeAttribute(name) { delete this.attrs[name]; }
  addEventListener(name, run) { this.listeners[name] = run; }
  after(...children) {this.afterElements = children;}
  remove() {this.removed = true;}
}
const flush = () => new Promise(resolve => setImmediate(resolve));
function boot({lang='en',path='/',hasMain=true,mainWidth=600,footWidth=600,consent,legacyConsent,gpc=false,dnt='0',origin='https://tripdistill.com',outerFooterWidth,viewportWidth=1200}={}) {
  const main = new El(mainWidth), footer = new El(footWidth), heading = new El(), header = new El();
  if (outerFooterWidth !== undefined) {
    const outer = {clientWidth:outerFooterWidth,insertBefore(el){el.parentElement=this;}};
    footer.parentElement.parentElement=outer;
    footer.closest=()=>outer;
  }
  const listeners = {}; let footerLoaded=false, n=0, resize;
  vm.runInNewContext(code, {
    location:{pathname:path,origin}, navigator:{globalPrivacyControl:gpc,doNotTrack:dnt},
    fetch:()=>{ throw Error("Consent must never use geolocation"); },
    localStorage:{getItem:k=>k===key?consent:legacyConsent,setItem:(_,v)=>{consent=v;}},
    matchMedia:()=>({matches:false}), getComputedStyle:()=>({paddingLeft:'0',paddingRight:'0'}),
    ResizeObserver:class {constructor(run){resize=run;}observe(){}},
    window:{addEventListener:(name,run)=>{listeners[name]=run;}},
    document:{readyState:'complete',documentElement:{lang,clientWidth:viewportWidth},getElementById:id=>id==='layout-header'?header:id==='layout-footer'?{}:id==='advertising'?heading:id==='trip-ad-preferences'&&heading.afterElements?{}:null,
      querySelectorAll:()=>[...(hasMain?[main]:[]),...(footerLoaded?[footer]:[])],
      querySelector:s=>s.startsWith('main')?(hasMain?main:null):(footerLoaded?footer:null),
      createElement:tag=>{if(tag==='iframe')n++;return Object.assign(new El(),{tag});}}
  });
  return {main,footer,heading,header,frames:()=>n,consent:()=>consent,
    ready(){footerLoaded=true;listeners['tripdistill:components-ready']();},
    resize(){resize();},storage(v){listeners.storage({key,newValue:v});}};
}
const get = h=>h.children[0];
function verify(placement,w,h,adKey) {
  const f=get(placement);
  assert.equal(f.tag,'iframe');assert.equal(f.width,String(w));assert.equal(f.height,String(h));
  const name=w===320?'mobile':'wide';
  assert.equal(f.src,'https://trip-68e.pages.dev/adframes/'+name+'/');
  assert.ok(f.attrs.sandbox.includes('allow-same-origin'));
  assert.equal(f.referrerPolicy,'strict-origin');
  const html=fs.readFileSync('dist/adframes/'+name+'/index.html','utf8');
  assert.ok(html.includes(adKey)); assert.ok(html.includes('data-cfasync'));
  assert.ok(html.includes('window.parent !== window') && html.includes('document.referrer'));
  assert.ok(!f.attrs.sandbox.includes('allow-top-navigation'));
}
const compact='fd6e32d7025a51383bee44b33d5e3e1d', wide='5264a7b002da84fe43423f6a9ba1d242';
for(const lang of ['en','zh-Hant','ja','ko','th']) {
  const a=boot({lang}); a.ready(); assert.equal(a.frames(),0);
  const n=a.header.afterElements[0], controls=n.children[1].children;
  assert.ok(n.children[0].textContent.includes("TripDistill"));
  assert.ok(!n.children[0].textContent.includes("Adsterra"));
  assert.ok(n.children[0].children[0].href.endsWith("/privacy-policy/#advertising"));
  assert.ok(controls[0].textContent && controls[1].textContent);
  controls[0].listeners.click(); assert.ok(n.removed); assert.equal(a.consent(),'yes');
  verify(a.main,320,50,compact); verify(a.footer,468,60,wide);
  assert.equal(a.main.children.length,1); assert.equal(a.footer.children.length,1);
  const b=boot({lang,mainWidth:360,footWidth:360,consent:'yes'}); assert.equal(b.frames(),0); b.ready();
  assert.equal(get(b.main),undefined); verify(b.footer,320,50,compact); assert.equal(b.frames(),1);
  const same=get(b.footer); b.ready(); assert.equal(get(b.footer),same);
  b.storage('no'); assert.equal(get(b.footer),undefined);
  const g=boot({lang,hasMain:false,footWidth:341,consent:'yes'}); g.ready(); verify(g.footer,320,50,compact);
  const p=boot({lang,path:'/zh/privacy-policy/',consent:'yes'}); p.ready(); assert.equal(p.frames(),0); assert.equal(p.header.afterElements,undefined);
  const [disclosure,prefs]=p.heading.afterElements; assert.ok(disclosure.textContent.includes('Adsterra')); assert.equal(prefs.children.length,3);
  prefs.children[1].listeners.click(); assert.equal(p.consent(),'no');
}
const narrow=boot({consent:'yes',mainWidth:325,footWidth:313,outerFooterWidth:345});narrow.ready();
assert.equal(get(narrow.main),undefined);verify(narrow.footer,320,50,compact);
const alias=boot({consent:'yes',origin:'https://trip-68e.pages.dev'});alias.ready();
assert.equal(alias.frames(),0,'never grant same-origin scripting on the site copy');
const reject=boot(); reject.ready(); reject.header.afterElements[0].children[1].children[1].listeners.click();
assert.equal(reject.consent(),'no'); assert.equal(reject.frames(),0); assert.ok(reject.header.afterElements[0].removed);
for(const opts of [{consent:'no'},{gpc:true,consent:'yes'},{dnt:'1',consent:'yes'},{mainWidth:319,footWidth:319,consent:'yes'},{mainWidth:325,footWidth:320,viewportWidth:305,consent:'yes'},{legacyConsent:'yes'},{legacyConsent:'no'}]){
  const t=boot(opts);t.ready();assert.equal(t.frames(),0,JSON.stringify(opts));
}
const t=boot({consent:'yes',footWidth:467});t.ready();verify(t.footer,320,50,compact);
t.footer.parentElement.clientWidth=468;t.resize();verify(t.footer,468,60,wide);verify(t.main,320,50,compact);
console.log('PASS: consent and reject; five locales; desktop dual units; mobile footer; no duplicate; GPC/DNT; no geolocation.');
