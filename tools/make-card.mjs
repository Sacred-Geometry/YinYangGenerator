// Draws the share card og-image.png (2400 × 1260) from the page's own symbol: node tools/make-card.mjs
// Needs Playwright, as tools/smoke.mjs does (PLAYWRIGHT_MODULE=/path/to/node_modules/playwright).
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pw = process.env.PLAYWRIGHT_MODULE ? createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE) : await import('playwright');
const browser = await pw.chromium.launch({ args: ['--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2, colorScheme: 'light' })).newPage();
await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
await page.evaluate(async () => {
  S.fx.guides = true; // the golden-section calipers, center to corner
  const c = document.createElement('canvas'); c.width = c.height = 1020;
  drawScene(c.getContext('2d'), 1020, 0, 'export', {});
  document.querySelectorAll('body > *').forEach((e) => e.remove());
  document.body.style.cssText = 'margin:0;width:1200px;height:630px;overflow:hidden;background:#ECEFEA;color:#15201B;display:flex;flex-direction:row;align-items:center;gap:56px;padding:0 60px;font-family:var(--f-body)';
  c.style.cssText = 'width:510px;height:510px;flex:none'; document.body.append(c);
  const t = document.createElement('div');
  t.innerHTML = `<div style="font-family:var(--f-display);font-size:70px;line-height:1.08">Yin Yang<br>Generator</div>
    <p style="margin:26px 0 0;font-size:27px;line-height:1.4;color:var(--mute)">Drawn, measured and exported from golden-ratio geometry</p>
    <p style="margin:28px 0 0;font-size:27px;color:var(--brass)">center to edge 1 · edge to corner φ<br>center to corner Φ</p>`;
  document.body.append(t);
  await document.fonts.ready;
});
await page.screenshot({ path: path.join(root, 'og-image.png') });
await browser.close();
