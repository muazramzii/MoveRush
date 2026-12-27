// Browser tests in the installed Chrome. Usage: node e2e/run.mjs [name ...] [--cpu] [--part=1/3]
// The tests of ranked runs need a game server: its address in API_URL, or in PAGE_URL that of a page that has one.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import * as scenarios from './scenarios.mjs';

const here = path => fileURLToPath(new URL(path, import.meta.url));
const names = process.argv.slice(2).filter(argument => !argument.startsWith('--'));
const isWithoutCard = process.argv.includes('--cpu');
/** Several computers share the tests: which part this one takes, and of how many. */
const [part, parts] = (process.argv.find(argument => argument.startsWith('--part='))?.slice(7) ?? '1/1').split('/').map(Number);
const out = here('./out/');
mkdirSync(out, { recursive: true });

const hasServer = Boolean(process.env.API_URL ?? process.env.PAGE_URL);
const server = process.env.PAGE_URL ? null : await preview({ root: here('..'), logLevel: 'error', preview: { port: 0, strictPort: false, host: '127.0.0.1' } });
const address = process.env.PAGE_URL ?? `http://127.0.0.1:${server.httpServer.address().port}/`;

const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL ?? 'chrome',
  args: isWithoutCard
    ? ['--disable-gpu', '--enable-unsafe-swiftshader']
    : ['--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])]
});

async function open({ hasCamera = false, viewport = isWithoutCard ? { width: 640, height: 360 } : { width: 1280, height: 720 }, query = '?measure', choices = {}, isDrawn = !isWithoutCard } = {}) {
  const context = await browser.newContext({ viewport, locale: 'ms-MY' });
  const page = await context.newPage();
  page.problems = [];
  page.on('pageerror', error => page.problems.push(error.message));
  page.on('console', message => message.type() === 'error' && !message.text().startsWith('INFO:') && page.problems.push(message.text()));
  await page.addInitScript(value => localStorage.getItem('moverush.choices.1') ?? localStorage.setItem('moverush.choices.1', value), JSON.stringify(choices));
  if (hasCamera) await page.addInitScript({ path: here('./drawn-camera.js') });
  await page.goto(address + query);
  // Without a graphics card the picture would take all the time that the game needs.
  if (!isDrawn) {
    const rest = () => page.evaluate(() => (window.moverush.stage.draw = () => undefined));
    const reload = page.reload.bind(page);
    page.reload = async () => (await reload(), rest());
    await rest();
  }
  return page;
}

/** What the game was doing when a test failed. */
const stateOf = page => {
  const answer = page
    .evaluate(() => {
      const { game, diagnostics } = window.moverush;
      const { stage, issue, progress } = game.flow;
      const text = document.getElementById('screen').innerText.replaceAll('\n', ' | ');
      return JSON.stringify({ text, phase: game.phase, stage, issue, progress, ...diagnostics.numbers(performance.now() / 1000) });
    })
    .catch(() => 'the page is gone');
  return Promise.race([answer, new Promise(resolve => setTimeout(() => resolve('the page does not answer'), 5000))]);
};

/** A test that hangs would say nothing at all. The long session has its own end. */
const LONGEST = 240_000;
const tooLate = name =>
  new Promise((_, reject) => {
    if (name !== 'longSession') setTimeout(() => reject(new Error(`no end after ${LONGEST / 1000} s`)), LONGEST).unref();
  });

async function run(name) {
  const started = Date.now();
  const pages = [];
  const openHere = async options => {
    const page = await open(options);
    pages.push(page);
    return page;
  };
  try {
    const note = await Promise.race([scenarios[name]({ open: openHere, out, address, isWithoutCard }), tooLate(name)]);
    console.log(`passed  ${name} (${((Date.now() - started) / 1000).toFixed(1)} s)${note ? `\n${note}` : ''}`);
    return true;
  } catch (error) {
    console.log(`FAILED  ${name}: ${error.message.split('\n').slice(0, 6).join('\n')}`);
    for (const page of pages) console.log(`  ${await stateOf(page)}`);
    return false;
  } finally {
    // Pages that stay open keep their memory on the graphics card, until a later test finds none left.
    await Promise.all(pages.map(page => page.context().close().catch(() => undefined)));
  }
}

const all = Object.keys(scenarios).filter(name => name !== 'longSession' && (hasServer || !name.startsWith('ranked')));
const chosen = (names.length > 0 ? names : all).filter((_, i) => i % parts === part - 1);
if (chosen.length === 0) throw new Error('No test was chosen.');
// Whatever measures time has the computer for itself, and without a graphics card everything does.
const isAlone = name => isWithoutCard || name.startsWith('measure');
// More pages at once would starve each other of the graphics card, and then the game rightly calls the computer slow.
const TOGETHER = 3;
const waiting = chosen.filter(name => !isAlone(name));
const results = [];
await Promise.all(
  Array.from({ length: TOGETHER }, async () => {
    for (let name = waiting.shift(); name; name = waiting.shift()) results.push(await run(name));
  })
);
for (const name of chosen.filter(isAlone)) results.push(await run(name));
await browser.close();
await server?.close();
console.log(`${results.filter(Boolean).length} of ${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
