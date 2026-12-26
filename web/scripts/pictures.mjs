// Photographs every world of the built game for its card. Usage: npm run build, npm run preview -- --port 4173, npm run pictures
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';

const address = process.argv[2] ?? 'http://127.0.0.1:4173';
const folder = fileURLToPath(new URL('../public/worlds/', import.meta.url));

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 }, locale: 'ms-MY' });
await page.addInitScript(() => localStorage.setItem('moverush.choices.1', JSON.stringify({ quality: 'high', isCalm: true })));
await page.goto(`${address}/?measure`);
await page.getByRole('button', { name: 'Pilih dunia' }).click();
await page.addStyleTag({ content: '#screen { opacity: 0 }' });
await page.evaluate(() => window.moverush.stage.photograph());
for (const card of await page.locator('.card').all()) {
  const world = await card.evaluate(button => (button.click(), window.moverush.store.choices.world));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${folder}${world}.jpg`, type: 'jpeg', quality: 82 });
  console.log(world);
}
await browser.close();
