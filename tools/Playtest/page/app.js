// Sends keys and camera pictures to the game and shows what it answers.
import { Track } from './track.js';

const $ = id => document.getElementById(id);
const track = new Track($('track'));
const picture = document.createElement('canvas');
const lens = picture.getContext('2d', { willReadFrequently: true });
const video = $('video');
// Pairs of joints of the pose: shoulders, hips, knees, ankles, wrists, left before right.
const BONES = [[0, 1], [2, 3], [0, 2], [1, 3], [2, 4], [4, 6], [3, 5], [5, 7], [0, 8], [1, 9]];

let socket, state = {}, before = {}, isPlaying = false, asked = false, rate = { time: 0, poses: 0, value: 0 };
let sound = null, isLoud = true, slow = 0;
// True from "play again" until the game stops reporting the finished run.
let isOver = false;
// Milliseconds for which the hit stays visible before the result covers it, and when it happened.
const SHOW_HIT = 1100;
let ended = 0;
// With fewer than 15 poses a second, quick movements are easily missed.
const SLOW = 65;

const tell = text => socket.readyState === WebSocket.OPEN && socket.send(text);
const choice = name => document.querySelector(`input[name=${name}]:checked`).value;

function connect() {
  socket = new WebSocket(`ws://${location.host}/play`);
  socket.binaryType = 'arraybuffer';
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.course) track.start(message.course); else follow(message);
  };
  socket.onclose = () => {
    stopCamera();
    showMenu();
    $('camera').disabled = $('keyboard').disabled = true;
    $('note').textContent = 'Program ujian tidak berjalan. Mulakan semula program itu, kemudian muat semula halaman ini.';
  };
}

// ---- Camera

async function startCamera() {
  const note = $('note');
  $('camera').disabled = true;
  note.textContent = 'Pelayar akan bertanya sama ada halaman ini boleh menggunakan kamera. Pilih "Benarkan".';
  try {
    video.srcObject = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }, audio: false });
    await video.play();
  } catch (problem) {
    note.textContent = {
      NotAllowedError: 'Kamera tidak dibenarkan. Benarkan kamera untuk halaman ini dalam tetapan pelayar, atau main dengan papan kekunci.',
      NotFoundError: 'Tiada kamera ditemui. Sambungkan kamera dan cuba lagi, atau main dengan papan kekunci.',
      NotReadableError: 'Kamera sedang digunakan oleh program lain. Tutup program itu dan cuba lagi.'
    }[problem.name] ?? `Kamera tidak dapat dimulakan: ${problem.message}`;
    return;
  } finally {
    $('camera').disabled = false;
  }

  video.srcObject.getVideoTracks()[0].onended = () => { leave(); note.textContent = 'Kamera terputus. Sambungkan semula dan cuba lagi.'; };
  // The networks look at 256 by 256 pixels of a player. More would only take longer.
  picture.height = Math.min(360, video.videoHeight);
  picture.width = Math.round(video.videoWidth * picture.height / video.videoHeight);
  document.querySelector('.picture').style.aspectRatio = `${picture.width} / ${picture.height}`;
  const isMirrored = $('mirrored').checked;
  video.classList.toggle('flipped', !isMirrored);
  choose();
  tell(`camera ${picture.width} ${picture.height} ${isMirrored ? 'mirrored' : 'plain'}`);
  play();
  video.requestVideoFrameCallback(look);
}

function look() {
  if (!video.srcObject) return;
  video.requestVideoFrameCallback(look);
  // Pictures that wait here would only be older.
  if (socket.bufferedAmount > 0) return;
  lens.drawImage(video, 0, 0, picture.width, picture.height);
  socket.send(lens.getImageData(0, 0, picture.width, picture.height).data);
}

function stopCamera() {
  video.srcObject?.getTracks().forEach(t => t.stop());
  video.srcObject = null;
}

function drawBody(body) {
  const canvas = $('body'), pen = canvas.getContext('2d'), h = canvas.clientHeight, w = canvas.clientWidth;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  pen.clearRect(0, 0, w, h);
  if (!body.points) return;
  const at = i => [w / 2 + body.points[i * 3] * h, (0.5 - body.points[i * 3 + 1]) * h, body.points[i * 3 + 2]];
  pen.lineWidth = 4; pen.lineCap = 'round';
  for (const [a, b] of BONES) {
    const p = at(a), q = at(b);
    pen.strokeStyle = Math.min(p[2], q[2]) > 0.5 ? '#8fd8ee' : 'rgba(143, 216, 238, .3)';
    pen.beginPath(); pen.moveTo(p[0], p[1]); pen.lineTo(q[0], q[1]); pen.stroke();
  }
}

// ---- What the player reads

const PLACE = {
  BodyNotVisible: ['Berdiri di hadapan kamera', 'Seluruh badan perlu kelihatan, dari kepala hingga kaki.'],
  LegsNotVisible: ['Kaki tidak kelihatan', 'Undur, atau condongkan kamera ke bawah.'],
  TooClose: ['Undur sedikit', 'Perlu ruang untuk melompat dan bergerak ke sisi.'],
  TooFar: ['Dekat sedikit', 'Badan anda terlalu kecil dalam gambar.'],
  OffCentre: ['Bergerak ke tengah', 'Berdiri di tengah gambar.'],
  TurnedAway: ['Hadap kamera', 'Kedua-dua bahu perlu kelihatan.'],
  SidesSwapped: ['Pusing menghadap kamera', 'Kamera nampak belakang anda.'],
  Moving: ['Berdiri diam', 'Pengukuran bermula semula apabila anda bergerak.'],
  None: ['Berdiri diam', 'Biarkan tangan di sisi badan.']
};

function moves(body) {
  const lane = choice('lanes') === 'Lean' ? 'Condong' : 'Bergerak';
  return [[1, `${lane} ke kiri`], [2, `${lane} ke kanan`], [4, choice('jump') === 'Hop' ? 'Lompat' : 'Angkat tangan'], [8, 'Tunduk'], [16, 'Lari setempat']]
    .map(([flag, text]) => [text, (body.practised & flag) !== 0]);
}

function messageOf({ body, run }) {
  if (body?.problem) return ['Model pose berhenti', 'Kembali ke menu dan mulakan kamera sekali lagi.'];
  if (run?.done) return null;
  if (body) {
    const count = Math.max(1, Math.ceil(body.countdown));
    switch (body.stage) {
      case 'NoCamera': return ['Kamera sedang dimulakan', ''];
      case 'Searching': case 'Positioning': return PLACE[body.issue];
      case 'Calibrating': return PLACE.None;
      case 'Practice': return ['Cuba setiap gerakan', 'Kembali berdiri tegak selepas setiap satu.'];
      case 'Ready': return ['Berdiri tegak', 'Larian bermula sebentar lagi.'];
      case 'Countdown': return [String(count), 'Mula lari setempat. Pelari berhenti apabila anda berhenti melangkah.'];
      case 'Lost': return body.covered ? ['Ada orang di hadapan anda', 'Larian menunggu.'] : ['Anda tidak kelihatan', 'Kembali ke hadapan kamera. Larian menunggu.'];
      case 'Returning': return ['Berdiri tegak', 'Larian akan bersambung.'];
      case 'Paused': return ['Dijeda', 'Tekan P untuk sambung.'];
      default: return null;
    }
  }
  if (run?.paused) return ['Dijeda', 'Tekan P untuk sambung.'];
  if (run?.countdown > 0) return [String(Math.ceil(run.countdown)), 'Anak panah untuk lorong dan lompat. Tahan anak panah bawah untuk tunduk.'];
  return null;
}

function set(id, text) { if ($(id).textContent !== text) $(id).textContent = text; }

function show() {
  const { body, run } = state, message = isPlaying ? messageOf(state) : null;
  $('message').hidden = !message;
  if (message) { set('title', message[0]); set('advice', message[1]); }
  $('progress').hidden = body?.stage !== 'Calibrating';
  $('progress').value = body?.progress ?? 0;
  const practice = body?.stage === 'Practice';
  $('moves').hidden = !practice;
  if (practice && before.body?.practised !== body.practised || practice && !$('moves').children.length) {
    $('moves').replaceChildren(...moves(body).map(([text, done]) => {
      const item = document.createElement('li');
      item.textContent = done ? `${text} ✓` : text;
      item.className = done ? 'done' : '';
      return item;
    }));
  }
  $('skip').hidden = !practice;
  $('measure').hidden = !body;
  $('pause').hidden = !run || run.done;
  set('pause', run?.paused || body?.stage === 'Paused' ? 'Sambung (P)' : 'Jeda (P)');
  $('score').hidden = !isPlaying || !run || run.done;
  if (run) { set('left', String(Math.ceil(run.left))); set('coins', String(run.coins)); set('cleared', String(run.cleared)); }
  $('mirror').hidden = !isPlaying || !body;
  if (body) {
    const now = performance.now();
    if (now - rate.time > 1000) { rate = { value: Math.round((body.poses - rate.poses) * 1000 / (now - rate.time)), time: now, poses: body.poses }; }
    slow += ((body.milliseconds > SLOW ? 1 : 0) - slow) * 0.02;
    set('eyes', `${Math.max(rate.value, 0)} pose sesaat, model ${Math.round(body.milliseconds)} ms${slow > 0.5 ? '. Komputer perlahan: sambungkan pengecas dan tutup program lain.' : ''}`);
    drawBody(body);
  }
  if (!run?.done) ended = 0;
  else if (isPlaying && $('result').hidden) {
    ended ||= performance.now();
    if (!run.crashed || performance.now() - ended > SHOW_HIT) finish(state);
  }
}

function finish({ run, body }) {
  $('why').textContent = run.crashed ? 'Anda terlanggar halangan' : 'Masa tamat';
  $('resultCoins').textContent = `${run.coins} syiling`;
  const rows = [['Halangan dielak', run.cleared], ['Masa bermain', `${Math.round(120 - run.left)} saat`], ['Jarak dalam permainan', `${Math.floor(run.mm / 1000)} m`]];
  if (body) rows.push(['Kiri / kanan dikesan', `${body.gestures[1]} / ${body.gestures[2]}`], ['Lompat dikesan', body.gestures[3]], ['Tunduk dikesan', body.gestures[4]]);
  $('numbers').replaceChildren(...rows.flatMap(([name, value]) => {
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = name; dd.textContent = value;
    return [dt, dd];
  }));
  $('result').hidden = false;
  $('bar').hidden = true;
  $('again').focus();
}

// ---- Sound

function note(from, to, length, kind = 'triangle', volume = 0.12) {
  if (!sound || !isLoud) return;
  const tone = sound.createOscillator(), gain = sound.createGain(), now = sound.currentTime;
  tone.type = kind;
  tone.frequency.setValueAtTime(from, now); tone.frequency.exponentialRampToValueAtTime(to, now + length);
  gain.gain.setValueAtTime(volume, now); gain.gain.exponentialRampToValueAtTime(0.001, now + length);
  tone.connect(gain).connect(sound.destination);
  tone.start(); tone.stop(now + length);
}

function listen(run, body, old) {
  const last = old.run, count = s => Math.ceil(s?.body ? (s.body.stage === 'Countdown' ? s.body.countdown : 0) : s?.run?.countdown ?? 0);
  const left = count({ run, body });
  if (left > 0 && left !== count(old)) note(520, 520, 0.12);
  if (body && old.body && body.practised !== old.body.practised) note(660, 990, 0.2);
  if (!run || !last || run.mm < last.mm) return;
  if (run.coins > last.coins) note(1180, 1560, 0.1);
  if (run.crashed && !last.crashed) note(190, 70, 0.35, 'sawtooth', 0.16);
  if (run.air && !last.air) note(300, 620, 0.2);
  if (run.slide && !last.slide) note(420, 200, 0.22);
}

// ---- Playing

function choose() { tell(`jump ${choice('jump')}`); tell(`lanes ${choice('lanes')}`); }

function play() {
  sound ??= new AudioContext();
  isPlaying = true;
  asked = false;
  $('moves').replaceChildren();
  $('menu').hidden = $('result').hidden = true;
  $('bar').hidden = false;
  document.activeElement?.blur();
}

function showMenu() {
  isPlaying = false;
  $('menu').hidden = false;
  $('result').hidden = $('bar').hidden = $('score').hidden = $('message').hidden = $('mirror').hidden = true;
}

function leave() { tell('leave'); stopCamera(); showMenu(); }

function pause() {
  const { run, body } = state;
  if (run && !run.done) tell(run.paused || body?.stage === 'Paused' ? 'resume' : 'pause');
}

function follow(message) {
  if (isOver && message.run?.done) message.run = null; else isOver = false;
  before = state;
  state = message;
  if (!isPlaying && !asked && !message.camera) {
    asked = true;
    $('camera').disabled = true;
    $('note').textContent = 'Kamera perlu model pose, dan program ini dimulakan tanpanya.';
  }
  if (isPlaying) listen(state.run, state.body, before);
}

let last = performance.now();
function frame(now) {
  show();
  track.draw(isPlaying ? state.run : null, now / 1000, Math.min((now - last) / 1000, 0.1));
  last = now;
  requestAnimationFrame(frame);
}

const KEYS = { ArrowLeft: 'Left', KeyA: 'Left', ArrowRight: 'Right', KeyD: 'Right', ArrowUp: 'Jump', KeyW: 'Jump', Space: 'Jump', ArrowDown: 'Slide', KeyS: 'Slide' };
addEventListener('keyup', event => { if (KEYS[event.code] === 'Slide') tell('press SlideEnd'); });
addEventListener('blur', () => tell('press SlideEnd'));
addEventListener('keydown', event => {
  if (!isPlaying || !$('result').hidden || event.repeat) return;
  if (event.code === 'KeyP' || event.code === 'Escape') { pause(); return; }
  const isButton = event.target instanceof HTMLButtonElement;
  if (KEYS[event.code] && !(isButton && event.code === 'Space')) { event.preventDefault(); tell(`press ${KEYS[event.code]}`); }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.run && !state.run.done && !state.run.paused) tell('pause');
});

$('camera').onclick = startCamera;
$('keyboard').onclick = () => { tell('keyboard'); play(); };
$('again').onclick = () => { tell(state.body ? 'again' : 'keyboard'); isOver = true; state = { ...state, run: null }; play(); };
$('back').onclick = $('leave').onclick = leave;
$('skip').onclick = event => { tell('skip'); event.currentTarget.blur(); };
$('measure').onclick = event => { tell('measure'); event.currentTarget.blur(); };
$('pause').onclick = event => { pause(); event.currentTarget.blur(); };
$('sound').onclick = event => {
  isLoud = !isLoud;
  event.currentTarget.setAttribute('aria-pressed', String(isLoud));
  event.currentTarget.textContent = `Bunyi: ${isLoud ? 'hidup' : 'mati'}`;
  event.currentTarget.blur();
};

connect();
requestAnimationFrame(frame);
