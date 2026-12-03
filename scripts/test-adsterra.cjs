const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const code = fs.readFileSync('js/adsense.js', 'utf8');
class El {
  constructor() { this.children = []; this.dataset = {}; this.attrs = {}; this.listeners = {}; this.clientWidth = 320; }
  replaceChildren(...x) { this.children = x; }
  append(...x) { this.children.push(...x); }
  setAttribute(k,v) { this.attrs[k] = v; }
  toggleAttribute(k,v) { if(v) this.attrs[k] = ''; else delete this.attrs[k]; }
  addEventListener(k,v) { this.listeners[k] = v; }
  get firstChild() { return this.children[0]; }
}
function boot({lang='en',path='/',hasMain=true,consent,width=320,footerInitially=false}={}) {
  const main = new El(), footer = new El(), events = {};
  let present = footerInitially, resize;
  const ctx = {
    location:{pathname:path}, localStorage:{getItem:()=>consent,setItem:(k,v)=>{consent=v;}},
    matchMedia:()=>({matches:false}), ResizeObserver:class { constructor(cb){ resize = cb; } observe(){} },
    window:{ addEventListener:(name,cb)=>{events[name]=cb;} },
    document: { readyState:'complete', documentElement:{lang}, querySelectorAll:()=>[...(hasMain?[main]:[]),...(present?[footer]:[])],
      querySelector:(s)=>s.startsWith('main')?(hasMain?main:null):(present?footer:null),
      createElement:t=>Object.assign(new El(),{tag:t,clientWidth:width}) }
  };
  vm.runInNewContext(code,ctx);
  return {main,footer, addFooter(){present=true;events['tripdistill:components-ready']();}, getConsent:()=>consent, resize:()=>resize()};
}
for (const [lang,label] of [['en','Allow Adsterra ads'],['zh-Hant','允許 Adsterra 廣告'],['ja','Adsterra の広告を許可'],['ko','Adsterra 광고 허용'],['th','อนุญาตโฆษณา Adsterra']]) {
 const h=boot({lang});
 h.addFooter();
 assert.equal(h.footer.attrs['data-trip-ad-suppressed'],'');
 const [control,space]=h.main.children, button=control.children[0];
 assert.equal(button.textContent,label);
 assert.equal(space.children.length,0);
 button.listeners.click();
 const frame=space.firstChild;
 assert.equal(frame.tag,'iframe');
 assert.equal(frame.width,'320');assert.equal(frame.height,'50');
 assert.match(frame.srcdoc,/window.atOptions=.*format:"iframe",height:50,width:320/);
 assert.match(frame.srcdoc,/data-cfasync="false" src="https:\/\/bauval\.org\/22\//);
 assert.ok(!frame.attrs.sandbox.includes('allow-same-origin'));
 assert.ok(!frame.attrs.sandbox.includes('allow-top-navigation'));
 const saved=boot({lang,consent:h.getConsent()});
 assert.equal(saved.main.children[1].children.length,1);
 space.clientWidth=319;h.resize();assert.equal(space.children.length,0);
 space.clientWidth=320;h.resize();assert.equal(space.children.length,1);
 button.listeners.click();assert.equal(space.children.length,0);assert.equal(h.getConsent(),'no');
}
let h=boot({hasMain:false,path:'/zh/greece/',consent:'yes'});h.addFooter();assert.equal(h.footer.children[1].children.length,1);
h=boot({path:'/zh/privacy-policy/',consent:'yes'});h.addFooter();assert.equal(h.main.children.length,0);assert.equal(h.footer.attrs['data-trip-ad-suppressed'],'');
console.log('PASS: 5 locales, opt-in / persistence / opt-out, iframe isolation, duplicate suppression, 319/320 width threshold, footer fallback, utility exclusions.');
