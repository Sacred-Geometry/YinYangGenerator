// Browser check: node tools/smoke.mjs  (needs the `playwright` package and a Chromium it can launch; no build step).
// Local runs with Playwright elsewhere: PLAYWRIGHT_MODULE=/path/to/node_modules/playwright node tools/smoke.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(root, rel.endsWith('/') ? rel + 'index.html' : rel);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;

const failures = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };
const PHI = (1 + Math.sqrt(5)) / 2;

const pw = process.env.PLAYWRIGHT_MODULE ? createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE) : await import('playwright');
const browser = await pw.chromium.launch({ args: ['--no-sandbox'] });
const open = async (options) => {
  const page = await (await browser.newContext(options)).newPage();
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('request', (r) => { if (!r.url().startsWith(url) && !/^(data|blob):/.test(r.url())) problems.push(`outside request: ${r.url()}`); });
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`); });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => document.getElementById('roLine').textContent.length > 5);
  return { page, problems };
};

try {
  {
    const { page, problems } = await open({ viewport: { width: 1280, height: 900 } });

    // Geometry: center to corner is Φ radii in the design, and in the picture itself at each corner.
    const g = await page.evaluate(async () => {
      const half = viewHalf(), img = await canvasAuditImage(610), a = analyseAudit(img, 610);
      return { design: half * Math.SQRT2, audit: JSON.parse(JSON.stringify(a)) };
    });
    check(Math.abs(g.design - PHI) < 1e-12, `design: center to corner is Φ radii (${g.design})`);
    const corners = g.audit.cornerRatios;
    check(corners.length === 4 && corners.every((r) => Math.abs(r - PHI) < 5e-6), `picture: Φ at the four corners (${corners.map((r) => r.toFixed(6)).join(', ')})`);

    // Eye ratio, equation box and names.
    await page.fill('#eyeEq', 'phi^3'); await page.click('#eqApply');
    check((await page.textContent('#eyeProx')).includes('φ³'), 'equation phi^3 reads as φ³');
    check((await page.evaluate(() => classifyRatio(5 / 21).label)) === '5⁄21 · Fibonacci Exact', '5⁄21 reads as a Fibonacci ratio');

    // Measuring: every point has its own name, and A, C1, the the lobe crossings and the box corners give the known lengths.
    await page.selectOption('#measureSel', 'measure');
    const m = await page.evaluate(() => {
      const names = geoPoints.map((p) => p.label), at = (n) => geoPoints.find((p) => p.label === n);
      const d = (a, b) => Math.hypot(at(a).mx - at(b).mx, at(a).my - at(b).my) / geoR;
      return { twice: names.filter((n, i) => names.indexOf(n) !== i), AS: d('A', 'S'), AU: d('A', 'U'), OTR: d('O', 'TR') };
    });
    check(m.twice.length === 0, `measure: no name is used twice (${m.twice.join(', ') || 'none'})`);
    check(Math.abs(m.AS - 1 / PHI) < 1e-9 && Math.abs(m.AU - PHI) < 1e-9, `measure: A to the near and far lobe crossings is φ and Φ (${m.AS}, ${m.AU})`);
    check(Math.abs(m.OTR - PHI) < 1e-9, `measure: center to the box corner is Φ (${m.OTR})`);
    await page.selectOption('#geoAdd', { index: 1 });
    check(await page.evaluate(() => geoSel.length === 1 && document.activeElement.id === 'geoAdd'), 'a point can be picked by name and the list keeps the focus');
    await page.focus('#geoAdd'); await page.keyboard.press('Escape');
    check(await page.evaluate(() => document.getElementById('geoFloat').hidden && document.activeElement.id === 'measureSel'), 'Escape closes Measure and returns the focus');

    // Dialogs: focus stays inside and comes back; a damaged design changes nothing it should not.
    await page.focus('#loadJsonBtn'); await page.keyboard.press('Enter');
    check(await page.evaluate(() => document.querySelector('main').inert && document.activeElement.id === 'jsonText'), 'the settings dialog takes the focus and the page behind is inert');
    await page.keyboard.press('Escape');
    check(await page.evaluate(() => !document.querySelector('main').inert && document.activeElement.id === 'loadJsonBtn'), 'closing it returns the focus');
    const bad = await page.evaluate(() => {
      loadSettings({ fx: { boltCol: 'red"/><x', boltPath: 'nowhere', bagua: 'constructor' }, fractal: { depth: 1e9 }, fills: { lobe1: { mode: 'gradient', stops: [] } } });
      return { col: S.fx.boltCol, path: S.fx.boltPath, bagua: S.fx.bagua, depth: S.fractal.depth, fill: S.fills.lobe1.mode };
    });
    check(bad.col[0] === '#' && bad.path === 'eyes' && bad.bagua === 'off' && bad.depth === 0 && bad.fill === 'solid', 'values that make no sense are left out of a loaded design');
    const back = await page.evaluate(() => Object.keys(PRESETS).filter((k) => { applyPreset(k); const a = JSON.stringify(getSettings()); loadSettings(JSON.parse(a)); return JSON.stringify(getSettings()) !== a; }));
    check(back.length === 0, `every preset survives copy and load (${back.join(', ') || 'all'})`);
    check(problems.length === 0, `no errors and no outside requests${problems.length ? `: ${problems.join(' | ')}` : ''}`);
  }
  {
    const { page, problems } = await open({ viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true });
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '375 px: no sideways scroll');
    await page.evaluate(() => window.scrollTo(0, 1500));
    await page.waitForTimeout(200);
    const b = await page.locator('#cv').boundingBox();
    check(b.y >= 0 && b.y + b.height <= 740, `375 px: the symbol stays in view while the controls scroll (top ${b.y.toFixed(0)})`);
    await page.evaluate(() => { window.scrollTo(0, 0); const s = document.getElementById('measureSel'); s.value = 'measure'; s.dispatchEvent(new Event('change')); document.getElementById('geoFloat').style.display = 'none'; });
    const o = await page.locator('#ov').boundingBox();
    await page.touchscreen.tap(o.x + o.width / 2 + 6, o.y + o.height / 2 + 5);
    check(await page.evaluate(() => geoSel.length === 1), '375 px: a tap near a point picks it');
    check(problems.length === 0, `375 px: no errors${problems.length ? `: ${problems.join(' | ')}` : ''}`);
  }
} finally {
  await browser.close();
  server.close();
}
if (failures.length) { console.error(`\n${failures.length} check(s) failed.`); process.exit(1); }
console.log('\nSmoke test passed.');
