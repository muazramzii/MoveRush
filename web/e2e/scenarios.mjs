import assert from 'node:assert/strict';

const SCREEN = { width: 1920, height: 1080 };

const phase = (page, name, timeout = 20000) =>
  page.waitForFunction(wanted => window.moverush?.game.phase === wanted, name, { timeout, polling: 30 });
const stage = (page, name, timeout = 40000) =>
  page.waitForFunction(wanted => window.moverush?.game.flow.stage === wanted, name, { timeout, polling: 30 });
const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
const move = (page, name, hold) => page.evaluate(([what, time]) => window.drawn.person.move(what, time), [name, hold]);

/** Leaves only the movements to look at: nothing the runner touches ends the run. */
const makeHarmless = page =>
  page.evaluate(() => Object.defineProperty(window.moverush.game.session.run, 'isHitBy', { value: () => false, configurable: true }));

/** The way of somebody who has never been here: first the room, then the camera. */
async function startWithCamera(page, way = 'Mula lari') {
  await press(page, way);
  await press(page, 'Buka kamera');
  await stage(page, 'practice');
}

async function startRun(page) {
  await startWithCamera(page);
  await press(page, 'Langkau latihan');
  await press(page, 'Mula');
  await phase(page, 'playing');
}

/** The first hit ends the run, nothing moves afterwards and a new run starts from nothing. */
export async function crash({ open }) {
  const page = await open({ isDrawn: true });
  await press(page, 'Main dengan papan kekunci');
  await phase(page, 'playing');
  await phase(page, 'crashed', 40000);
  const look = () =>
    page.evaluate(() => {
      const { run, secondsLeft } = window.moverush.game.session;
      return { tick: run.tick, mm: run.mm, coins: run.coins, score: run.score, secondsLeft };
    });
  const end = await look();
  await page.keyboard.press('ArrowLeft');
  await phase(page, 'result');
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(700);
  assert.deepEqual(await look(), end);
  await page.getByRole('heading', { name: 'Larian tamat!' }).waitFor();
  await press(page, 'Main lagi');
  await phase(page, 'countdown');
  const fresh = await look();
  assert.deepEqual([fresh.tick, fresh.coins, fresh.score], [0, 0, 0]);
  await phase(page, 'playing');
  await page.keyboard.press('Escape');
  await page.getByRole('heading', { name: 'Berhenti sekejap' }).waitFor();
  await press(page, 'Menu utama');
  await page.getByRole('button', { name: 'Mula lari' }).waitFor();
  assert.deepEqual(page.problems, []);
}

/** Twenty runs one after the other leave nothing behind on the graphics card. */
export async function replays({ open }) {
  // Another quality would change what is kept on the graphics card.
  const page = await open({ choices: { quality: 'medium' } });
  await press(page, 'Main dengan papan kekunci');
  await phase(page, 'playing');
  const memory = () => page.evaluate(() => ({ ...window.moverush.diagnostics.memory }));
  const first = await memory();
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Escape');
    await press(page, 'Mula semula');
    await phase(page, 'countdown');
    assert.equal(await page.evaluate(() => window.moverush.game.session.run.tick), 0);
    await page.waitForTimeout(60);
    // Straight to the start, because the waiting is checked elsewhere.
    await page.evaluate(() => (window.moverush.game.countdownEnd = 0));
    await phase(page, 'playing');
  }
  assert.deepEqual(await memory(), first);
  assert.deepEqual(page.problems, []);
}

export async function refusedCamera({ open }) {
  const page = await open({ hasCamera: true });
  await press(page, 'Mula lari');
  for (const [refusal, text] of [
    ['NotAllowedError', 'Kamera tidak dibenarkan'],
    ['NotFoundError', 'Tiada kamera dijumpai'],
    ['NotReadableError', 'Program lain sedang menggunakan kamera']
  ]) {
    await page.evaluate(name => (window.drawn.refusal = name), refusal);
    const again = page.getByRole('button', { name: 'Cuba lagi', exact: true });
    await (await again.count() ? again : page.getByRole('button', { name: 'Buka kamera' })).click();
    await page.getByText(text).waitFor({ timeout: 5000 });
  }
  await press(page, 'Main dengan papan kekunci');
  await phase(page, 'countdown');
  assert.deepEqual(page.problems, []);
}

/** The whole way of a player: position, five movements, both hands up, run, camera unplugged. */
export async function camera({ open, out, isWithoutCard }) {
  const page = await open({ hasCamera: true, ...(isWithoutCard ? {} : { viewport: SCREEN }) });
  await startWithCamera(page);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}practice.png` });
  const slow = page.getByText('membaca kamera dengan perlahan');
  if (!isWithoutCard) assert.equal(await slow.isVisible(), false);
  await page.evaluate(() => {
    const { rate } = window.moverush.tracker;
    [window.realRate, rate.perSecond] = [rate.perSecond, () => 8];
  });
  await slow.waitFor({ timeout: 5000 });
  await page.evaluate(() => (window.moverush.tracker.rate.perSecond = window.realRate));
  for (const name of ['left', 'right', 'jump', 'duck']) {
    await move(page, name);
    const known = name === 'duck' ? 'crouch' : name;
    await page.waitForFunction(what => window.moverush.game.flow.practised.has(what), known, { timeout: 4000 });
    await page.waitForTimeout(900);
  }
  await page.evaluate(() => window.drawn.person.march(150));
  await stage(page, 'ready', 8000);
  await page.evaluate(() => window.drawn.person.march(0));
  await page.waitForTimeout(800);
  await move(page, 'hands', 1.6);
  await phase(page, 'countdown', 6000);
  await phase(page, 'playing');
  await makeHarmless(page);
  await move(page, 'duck', 1.5);
  await page.waitForFunction(() => window.moverush.game.session.run.isLow, null, { timeout: 1500 });
  await page.waitForTimeout(1100);
  assert.equal(await page.evaluate(() => window.moverush.game.session.run.isLow), true, 'stays low as long as the player');
  await page.waitForFunction(() => !window.moverush.game.session.run.isLow, null, { timeout: 2500 });
  await page.evaluate(() => (window.drawn.person.isHidden = true));
  await phase(page, 'lost', 5000);
  const tick = await page.evaluate(() => window.moverush.game.session.run.tick);
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => window.moverush.game.session.run.tick), tick, 'the run waits');
  await page.screenshot({ path: `${out}lost.png` });
  await page.evaluate(() => (window.drawn.person.isHidden = false));
  await phase(page, 'playing', 12000);
  await page.evaluate(() => window.drawn.unplug());
  await page.getByText('Kamera berhenti').waitFor({ timeout: 3000 });
  assert.deepEqual(page.problems, []);
}

/** Somebody who steps to the side instead of leaning takes the runner along, there and back, and sees that the camera noticed. */
export async function steps({ open, out, isWithoutCard }) {
  const page = await open({ hasCamera: true, ...(isWithoutCard ? {} : { viewport: SCREEN }) });
  await startWithCamera(page);
  await press(page, 'Langkau latihan');
  await press(page, 'Mula');
  await phase(page, 'playing');
  await makeHarmless(page);
  await page.evaluate(() => window.drawn.person.march(130));
  const picture = page.locator('.preview');
  assert.equal(await picture.locator('canvas').isVisible(), true);
  // A busy computer may read the camera slowly, and says so.
  assert.match(await picture.getAttribute('data-state'), /^(good|slow)$/);
  const lane = () => page.evaluate(() => window.moverush.game.session.run.targetLane - 1);
  for (const [by, wanted, word] of [[0.9, 1, 'Kanan'], [-0.9, 0, 'Kiri'], [-0.9, -1, 'Kiri'], [1.8, 1, 'Kanan'], [-0.9, 0, 'Kiri']]) {
    await page.evaluate(way => window.drawn.person.step(way, Math.abs(way) * 0.5), by);
    await page.waitForFunction(to => window.moverush.game.session.run.targetLane - 1 === to, wanted, { timeout: 3000 });
    assert.match(await page.locator('.hud .move').textContent(), new RegExp(word));
    if (word === 'Kanan') await page.screenshot({ path: `${out}step-${wanted}-${by}.png` });
    await page.waitForTimeout(1300);
    assert.equal(await lane(), wanted, 'the runner stays where the player stands');
  }
  await page.evaluate(() => (window.drawn.person.isHidden = true));
  await phase(page, 'lost', 5000);
  assert.equal(await picture.getAttribute('data-state'), 'lost');
  assert.deepEqual(page.problems, []);
}

/** A gate in the next lane: the player steps aside and ducks at once, with bent knees or only with a bent back. */
export async function quickDuck({ open, out, isWithoutCard }) {
  const page = await open({ hasCamera: true, ...(isWithoutCard ? {} : { viewport: SCREEN }) });
  await startWithCamera(page);
  await press(page, 'Langkau latihan');
  await press(page, 'Mula');
  await phase(page, 'playing');
  await makeHarmless(page);
  await page.evaluate(() => window.drawn.person.march(130));
  const delays = [];
  for (const [by, way] of [[0.9, 'duck'], [-0.9, 'bow'], [-0.9, 'duck'], [0.9, 'bow'], [0.9, 'duck'], [-0.9, 'duck'], [-0.9, 'bow'], [0.9, 'bow']]) {
    const lane = await page.evaluate(() => window.moverush.game.session.run.targetLane);
    const delay = await page.evaluate(async ([by, way]) => {
      const { person } = window.drawn;
      const { run } = window.moverush.game.session;
      person.step(by, 0.35);
      await new Promise(done => setTimeout(done, 250));
      const start = person.move(way, 0.5);
      while (!run.isLow && performance.now() / 1000 - start < 1.5) await new Promise(done => window.requestAnimationFrame(done));
      return run.isLow ? Math.round(performance.now() - start * 1000) : null;
    }, [by, way]);
    assert.ok(delay !== null, `${way} after a step is seen`);
    delays.push(delay);
    if (delays.length === 5) await page.screenshot({ path: `${out}quick-duck.png` });
    await page.waitForTimeout(1500);
    assert.equal(await page.evaluate(() => window.moverush.game.session.run.targetLane), lane + Math.sign(by));
    assert.equal(await page.evaluate(() => window.moverush.game.session.run.isLow), false, 'up again');
  }
  console.log(`  low after ${delays.join(', ')} ms`);
  if (!isWithoutCard) assert.ok(delays.sort((a, b) => a - b)[delays.length >> 1] < 300, 'low within 0.3 s');
  assert.deepEqual(page.problems, []);
}

/** The setup is explained once. Afterwards the way leads straight to a run, and the movements can be tried on request. */
export async function setup({ open }) {
  const page = await open({ hasCamera: true, viewport: { width: 1280, height: 720 }, choices: { quality: 'low' } });
  const isOpen = () => page.evaluate(() => window.moverush.camera.isOpen);
  const step = name => page.locator('.steps [aria-current]', { hasText: name }).waitFor({ timeout: 40000 });
  const learnt = () => page.evaluate(() => [...window.moverush.game.flow.practised]);
  await press(page, 'Mula lari');
  await step('Sediakan ruang');
  await press(page, 'Ikut garis');
  assert.equal(await isOpen(), false, 'the camera waits for the player');
  await page.evaluate(() => (window.drawn.person.isHidden = true));
  await press(page, 'Buka kamera');
  await step('Semak posisi');
  await page.getByText('Berdiri dalam bentuk ini').waitFor({ timeout: 40000 });
  await page.evaluate(() => (window.drawn.person.isHidden = false));
  await step('Uji gerakan');
  assert.equal(await page.evaluate(() => window.moverush.game.flow.lanes), 'position');
  await press(page, 'Langkau latihan');
  await page.getByRole('heading', { name: 'Sedia?' }).waitFor();
  await press(page, 'Uji gerakan');
  await page.getByText('Langkah ke kiri', { exact: true }).first().waitFor();
  await press(page, 'Menu utama');
  assert.equal(await isOpen(), false);

  await page.reload();
  await press(page, 'Mula lari');
  await page.getByRole('heading', { name: 'Sedia?' }).waitFor({ timeout: 40000 });
  assert.deepEqual(await learnt(), []);
  await press(page, 'Menu utama');
  await press(page, 'Tetapan');
  await press(page, 'Uji gerakan dengan kamera');
  await step('Uji gerakan');
  await press(page, 'Gerakan kecil');
  await page.waitForTimeout(700);
  await move(page, 'jump');
  await page.waitForFunction(() => window.moverush.game.flow.practised.has('jump'), null, { timeout: 4000 });
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('moverush.choices.1')).sensitivity), 'gentle');
  await press(page, 'Langkau latihan');
  await press(page, 'Mula');
  await phase(page, 'playing');

  // From one run to the next, the camera stays behind the runner and no screen of the setup comes up.
  await page.evaluate(() => Object.defineProperty(window.moverush.game.session.run, 'isHitBy', { value: () => true }));
  await phase(page, 'result', 20000);
  await page.evaluate(() => {
    window.looks = new Set();
    window.setInterval(() => window.looks.add(`${document.body.dataset.screen} ${window.moverush.stage.work.view}`), 8);
  });
  await move(page, 'hands', 1.5);
  await phase(page, 'countdown', 10000);
  const looks = await page.evaluate(() => [...window.looks]);
  assert.ok(looks.every(look => look.endsWith(' run') && !look.startsWith('setup')), looks.join(', '));
  assert.deepEqual(page.problems, []);
}

/** Camera pictures stay in the page: after loading, the game asks no server for anything. */
export async function privacy({ open, address }) {
  const page = await open({ hasCamera: true });
  const foreign = [];
  const sent = [];
  page.on('request', request => {
    if (!request.url().startsWith(address) && !/^(blob|data):/.test(request.url())) foreign.push(request.url());
    if (request.method() !== 'GET') sent.push(`${request.method()} ${request.url()}`);
  });
  page.on('websocket', socket => sent.push(socket.url()));
  await startRun(page);
  const during = [];
  page.on('request', request => during.push(request.url()));
  await page.waitForTimeout(3000);
  assert.deepEqual([foreign, sent, during], [[], [], []]);
  const stored = await page.evaluate(() => Object.keys(localStorage).sort());
  assert.ok(stored.every(key => ['moverush.records.1', 'moverush.worlds.1', 'moverush.choices.1'].includes(key)), stored.join());
  await page.keyboard.press('Escape');
  await press(page, 'Menu utama');
  assert.equal(await page.evaluate(() => document.getElementById('camera').srcObject), null, 'the camera is switched off');
}

/** Steers through the first rows as a player would, then lets go. */
const steer = (page, rows) =>
  page.evaluate(most => {
    const { game } = window.moverush;
    const key = (code, type = 'keydown') => window.dispatchEvent(new KeyboardEvent(type, { code }));
    let isDown = false;
    window.clearInterval(window.pilot);
    window.pilot = window.setInterval(() => {
      const run = game.session?.run;
      const row = run?.course.rows[run.cleared];
      if (!row || game.phase !== 'playing' || run.cleared >= most) return;
      const metres = (row.mm - run.mm) / 1000;
      if (metres < 5.2 && run.targetLane !== row.guide) key(row.guide < run.targetLane ? 'ArrowLeft' : 'ArrowRight');
      if (row.hazards[row.guide] === 2 && metres < 1.4 && metres > 0.4 && !run.isAirborne) key('ArrowUp');
      const wantsDown = row.hazards[row.guide] === 3 && metres < 2.2;
      if (wantsDown !== isDown) key('ArrowDown', wantsDown ? 'keydown' : 'keyup');
      isDown = wantsDown;
    }, 16);
  }, rows);

const note = (page, text) => page.locator('.notice', { hasText: text }).waitFor({ timeout: 15000 });

const PASSWORD = 'kuda-betul-bateri';
/** The course changes every week, so any run may turn out to be the best one. */
const COUNTED = /Diterima|Larian terbaik anda/;

async function openRegister(page) {
  const name = `Ujian ${Math.floor(Math.random() * 1e9)}`;
  await press(page, 'Cabaran minggu ini');
  await press(page, 'Log masuk untuk berlari');
  await press(page, 'Daftar akaun');
  await page.getByLabel('Nama pengguna').fill(name.toLowerCase().replace(' ', '_'));
  await page.getByLabel('Nama di papan markah').fill(name);
  return name;
}

async function sendForm(page, password) {
  await page.getByLabel('Kata laluan').fill(password);
  await page.locator('form button').click();
}

async function removeAccount(page) {
  await press(page, 'Padam akaun');
  await sendForm(page, PASSWORD);
  await page.getByRole('button', { name: 'Log masuk untuk berlari' }).waitFor();
}

/** From one run to the next, and on to another world, without touching the computer. */
export async function handsFree({ open, out }) {
  const page = await open({ hasCamera: true, viewport: SCREEN });
  await startWithCamera(page);
  await press(page, 'Langkau latihan');
  await press(page, 'Mula');
  await phase(page, 'playing');
  await phase(page, 'result', 60000);
  const goal = text => page.locator('.hand-menu .raise b', { hasText: text }).waitFor({ timeout: 5000 });
  const swipeTo = async (way, text) => {
    await move(page, way);
    await goal(text);
    // The next swipe begins when the hand hangs down again.
    await page.waitForTimeout(900);
  };
  await goal('Main lagi');
  await page.screenshot({ path: `${out}hands-result.png` });
  await swipeTo('swipeRight', 'Pilih dunia');
  await swipeTo('swipeLeft', 'Main lagi');
  await move(page, 'hands', 1.6);
  await phase(page, 'playing', 12000);
  await phase(page, 'result', 60000);
  await swipeTo('swipeRight', 'Pilih dunia');
  await move(page, 'hands', 1.6);
  await page.getByRole('heading', { name: 'Sawah Sprint' }).waitFor({ timeout: 6000 });
  await goal('Lari di sini');
  await page.waitForTimeout(700);
  await move(page, 'swipeRight');
  await page.getByRole('heading', { name: 'Kampung Express' }).waitFor({ timeout: 5000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}hands-worlds.png` });
  await move(page, 'hands', 1.6);
  await phase(page, 'playing', 12000);
  assert.equal(await page.evaluate(() => document.querySelector('video').srcObject?.active), true);
  await page.keyboard.press('Escape');
  await goal('Sambung');
  await page.screenshot({ path: `${out}hands-paused.png` });
  await move(page, 'hands', 1.6);
  await phase(page, 'playing', 12000);
  // Without a camera nobody is asked to raise a hand.
  await phase(page, 'result', 60000);
  await goal('Main lagi');
  await page.evaluate(() => window.drawn.unplug());
  await page.locator('.hand-menu').waitFor({ state: 'detached', timeout: 2000 });
  assert.equal(await page.getByRole('button', { name: 'Main lagi', exact: true }).isVisible(), true);
  assert.deepEqual(page.problems, []);
}

/** Somebody chooses the next world by hand and then walks away. The camera must not stay on for an empty room. */
export async function emptyRoom({ open }) {
  const page = await open({ hasCamera: true });
  const isFilming = () => page.evaluate(() => document.querySelector('video').srcObject?.active === true);
  await startWithCamera(page);
  await press(page, 'Langkau latihan');
  await press(page, 'Mula');
  await phase(page, 'playing');
  await phase(page, 'result', 60000);
  // The first result after a start of the page stops the camera for about half a second. Nobody swipes that fast.
  await page.locator('.hand-menu .raise b', { hasText: 'Main lagi' }).waitFor({ timeout: 5000 });
  await page.waitForTimeout(1200);
  await move(page, 'swipeRight');
  await page.locator('.hand-menu .raise b', { hasText: 'Pilih dunia' }).waitFor({ timeout: 5000 });
  await page.waitForTimeout(900);
  await move(page, 'hands', 1.6);
  await page.locator('.hand-menu .raise b', { hasText: 'Lari di sini' }).waitFor({ timeout: 6000 });
  assert.equal(await isFilming(), true);
  await page.evaluate(() => (window.drawn.person.isHidden = true));
  await page.locator('.hand-menu .raise b', { hasText: 'Berdiri di hadapan kamera' }).waitFor({ timeout: 5000 });
  // As if they had left most of a minute ago.
  await page.evaluate(() => window.moverush.game.browse(performance.now() / 1000 - 44));
  await page.getByRole('button', { name: 'Mula lari' }).waitFor({ timeout: 5000 });
  assert.equal(await isFilming(), false);
  assert.deepEqual(page.problems, []);
}

/** A ranked run in front of the camera hands in the commands of the run and nothing about the body. */
export async function rankedCamera({ open }) {
  const page = await open({ hasCamera: true });
  const name = await openRegister(page);
  await sendForm(page, PASSWORD);
  await page.getByText(`Bermain sebagai ${name}`).waitFor();
  const sent = [];
  page.on('request', request => request.method() !== 'GET' && sent.push([new URL(request.url()).pathname, request.postDataJSON()]));
  await startWithCamera(page, 'Lari dengan kamera');
  await press(page, 'Langkau latihan');
  await press(page, 'Mula');
  await phase(page, 'playing');
  await move(page, 'right');
  await phase(page, 'result', 60000);
  await note(page, COUNTED);
  const [[start, wish], [finish, run], ...more] = sent;
  assert.deepEqual([start, wish.division, more], ['/api/v1/runs/start', 'motion', []]);
  assert.match(finish, /^\/api\/v1\/runs\/[\w-]+\/finish$/);
  assert.deepEqual(Object.keys(run).sort(), ['client_coins', 'events', 'ruleset_version', 'ticket']);
  for (const event of run.events) assert.deepEqual(Object.keys(event).sort(), ['kind', 'seq', 'tick']);
  await press(page, 'Cabaran minggu ini');
  await removeAccount(page);
  assert.deepEqual(page.problems, []);
}

/** An account, runs with and without a connection, the board, and the end of the account. */
export async function rankedRuns({ open, out }) {
  const page = await open();
  const name = await openRegister(page);
  await page.screenshot({ path: `${out}register.png` });
  await sendForm(page, 'pendek');
  await note(page, 'Semak kata laluan');
  await sendForm(page, PASSWORD);
  await page.getByText(`Bermain sebagai ${name}`).waitFor();
  assert.ok(!(await page.evaluate(() => JSON.stringify(localStorage) + document.cookie)).includes('ey'), 'no token for scripts');

  await steer(page, 5);
  await press(page, 'Lari dengan papan kekunci');
  await phase(page, 'result', 60000);
  await note(page, 'Larian terbaik anda minggu ini');
  await page.screenshot({ path: `${out}ranked.png` });
  const coins = () => page.evaluate(() => window.moverush.game.session.run.coins);
  const seed = () => page.evaluate(() => window.moverush.challenge.ticket.seed);
  const [firstCoins, firstSeed] = [await coins(), await seed()];

  await steer(page, 3);
  await press(page, 'Main lagi');
  await phase(page, 'playing');
  assert.equal(await seed(), firstSeed, 'the same course for every attempt');
  await page.context().setOffline(true);
  await phase(page, 'result', 60000);
  await note(page, 'Tiada sambungan');
  await page.context().setOffline(false);
  await note(page, COUNTED);
  const best = Math.max(firstCoins, await coins());

  await page.reload();
  await press(page, 'Cabaran minggu ini');
  await page.getByText(`Bermain sebagai ${name}`).waitFor();
  await page.getByRole('button', { name: 'Papan kekunci', exact: true }).click();
  // The first three stand on the podium, everybody else in a row.
  const place = page.locator('.podium li, tbody tr').filter({ hasText: name });
  await place.waitFor();
  assert.match(await place.innerText(), new RegExp(`\\D${best}(\\D|$)`));
  await page.screenshot({ path: `${out}board.png` });

  await press(page, 'Padam akaun');
  await sendForm(page, 'salah-sama-sekali');
  await note(page, 'salah');
  await sendForm(page, PASSWORD);
  await page.getByRole('button', { name: 'Log masuk untuk berlari' }).waitFor();
  await page.getByRole('button', { name: 'Papan kekunci', exact: true }).click();
  await page.waitForTimeout(500);
  assert.equal(await place.count(), 0, 'nothing is left on the board');
}

/** Without a server the challenge says so, and a normal run still works. */
export async function noServer({ open }) {
  const page = await open();
  await page.route('**/api/v1/**', route => route.fulfill({ status: 502, contentType: 'text/plain', body: 'The game server does not answer' }));
  await press(page, 'Cabaran minggu ini');
  await page.getByText('Papan markah tidak dapat dicapai').waitFor();
  await press(page, 'Menu utama');
  await press(page, 'Main dengan papan kekunci');
  await phase(page, 'playing');
}

/** Each world can be chosen with the keys alone, is remembered and has a record of its own. */
export async function worlds({ open }) {
  const page = await open({ choices: { quality: 'low' }, isDrawn: true });
  const shown = () => page.evaluate(() => window.moverush.store.choices.world);
  await press(page, 'Pilih dunia');
  await page.locator('.card img').evaluateAll(all => Promise.all(all.map(image => image.decode())));
  const cards = await page.locator('.card').count();
  const seen = new Set();
  await page.locator('.card').first().focus();
  for (let i = 0; i < cards; i++) {
    seen.add(await shown());
    assert.equal(await page.locator('.card[aria-pressed="true"]').count(), 1);
    if (i < cards - 1) await page.keyboard.press('ArrowRight');
  }
  assert.equal(seen.size, cards);
  const last = await shown();
  await page.reload();
  assert.equal(await shown(), last);
  await press(page, 'Pilih dunia');
  await page.waitForFunction(() => document.querySelector('.card[aria-pressed="true"]').getBoundingClientRect().right <= innerWidth, null, { timeout: 2000 });
  await press(page, 'Main dengan papan kekunci');
  await phase(page, 'playing');
  await phase(page, 'crashed', 40000);
  await phase(page, 'result');
  await press(page, 'Pilih dunia');
  const coins = await page.evaluate(world => window.moverush.store.bestIn(world).coins, last);
  await page.locator('.lead .reward').getByText(`Terbaik di sini: ${coins} syiling`).waitFor();
  assert.deepEqual(page.problems, []);
}

/** Everybody can look the way they like, with the keys alone, and it changes nothing but the looks. */
export async function runners({ open }) {
  const page = await open({ choices: { quality: 'low' }, isDrawn: true });
  const worn = () => page.evaluate(() => (({ runner, skin, headwear }) => ({ runner, skin, headwear }))(window.moverush.store.choices));
  await press(page, 'Pilih pelari');
  await page.locator('.who').first().focus();
  // The clothes in the row between stay as they are. The others are not open yet.
  for (const key of ['ArrowRight', 'ArrowRight', 'Enter', 'ArrowDown', 'Enter', 'ArrowDown', 'Enter', 'ArrowDown', 'Enter']) await page.keyboard.press(key);
  const chosen = await worn();
  assert.equal(chosen.runner, 'rafi');
  assert.notEqual(chosen.skin, 'own');
  assert.notEqual(chosen.headwear, 'own');
  assert.equal(await page.locator('[aria-pressed="true"]').count(), 4);
  await page.reload();
  assert.deepEqual(await worn(), chosen);
  const ends = [];
  for (const runner of ['Ari', 'Nia', 'Rafi']) {
    await press(page, 'Pilih pelari');
    await page.locator('.who', { hasText: runner }).click();
    await press(page, 'Selesai');
    await page.evaluate(() => window.moverush.game.play(4711, 'keyboard', performance.now() / 1000));
    await phase(page, 'crashed', 40000);
    ends.push(await page.evaluate(() => (({ tick, mm, coins, score }) => ({ tick, mm, coins, score }))(window.moverush.game.session.run)));
    await phase(page, 'result');
    await press(page, 'Menu utama');
  }
  assert.deepEqual(ends[1], ends[0]);
  assert.deepEqual(ends[2], ends[0]);
  assert.deepEqual(page.problems, []);
}

/** The scenery never changes the course, so runs in different worlds can be compared. */
export async function sameCourse({ open }) {
  const page = await open({ isDrawn: true, choices: { quality: 'low' } });
  await press(page, 'Pilih dunia');
  const cards = await page.locator('.card').count();
  const runs = [];
  for (let i = 0; i < cards; i++) {
    await page.locator('.card').nth(i).click();
    await page.evaluate(() => window.moverush.game.play(4711, 'keyboard', performance.now() / 1000));
    await phase(page, 'crashed', 40000);
    runs.push(
      await page.evaluate(() => {
        const { tick, mm, coins, score } = window.moverush.game.session.run;
        return { tick, mm, coins, score };
      })
    );
    await phase(page, 'result');
    await press(page, 'Pilih dunia');
  }
  assert.ok(cards > 1 && runs[0].tick > 0);
  for (const run of runs) assert.deepEqual(run, runs[0]);
  assert.deepEqual(page.problems, []);
}

/** The drawn person does nothing but follow the words on the screen, through the real pose model, and gets through. */
export async function training({ open, out, isWithoutCard }) {
  const page = await open({ hasCamera: true, choices: { world: 'metro', quality: isWithoutCard ? 'low' : 'auto' } });
  const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem('moverush.choices.1')).world);
  const place = () => page.evaluate(() => window.moverush.traveller.goal);
  await startWithCamera(page, 'Latihan');
  assert.equal(await place(), 'kampung');
  await page.evaluate(() => window.moverush.goHome());
  assert.equal(await place(), 'metro', 'the menu shows the chosen world again');
  await startWithCamera(page, 'Latihan');
  await press(page, 'Langkau latihan');
  await page.evaluate(() => {
    const { person } = window.drawn;
    const moves = {
      'Langkah ke kiri': () => person.step(-0.9),
      'Langkah ke kanan': () => person.step(0.9),
      Lompat: () => person.move('jump'),
      Tunduk: () => person.move('duck', 1.3)
    };
    let last = '';
    window.told = [];
    window.setInterval(() => {
      const cue = document.querySelector('.cue');
      const text = cue && !cue.hidden && cue.dataset.kind === 'now' ? cue.innerText.trim() : '';
      if (text !== last && moves[text]) {
        // People need a moment before they begin.
        window.setTimeout(moves[text], 350);
        window.told.push(text);
      }
      last = text;
    }, 16);
  });
  await press(page, 'Mula');
  await phase(page, 'playing');
  await page.waitForFunction(() => document.querySelector('.cue')?.dataset.kind === 'now', null, { timeout: 8000 });
  await page.screenshot({ path: `${out}training.png` });
  await phase(page, 'result', 90000);
  const { cleared, missed, told } = await page.evaluate(() => {
    const { run } = window.moverush.game.session;
    return { cleared: run.cleared, missed: run.missed.size, told: window.told };
  });
  await page.getByRole('heading', { name: 'Latihan selesai!' }).waitFor();
  await page.screenshot({ path: `${out}trained.png` });
  const note = `  ${cleared - missed} of ${cleared} obstacles passed by following ${told.length} cues`;
  console.log(note);
  assert.equal(new Set(told).size, 4);
  assert.ok(cleared - missed >= 11, 'nearly every movement works');
  assert.equal(await page.evaluate(() => localStorage.getItem('moverush.records.1')), null, 'nothing is counted');
  assert.equal(await kept(), 'metro');
  // Both hands up are the main button, and that is a real run now.
  await page.evaluate(() => window.drawn.person.move('hands', 1.5));
  await page.waitForFunction(() => window.moverush.game.session?.mode === 'quick', null, { timeout: 10000 });
  await phase(page, 'countdown');
  assert.equal(await place(), 'metro');
  assert.deepEqual(page.problems, []);
}

/** The way to play is chosen and remembered. Settings opened in a pause wait with everything that would change the run. */
export async function waysToPlay({ open }) {
  const page = await open({ isDrawn: true, choices: { quality: 'low' } });
  const measure = () => page.locator('.time').innerText();
  const state = () => page.evaluate(() => (({ game, choices, store }) => ({ mode: game.session?.mode, phase: game.phase, jump: game.flow.jump, wanted: (choices ?? store.choices).jump }))(window.moverush));
  await press(page, 'Main dengan papan kekunci');
  await phase(page, 'playing');
  assert.match(await measure(), /^\d+ m$/);
  await phase(page, 'result', 40000);
  await page.getByText('tanpa had').waitFor();
  await press(page, 'Menu utama');

  await press(page, '60 saat');
  await page.reload();
  await page.locator('.option[aria-pressed="true"]', { hasText: '60 saat' }).waitFor();
  await press(page, 'Main dengan papan kekunci');
  await phase(page, 'playing');
  await makeHarmless(page);
  assert.match(await measure(), /^(1:00|0:5\d)$/);
  await page.keyboard.press('Escape');
  await press(page, 'Tetapan');
  await press(page, 'Angkat dua tangan');
  assert.deepEqual(await state(), { mode: 'timed60', phase: 'paused', jump: 'hop', wanted: 'hands' });
  await page.keyboard.press('Escape');
  await page.getByRole('heading', { name: 'Berhenti sekejap' }).waitFor();
  assert.equal((await state()).phase, 'paused');
  await press(page, 'Sambung');
  await phase(page, 'playing');
  assert.equal((await state()).jump, 'hop');
  await page.evaluate(() => (window.moverush.game.session.run.tick = 2999));
  await phase(page, 'result');
  await page.getByRole('heading', { name: 'Sampai ke penamat!' }).waitFor();
  await press(page, 'Main lagi');
  await phase(page, 'playing');
  assert.equal((await state()).jump, 'hands', 'the next run takes the choice over');
  assert.deepEqual(Object.keys(await page.evaluate(() => JSON.parse(localStorage.getItem('moverush.records.1')))).sort(), ['quick', 'timed60']);
  assert.deepEqual(page.problems, []);
}

/** A full board, with the longest names and the own place below it. */
async function pretendServer(page) {
  const entry = rank => ({ rank, display_name: 'Pelari Paling Pantas'.slice(0, 21 - rank) + 'W'.repeat(rank - 1), coins: 1234 - rank * 17 });
  const answers = {
    '/auth/login': { access_token: 'x', refresh_token: null, expires_in: 900, player_id: 'p', display_name: 'Pelari Paling Pantas' },
    '/leaderboards': { items: Array.from({ length: 10 }, (_, index) => entry(index + 1)) },
    '/challenges/current': { ends_at: '2030-01-07T00:00:00Z' },
    '/leaderboards/me': { me: { rank: 1384, display_name: 'Pelari Paling Pantas', coins: 7 } }
  };
  await page.route('**/api/v1/**', route => route.fulfill({ json: answers[new URL(route.request().url()).pathname.replace('/api/v1', '')] }));
}

/** Every button can be reached on a phone, a laptop and a television. */
async function sizes({ open, out }, width, height) {
  const page = await open({ viewport: { width, height } });
  const check = async name => {
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${out}${name}-${width}.png` });
    const outside = await page.evaluate(() =>
      [...document.querySelectorAll('button')]
        .filter(item => {
          const box = item.getBoundingClientRect();
          const scrolls = item.closest('.choices, .panel, .challenge');
          const isWide = !item.closest('.journey') && (box.left < 0 || box.right > innerWidth + 1);
          return isWide || (!scrolls && (box.top < 0 || box.bottom > innerHeight + 1));
        })
        .map(item => item.textContent)
        .concat(
          // Text in the middle of its panel can leave it at the top too, where nothing scrolls to it.
          [...document.querySelectorAll('.lead')]
            .filter(lead => {
              const { top, bottom } = lead.getBoundingClientRect();
              return [...lead.querySelectorAll('h1, p, button')].some(item => item.getBoundingClientRect().top < top - 1 || item.getBoundingClientRect().bottom > bottom + 1);
            })
            .map(lead => `cut off beside the runner: ${lead.querySelector('h1').textContent}`)
        )
    );
    assert.deepEqual(outside, [], `${name} at ${width}x${height}`);
  };
  const everyWorld = async name => {
    for (const card of await page.locator('.card').all()) {
      await card.focus();
      await check(name);
    }
  };
  await check('home');
  await press(page, 'Mula lari');
  await check('setup');
  await press(page, 'Menu utama');
  await press(page, 'Pilih dunia');
  await check('worlds');
  await everyWorld('worlds');
  await press(page, 'Menu utama');
  await press(page, 'Pilih pelari');
  await check('runners');
  await press(page, 'Selesai');
  await pretendServer(page);
  await press(page, 'Cabaran minggu ini');
  await press(page, 'Log masuk untuk berlari');
  await press(page, 'Daftar akaun');
  await check('register');
  await page.locator('.other button').click();
  await page.getByLabel('Nama pengguna').fill('pelari');
  await page.getByLabel('Kata laluan').fill('rahsia');
  await page.keyboard.press('Enter');
  await page.getByRole('row', { name: '1384' }).waitFor();
  await page.getByText('Minggu ini tamat pada').waitFor();
  await check('challenge');
  await press(page, 'Menu utama');
  await press(page, 'Tetapan');
  await page.getByRole('heading', { name: 'Tetapan' }).waitFor();
  await check('settings');
  await press(page, 'English');
  await press(page, 'Done');
  await check('home-en');
  await press(page, 'Choose a world');
  await everyWorld('worlds-en');
  await press(page, 'Main menu');
  await press(page, 'Choose a runner');
  await check('runners-en');
  await press(page, 'Done');
  await press(page, 'Play with the keyboard');
  await phase(page, 'crashed', 40000);
  await phase(page, 'result');
  await check('result');
  assert.deepEqual(page.problems, []);
  await page.context().close();
}

/** The game fills the screen on request. Leaving it in the middle of a run is a break and not a crash. */
export async function fullScreen({ open }) {
  const page = await open();
  const isFull = () => page.evaluate(() => document.fullscreenElement !== null);
  await press(page, 'Skrin penuh');
  await page.waitForFunction(() => document.fullscreenElement);
  await press(page, 'Main dengan papan kekunci');
  await phase(page, 'playing', 9000);
  assert.equal(await isFull(), true, 'a run stays in the full screen');
  await page.keyboard.press('f');
  await phase(page, 'paused', 2000);
  assert.equal(await isFull(), false);
  await press(page, 'Menu utama');
  await page.keyboard.press('f');
  await page.waitForFunction(() => document.fullscreenElement);
  await press(page, 'Tetapan');
  await press(page, 'Keluar dari skrin penuh');
  await page.getByRole('button', { name: 'Skrin penuh', exact: true }).waitFor();
  assert.equal(await isFull(), false);
  // A change of the language builds the page again, and nobody wants to look for their place then.
  const place = () => page.evaluate(() => [document.querySelector('.choices').scrollTop, document.activeElement.textContent]);
  await press(page, 'English');
  await page.locator('.choices').evaluate(list => list.scrollTo({ top: 300 }));
  await page.evaluate(() => [...document.querySelectorAll('.choices button')].find(item => item.textContent === 'Bahasa Melayu').focus({ preventScroll: true }));
  const before = await place();
  await page.keyboard.press('Enter');
  await page.getByRole('heading', { name: 'Tetapan' }).waitFor();
  assert.deepEqual(await place(), before);
  assert.deepEqual(page.problems, []);
}

/** One good run earns the stamp of its world, the second stamp opens new clothes, and both are still there afterwards. */
export async function stamps({ open, out }) {
  const page = await open({ choices: { quality: 'low', world: 'sawah' }, viewport: { width: 1366, height: 768 } });
  const closed = page.locator('.clothes [aria-disabled="true"]');
  const runWith = async (world, coins) => {
    await press(page, 'Pilih dunia');
    await page.locator('.card', { hasText: world }).click();
    await press(page, 'Main dengan papan kekunci');
    await phase(page, 'playing', 9000);
    await page.evaluate(count => (window.moverush.game.session.run.coins = count), coins);
    await phase(page, 'result', 60000);
  };
  await press(page, 'Pilih pelari');
  assert.equal(await closed.count(), 3);
  await page.locator('.clothes button', { hasText: 'Bunga raya' }).click({ force: true });
  assert.equal(await page.evaluate(() => window.moverush.store.choices.outfit), 'own', 'closed clothes stay in the wardrobe');
  await press(page, 'Selesai');

  await runWith('Sawah Sprint', 0);
  await page.getByText(/syiling lagi untuk cop Kedah/).waitFor();
  assert.deepEqual(await page.evaluate(() => window.moverush.store.stamps), []);
  await press(page, 'Menu utama');
  await runWith('Sawah Sprint', 40);
  await page.getByText('Cop baharu: Kedah', { exact: true }).waitFor();
  assert.equal(await page.getByText('Pakaian baharu').count(), 0);
  await press(page, 'Menu utama');
  await runWith('Metro Rush', 41);
  await page.getByText('Cop baharu: Kuala Lumpur', { exact: true }).waitFor();
  await page.getByText('Pakaian baharu: Bunga raya').waitFor();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}stamp.png` });

  await page.reload();
  await press(page, 'Pilih dunia');
  assert.equal(await page.locator('.card .stamp').count(), 2);
  await press(page, 'Menu utama');
  await press(page, 'Pilih pelari');
  assert.equal(await closed.count(), 2);
  await page.locator('.clothes button', { hasText: 'Bunga raya' }).click();
  await page.reload();
  assert.equal(await page.evaluate(() => window.moverush.store.choices.outfit), 'raya');
  assert.deepEqual(page.problems, []);
}

export const phoneUpright = tools => sizes(tools, 390, 844);
export const phoneSideways = tools => sizes(tools, 844, 390);
export const laptop = tools => sizes(tools, 1366, 768);
export const television = tools => sizes(tools, 3840, 2160);

/** A quarter of an hour of runs with the camera. Only on request: node e2e/run.mjs longSession */
export async function longSession({ open }, minutes = Number(process.env.MINUTES ?? 15)) {
  const page = await open({ hasCamera: true, viewport: SCREEN });
  await startRun(page);
  await page.evaluate(() => window.drawn.person.march(150));
  const look = () =>
    page.evaluate(() => {
      const { diagnostics, game } = window.moverush;
      const { posesPerSecond, poseAgeP95, responseP95, frameP95, frameP99 } = diagnostics.numbers(performance.now() / 1000);
      const heap = Math.round(performance.memory.usedJSHeapSize / 1e6);
      return { phase: game.phase, posesPerSecond, poseAgeP95, responseP95, frameP95, frameP99, heap, ...diagnostics.memory };
    });
  const names = ['left', 'right', 'jump', 'duck'];
  const start = Date.now();
  const end = start + minutes * 60000;
  const looks = [];
  let runs = 1;
  for (let i = 0; Date.now() < end; i++) {
    await move(page, names[i % 4]);
    await page.waitForTimeout(1500);
    if ((await page.evaluate(() => window.moverush.game.phase)) === 'result') {
      await press(page, 'Main lagi');
      await phase(page, 'playing', 15000);
      runs++;
    }
    if (i % 10 === 0) looks.push({ minute: +((Date.now() - start) / 60000).toFixed(1), ...(await look()) });
  }
  assert.deepEqual(page.problems, []);
  const list = `  ${runs} runs\n${looks.map(item => `  ${JSON.stringify(item)}`).join('\n')}`;
  // The first minutes load the sounds and the shapes of the world.
  const settled = looks[Math.min(6, looks.length - 1)];
  assert.ok(looks.every(item => item.posesPerSecond >= 25), `keeps at least 25 poses per second\n${list}`);
  assert.ok(looks.at(-1).heap < settled.heap + 60, `the memory does not grow\n${list}`);
  assert.equal(looks.at(-1).geometries, settled.geometries, list);
  return list;
}

/** The first result has effects that the graphics card has never drawn. The camera must not wait for them for long. */
export async function measureFirstResult({ open, isWithoutCard }) {
  const page = await open({ hasCamera: true });
  await startRun(page);
  await page.evaluate(() => {
    const { game } = window.moverush;
    const see = game.see.bind(game);
    window.poses = [];
    game.see = (pose, now) => {
      window.poses.push(performance.now());
      see(pose, now);
    };
  });
  await phase(page, 'crashed', 60000);
  await phase(page, 'result');
  await page.waitForTimeout(1500);
  const longest = await page.evaluate(() => Math.round(Math.max(...window.poses.slice(1).map((time, i) => time - window.poses[i]))));
  if (!isWithoutCard) assert.ok(longest < 400, `no pose for ${longest} ms`);
  assert.deepEqual(page.problems, []);
  return `  longest time without a pose ${longest} ms`;
}

/** Thirty-two movements in a mixed order through the real model while the player marches. */
export async function measureMovements({ open, isWithoutCard }) {
  const page = await open({ hasCamera: true, ...(isWithoutCard ? {} : { viewport: SCREEN }) });
  await startRun(page);
  await makeHarmless(page);
  await page.evaluate(() => {
    window.seen = [];
    const { game } = window.moverush;
    const before = game.onEvent;
    game.onEvent = event => {
      if (event.type === 'move') window.seen.push({ command: event.command, at: performance.now() / 1000 });
      before(event);
    };
    window.drawn.person.march(150);
  });
  await page.waitForTimeout(1200);
  const commands = { left: 1, right: 2, jump: 3, duck: 4 };
  const order = [0, 1, 2, 3, 1, 0, 3, 2, 2, 1, 3, 0, 0, 2, 1, 3, 3, 0, 1, 2, 1, 3, 2, 0, 2, 3, 0, 1, 0, 1, 3, 2].map(i => Object.keys(commands)[i]);
  const asked = [];
  for (const name of order) {
    asked.push({ command: commands[name], at: await move(page, name) });
    await page.waitForTimeout(1350);
  }
  const { seen, numbers, lane } = await page.evaluate(() => ({
    seen: window.seen,
    numbers: window.moverush.diagnostics.numbers(performance.now() / 1000),
    lane: window.moverush.game.phase
  }));
  const delays = [];
  const rest = seen.filter(({ command }) => command <= 4);
  for (const { command, at } of asked) {
    const index = rest.findIndex(item => item.command === command && item.at > at && item.at < at + 1.2);
    if (index >= 0) delays.push(Math.round((rest.splice(index, 1)[0].at - at) * 1000));
  }
  // Coming back from a lean returns the runner to the middle in this style of steering.
  const wrong = rest.filter(({ command, at }) => !asked.some(item => at > item.at && at < item.at + 1.35 && ((item.command === 1 && command === 2) || (item.command === 2 && command === 1))));
  delays.sort((a, b) => a - b);
  const note = `  recognised ${delays.length} of ${asked.length}, added ${wrong.length}, phase ${lane}; from the start of a movement p50 ${delays[delays.length >> 1]} ms\n  ${JSON.stringify(numbers)}`;
  console.log(note);
  assert.ok(delays.length >= asked.length * 0.95, 'recognises at least 95%');
  assert.ok(wrong.length <= asked.length * 0.05, 'adds next to nothing');
  if (!isWithoutCard) {
    assert.ok(numbers.posesPerSecond >= 25, 'at least 25 poses per second');
    assert.ok(numbers.responseP95 < 100, 'shown within 100 ms');
    assert.ok(numbers.frameP95 < 20, '60 pictures per second');
  }
  assert.deepEqual(page.problems, []);
}

/** Measures what comes out of the page and counts what is being played. */
const listenIn = page =>
  page.addInitScript(() => {
    const heard = (window.heard = { contexts: 0, long: 0, analyser: null });
    const { connect } = AudioNode.prototype;
    AudioNode.prototype.connect = function (to, ...rest) {
      if (to instanceof AudioDestinationNode) {
        heard.contexts++;
        heard.analyser = new AnalyserNode(this.context, { fftSize: 8192 });
        connect.call(this, heard.analyser);
      }
      return connect.call(this, to, ...rest);
    };
    const { start } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (...times) {
      // Bars of music and the sound of a place. The answers to the player are shorter.
      if (this.buffer.duration > 3) {
        heard.long++;
        this.addEventListener('ended', () => heard.long--);
      }
      return start.apply(this, times);
    };
    heard.decibels = () => {
      const samples = new Float32Array(8192);
      heard.analyser?.getFloatTimeDomainData(samples);
      return 20 * Math.log10(Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length) + 1e-6);
    };
  });

const louder = (page, than, timeout = 8000) => page.waitForFunction(limit => window.heard.decibels() > limit, than, { timeout, polling: 50 });
const softer = (page, than, timeout = 3000) => page.waitForFunction(limit => window.heard.decibels() < limit, than, { timeout, polling: 50 });

/** Nothing sounds before the first touch, every volume is kept, and the music follows the run without piling up. */
export async function sound({ open }) {
  const page = await open();
  await listenIn(page);
  await page.reload();
  await page.getByRole('button', { name: 'Mula lari' }).waitFor();
  assert.equal(await page.evaluate(() => window.heard.contexts), 0);
  await page.keyboard.press('ArrowDown');
  await louder(page, -45);
  assert.equal(await page.evaluate(() => window.heard.contexts), 1);

  await page.keyboard.press('KeyM');
  await softer(page, -100);
  await page.getByRole('button', { name: 'Hidupkan bunyi' }).waitFor();
  await page.reload();
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(2500);
  assert.ok((await page.evaluate(() => window.heard.decibels())) < -100, 'still muted after a reload');
  await press(page, 'Hidupkan bunyi');
  await louder(page, -45);

  await press(page, 'Tetapan');
  await page.getByRole('slider', { name: 'Muzik' }).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.getByRole('slider', { name: 'Bunyi latar' }).fill('0');
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('moverush.choices.1')));
  assert.deepEqual([kept.music, kept.ambience, kept.isMuted], [9, 0, false]);
  await press(page, 'Selesai');

  const song = () => page.evaluate(() => window.moverush.sound.desk.music.song);
  await press(page, 'Main dengan papan kekunci');
  await phase(page, 'countdown');
  await page.waitForTimeout(1200);
  const during = await page.evaluate(() => [window.moverush.game.phase, window.moverush.sound.desk.music.song]);
  assert.deepEqual(during, ['countdown', null], 'the countdown is heard alone');
  await phase(page, 'playing');
  await makeHarmless(page);
  await louder(page, -35, 1000);
  for (let i = 0; i < 3; i++) {
    await page.waitForTimeout(2600);
    await page.keyboard.press('Escape');
    await phase(page, 'paused');
    await softer(page, -70);
    assert.equal(await song(), null, 'no groove while the run rests');
    await page.keyboard.press('Escape');
    await phase(page, 'playing');
    await louder(page, -35, 1000);
  }
  // Two bars whose ends overlap, and the place. The place has two sounds only while one turns into the other.
  assert.ok((await page.evaluate(() => window.heard.long)) <= 4, 'nothing piles up');

  await page.evaluate(() => Object.defineProperty(window.moverush.game.session.run, 'isHitBy', { value: () => true }));
  await phase(page, 'crashed', 20000);
  assert.equal(await page.waitForFunction(() => window.moverush.sound.desk.music.song === null, null, { timeout: 300 }).then(() => true), true);
  await phase(page, 'result');
  await softer(page, -45);
  await page.waitForFunction(() => window.moverush.sound.desk.music.song === 'home', null, { timeout: 5000 });
  await press(page, 'Main lagi');
  await phase(page, 'playing');
  assert.equal(await song(), 'sawah');
  assert.ok((await page.evaluate(() => window.heard.long)) <= 5, 'a new run does not lie over the old one');
  assert.deepEqual(page.problems, []);
}
