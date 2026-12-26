// Photographs every world in the built game for its card. Usage: npm run build, npm run preview, npm run pictures
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';

const page = process.argv[2] ?? 'http://127.0.0.1:4173';
const folder = fileURLToPath(new URL('../public/worlds/', import.meta.url));
/** Metres from the start to the place that shows the world best. */
const PLACES = { sawah: 74, kampung: 6 };

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const [world, metres] of Object.entries(PLACES)) {
  const tab = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 });
  await tab.addInitScript(id => localStorage.setItem('moverush.choices.1', JSON.stringify({ world: id, quality: 'high', isCalm: true })), world);
  await tab.goto(`${page}/?measure`);
  await tab.addStyleTag({ content: '#screen { display: none }' });
  await tab.evaluate(place => window.moverush.stage.photograph(place), metres);
  await tab.waitForTimeout(900);
  await tab.screenshot({ path: `${folder}${world}.jpg`, type: 'jpeg', quality: 82 });
  console.log(world);
  await tab.close();
}
await browser.close();
