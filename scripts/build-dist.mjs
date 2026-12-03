import fs from 'node:fs';
import path from 'node:path';

const sourceRoot = path.resolve(import.meta.dirname, '..');
const outputRoot = path.resolve(sourceRoot, 'dist');
const hardLimit = 20_000;
const warningLimit = 18_000;
const maxFileBytes = 25 * 1024 * 1024;
const retainedLocalOnlyAssets = [
  'assets/images/malaysia-melaka-kampung-morten.webp',
  'assets/images/united-kingdom-scottish-highlands-aviemore-cairngorms.webp',
  'assets/images/united-kingdom-pembrokeshire-west-wales-st-davids-coast.webp',
  'assets/images/france-lille-french-flanders-arras-vimy-remembrance.webp',
  'assets/images/italy-emilia-romagna-bologna-porticoes-markets.webp',
  'assets/images/italy-emilia-romagna-modena-parma-via-emilia.webp',
  'assets/images/canada-banff-lake-louise-johnston-minnewanka.webp',
];

const publicDirectories = [
  'about',
  'assets',
  'australia',
  'canada',
  'france',
  'united-kingdom',
  'italy',
  'spain',
  'greece',
  'switzerland',
  'usa',
  'china',
  'components',
  'contact',
  'css',
  'japan',
  'ja',
  'js',
  'ko',
  'malaysia',
  'privacy-policy',
  'south-korea',
  'thailand',
  'terms-of-use',
  'th',
  'vietnam',
  'zh'
];

const publicFiles = [
  '404.html',
  'ads.txt',
  'articles-osaka-food.html',
  'data/search-index.json',
  'favicon.ico',
  'favicon.svg',
  'index.html',
  'robots.txt',
  'sitemap.xml',
  '_headers',
  '_redirects'
];

function assertSafeOutput() {
  const expected = path.join(sourceRoot, 'dist');
  if (outputRoot !== expected || path.dirname(outputRoot) !== sourceRoot || path.basename(outputRoot) !== 'dist') {
    throw new Error(`Refusing to clean unexpected output path: ${outputRoot}`);
  }
}

function requireSource(relativePath) {
  const source = path.join(sourceRoot, relativePath);
  if (!fs.existsSync(source)) throw new Error(`Required public source is missing: ${relativePath}`);
  return source;
}

function collectFiles(directory) {
  const results = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) results.push(...collectFiles(absolute));
    else if (entry.isFile()) results.push(absolute);
  }
  return results;
}

assertSafeOutput();
fs.rmSync(outputRoot, { recursive: true, force: true });
fs.mkdirSync(outputRoot, { recursive: true });

for (const directory of publicDirectories) {
  fs.cpSync(requireSource(directory), path.join(outputRoot, directory), { recursive: true });
}

for (const relativePath of retainedLocalOnlyAssets) {
  requireSource(relativePath);
  fs.rmSync(path.join(outputRoot, relativePath), { force: true });
}

for (const file of publicFiles) {
  const output = path.join(outputRoot, file);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.copyFileSync(requireSource(file), output);
}

// The public site can frame these only on the separate Pages origin. Do not
// allow the supplier script to run with access to the main site origin.
const adFrames = [
  ['mobile', 'fd6e32d7025a51383bee44b33d5e3e1d', 320, 50],
  ['wide', '5264a7b002da84fe43423f6a9ba1d242', 468, 60]
];
for (const [name, key, width, height] of adFrames) {
  const directory = path.join(outputRoot, 'adframes', name);
  fs.mkdirSync(directory, { recursive: true });
  const options = JSON.stringify({key, format: 'iframe', height, width, params: {}});
  const loader = JSON.stringify('<script data-cfasync="false" src="https://bauval.org/22/' + key + '"><' + '/script>');
  const markup = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>Advertisement</title>' +
    '<style>html,body{margin:0;width:' + width + 'px;height:' + height + 'px;overflow:hidden}</style>' +
    '<body><script>if (window.parent !== window && /^https:\\/\\/(?:www\\.)?tripdistill\\.com(?:\\/|$)/.test(document.referrer)) {' +
    'window.atOptions=' + options + ';document.write(' + loader.replace(/</g, '\\x3c') + ');}</script></body></html>';
  fs.writeFileSync(path.join(directory, 'index.html'), markup);
}
fs.appendFileSync(path.join(outputRoot, '_headers'), '\n/adframes/*\n' +
  '  X-Robots-Tag: noindex, nofollow\n' +
  '  Content-Security-Policy: frame-ancestors https://tripdistill.com https://www.tripdistill.com\n');

const previewHarness = path.join(outputRoot, 'qa', 'tokyo-responsive', 'index.html');
if (fs.existsSync(previewHarness)) {
  throw new Error('Ordinary builds must exclude the preview-only Tokyo QA harness.');
}

const outputFiles = collectFiles(outputRoot);
const accidentallyPublishedLocalOnlyAssets = retainedLocalOnlyAssets.filter((relativePath) => fs.existsSync(path.join(outputRoot, relativePath)));
if (accidentallyPublishedLocalOnlyAssets.length) {
  throw new Error(`Build must retain but not publish rights-review assets: ${accidentallyPublishedLocalOnlyAssets.join(', ')}`);
}
// Cache-bust the legacy advertising loader on production HTML without
// rewriting editorial sources or their locale catalogs.
const adLoader = /(<script\s+src="\/js\/adsense\.js)(?:\?[^"]*)?(")/g;
for (const file of outputFiles.filter((name) => name.endsWith('.html'))) {
  const html = fs.readFileSync(file, 'utf8');
  const revised = html.replace(adLoader, '<link rel="stylesheet" href="/css/ads.css?v=3">$1?v=adsterra-5$2');
  if (revised !== html) fs.writeFileSync(file, revised);
}

const sitemap = fs.readFileSync(requireSource('sitemap.xml'), 'utf8');
const publishedPaths = [...sitemap.matchAll(/<loc>(https:\/\/tripdistill\.com[^<]+)<\/loc>/g)].map((match) => new URL(match[1]).pathname);
const missingPublishedRoutes = publishedPaths.filter((pathname) => {
  const relativeFile = pathname === '/'
    ? 'index.html'
    : pathname.endsWith('/')
      ? path.join(pathname.slice(1), 'index.html')
      : pathname.slice(1);
  return !fs.existsSync(path.join(outputRoot, relativeFile));
});

if (missingPublishedRoutes.length) {
  throw new Error(`Deployment artifact is missing ${missingPublishedRoutes.length} sitemap route(s): ${missingPublishedRoutes.join(', ')}`);
}

const oversized = outputFiles.filter((file) => fs.statSync(file).size > maxFileBytes);

if (oversized.length) {
  const labels = oversized.map((file) => path.relative(outputRoot, file));
  throw new Error(`Cloudflare Pages rejects files over 25 MiB: ${labels.join(', ')}`);
}

if (outputFiles.length >= hardLimit) {
  throw new Error(`Deployment blocked: ${outputFiles.length.toLocaleString()} files reaches the 20,000-file safety boundary.`);
}

if (outputFiles.length >= warningLimit) {
  console.warn(`Warning: dist contains ${outputFiles.length.toLocaleString()} files; review consolidation before 20,000.`);
}

const htmlCount = outputFiles.filter((file) => file.endsWith('.html')).length;
const imageCount = outputFiles.filter((file) => /\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(file)).length;
const totalBytes = outputFiles.reduce((sum, file) => sum + fs.statSync(file).size, 0);

console.log(`Built dist: ${outputFiles.length.toLocaleString()} files (${htmlCount} HTML, ${imageCount} images, ${(totalBytes / 1024 / 1024).toFixed(1)} MiB).`);
console.log(`Verified ${publishedPaths.length.toLocaleString()} sitemap routes in the deployment artifact.`);
console.log(`Cloudflare Pages file headroom: ${(hardLimit - outputFiles.length).toLocaleString()} files before the safety boundary.`);
