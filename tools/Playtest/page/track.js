// Draws the run. It decides nothing: everything it shows comes from the game.
const LANE = 2.3;
const SIGHT = 75;
const [BLOCK, LOW, HIGH] = [1, 2, 3];
const LANE_TIME = 0.16, JUMP_TIME = 0.72;

export class Track {
  constructor(canvas) {
    this.canvas = canvas;
    this.pen = canvas.getContext('2d');
    this.course = { rows: [], coins: [] };
    this.x = 0;
    this.airSince = -1;
    this.taken = [];
    this.before = null;
  }

  start(course) {
    this.course = { rows: course.rows.map(r => ({ z: r.mm / 1000, hazards: [...r.hazards] })), coins: course.coins.map(c => ({ z: c.mm / 1000, lane: c.lane, air: c.air })) };
    this.before = null;
    this.taken = [];
  }

  // A camera behind and above the runner, tilted down a little.
  at(x, y, z) {
    const back = z + 5.6, up = y - 3.3, sin = 0.2, cos = 0.98;
    const depth = back * cos - up * sin;
    const scale = this.zoom / Math.max(depth, 0.35);
    return [this.width / 2 + (x - this.x * 0.45) * scale, this.horizon - (up * cos + back * sin) * scale, scale];
  }

  shape(points, colour) {
    const pen = this.pen;
    pen.beginPath();
    points.forEach((p, i) => { const [x, y] = this.at(...p); i ? pen.lineTo(x, y) : pen.moveTo(x, y); });
    pen.closePath();
    pen.fillStyle = colour;
    pen.fill();
  }

  box(left, right, low, high, front, back, colours) {
    front = Math.max(front, -4.6);
    if (back <= front) return;
    this.shape([[left, high, front], [right, high, front], [right, high, back], [left, high, back]], colours[1]);
    if (left > this.x * 0.45) this.shape([[left, low, front], [left, high, front], [left, high, back], [left, low, back]], colours[2]);
    if (right < this.x * 0.45) this.shape([[right, low, front], [right, high, front], [right, high, back], [right, low, back]], colours[2]);
    this.shape([[left, low, front], [right, low, front], [right, high, front], [left, high, front]], colours[0]);
  }

  // Up means jump, down means duck, a cross means go around.
  sign(x, y, z, kind) {
    const [cx, cy, s] = this.at(x, y, z), pen = this.pen, r = 0.3 * s;
    pen.strokeStyle = '#fff';
    pen.lineWidth = 0.13 * s;
    pen.lineCap = pen.lineJoin = 'round';
    pen.beginPath();
    if (kind === BLOCK) {
      pen.moveTo(cx - r, cy - r); pen.lineTo(cx + r, cy + r); pen.moveTo(cx + r, cy - r); pen.lineTo(cx - r, cy + r);
    } else {
      const d = kind === LOW ? 1 : -1;
      pen.moveTo(cx - r, cy + d * r * 0.5); pen.lineTo(cx, cy - d * r * 0.5); pen.lineTo(cx + r, cy + d * r * 0.5);
    }
    pen.stroke();
  }

  draw(run, now, step) {
    const canvas = this.canvas, pen = this.pen, dense = Math.min(devicePixelRatio, 2);
    const width = Math.round(canvas.clientWidth * dense), height = Math.round(canvas.clientHeight * dense);
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    this.width = width; this.height = height; this.horizon = height * 0.46; this.zoom = Math.min(height * 1.05, width * 0.95);
    const far = run ? run.mm / 1000 : 0;
    const goal = run ? (run.lane - 1) * LANE : 0;
    this.x += Math.max(-1, Math.min(1, (goal - this.x) / 0.02)) * Math.min(Math.abs(goal - this.x), LANE * step / LANE_TIME);

    const sky = pen.createLinearGradient(0, 0, 0, height * 0.4);
    sky.addColorStop(0, '#5fb9e6'); sky.addColorStop(1, '#fbe6c0');
    pen.fillStyle = sky; pen.fillRect(0, 0, width, height);
    this.skyline(far);
    const ground = this.at(0, 0, SIGHT)[1];
    pen.fillStyle = '#7fb069'; pen.fillRect(0, ground, width, height - ground);
    this.road(far);
    this.things(run, far, now);
  }

  skyline(far) {
    const pen = this.pen, base = this.at(0, 0, SIGHT)[1] + 2, unit = this.height * 0.045;
    [['#b9c6d8', 5.2, 0.12], ['#93a9c4', 3.4, 0.3]].forEach(([colour, tall, speed], layer) => {
      pen.fillStyle = colour;
      const wide = unit * 1.7, shift = (far * speed * unit * 0.12) % wide, first = Math.floor(far * speed * 0.12 / 1.7);
      for (let i = -1; i * wide < this.width + wide * 2; i++) {
        const pick = Math.abs(Math.sin((i + first + layer * 31) * 12.9898) * 43758.5453) % 1;
        const top = unit * (1 + pick * tall), x = i * wide - shift;
        pen.beginPath(); pen.roundRect(x, base - top, wide * (0.62 + pick * 0.3), top, [wide * 0.3 * pick, wide * 0.1, 0, 0]); pen.fill();
      }
    });
  }

  road(far) {
    const edge = LANE * 1.5;
    this.shape([[-edge - 0.5, 0, -4.8], [edge + 0.5, 0, -4.8], [edge + 0.5, 0, SIGHT], [-edge - 0.5, 0, SIGHT]], '#f6f4ea');
    this.shape([[-edge, 0, -4.8], [edge, 0, -4.8], [edge, 0, SIGHT], [-edge, 0, SIGHT]], '#4f86a8');
    for (let z = -(far % 8) - 8; z < SIGHT; z += 8) {
      if (z + 4 > -4.8) this.shape([[-edge, 0, Math.max(z, -4.8)], [edge, 0, Math.max(z, -4.8)], [edge, 0, z + 4], [-edge, 0, z + 4]], '#578fb2');
    }
    for (const x of [-LANE / 2, LANE / 2]) {
      for (let z = -(far % 4) - 4; z < SIGHT; z += 4) {
        if (z + 2 > -4.8) this.shape([[x - 0.05, 0, Math.max(z, -4.8)], [x + 0.05, 0, Math.max(z, -4.8)], [x + 0.05, 0, z + 2], [x - 0.05, 0, z + 2]], '#e4f3f8');
      }
    }
  }

  things(run, far, now) {
    const list = [];
    const near = z => z > -4.4 && z < SIGHT;
    for (let i = Math.floor((far - 5) / 7); i * 7 < far + SIGHT; i++) {
      const z = i * 7 - far;
      if (near(z)) list.push([z, () => { this.tree(-LANE * 1.5 - 2.6 - (i * i % 3), z, i); this.tree(LANE * 1.5 + 2.6 + (i * i % 4), z, i + 1); }]);
    }
    for (const row of this.course.rows) {
      const z = row.z - far;
      if (z < SIGHT && z > -6) row.hazards.forEach((kind, lane) => kind && list.push([z, () => this.hazard(kind, (lane - 1) * LANE, z)]));
    }
    for (const coin of this.course.coins) {
      const z = coin.z - far;
      if (!coin.gone && near(z)) list.push([z, () => this.coin((coin.lane - 1) * LANE, coin.air ? 2.1 : 0.9, z, now + coin.z)]);
    }
    this.collect(run, far, now);
    list.push([0, () => this.runner(run, far, now)]);
    list.sort((a, b) => b[0] - a[0]);
    list.forEach(item => item[1]());
    this.taken = this.taken.filter(t => now - t < 0.35);
    for (const t of this.taken) this.ring((now - t) / 0.35);
  }

  // The game counts the coins. The one that the runner just passed in this lane is the one that counted.
  collect(run, far, now) {
    if (!run) return;
    const more = this.before ? run.coins - this.before.coins : 0;
    if (more > 0) {
      this.course.coins.filter(c => !c.gone && c.z <= far + 0.2).slice(-more).forEach(c => { c.gone = true; });
      this.taken.push(now);
    }
    this.before = { coins: run.coins };
  }

  tree(x, z, seed) {
    const tall = 2.2 + (seed * 7 % 5) * 0.35;
    const [bx, by, s] = this.at(x, 0, z), [, top] = this.at(x, tall, z), pen = this.pen;
    pen.strokeStyle = '#8a6a4f'; pen.lineWidth = 0.22 * s; pen.lineCap = 'round';
    pen.beginPath(); pen.moveTo(bx, by); pen.lineTo(bx, top); pen.stroke();
    pen.fillStyle = seed % 3 ? '#3f8f63' : '#58a56a';
    for (const [dx, dy, r] of [[-0.55, 0, 0.75], [0.55, 0.1, 0.7], [0, 0.55, 0.85]]) {
      pen.beginPath(); pen.arc(bx + dx * s, top - dy * s, r * s, 0, 7); pen.fill();
    }
  }

  hazard(kind, x, z) {
    const w = LANE * 0.44, coral = ['#ef6351', '#ff8f7d', '#b93f33'];
    if (kind === BLOCK) {
      this.box(x - w, x + w, 0, 2.3, z - 1.5, z + 1.5, coral);
      if (z - 1.5 > -3) this.sign(x, 1.3, z - 1.5, kind);
    } else if (kind === LOW) {
      this.box(x - w, x + w, 0, 0.85, z - 0.3, z + 0.3, coral);
      if (z > -3) this.sign(x, 0.45, z - 0.3, kind);
    } else {
      const post = ['#1d2258', '#39408a', '#12163d'];
      this.box(x - w, x - w + 0.14, 0, 2.5, z - 0.1, z + 0.1, post);
      this.box(x + w - 0.14, x + w, 0, 2.5, z - 0.1, z + 0.1, post);
      this.box(x - w, x + w, 1.25, 2.5, z - 0.3, z + 0.3, coral);
      if (z > -3) this.sign(x, 1.9, z - 0.3, kind);
    }
  }

  coin(x, y, z, turn) {
    const [cx, cy, s] = this.at(x, y, z), pen = this.pen, wide = Math.abs(Math.cos(turn * 3)) * 0.3 + 0.05;
    pen.fillStyle = '#d9940f'; pen.beginPath(); pen.ellipse(cx + 0.04 * s, cy, wide * s, 0.34 * s, 0, 0, 7); pen.fill();
    pen.fillStyle = '#ffc53d'; pen.beginPath(); pen.ellipse(cx, cy, wide * s, 0.34 * s, 0, 0, 7); pen.fill();
  }

  ring(t) {
    const [x, y, s] = this.at(this.x, 1.2, 0), pen = this.pen;
    pen.strokeStyle = `rgba(255, 197, 61, ${1 - t})`; pen.lineWidth = 0.12 * s;
    pen.beginPath(); pen.arc(x, y, (0.6 + t * 1.2) * s, 0, 7); pen.stroke();
  }

  runner(run, far, now) {
    const x = this.x, moving = run && run.moving, stumble = run && run.stumble;
    if (!run || !run.air) this.airSince = -1; else if (this.airSince < 0) this.airSince = now;
    const t = this.airSince < 0 ? 0 : Math.min((now - this.airSince) / JUMP_TIME, 1);
    const up = 4 * 1.5 * t * (1 - t), duck = run && run.slide ? 0.5 : 0;
    const swing = moving && !up ? Math.sin(far * 2.6) : 0, tilt = stumble ? Math.sin(now * 22) * 0.12 : 0;
    const hip = 0.95 - duck * 0.95 + up, neck = hip + 0.62 - duck * 0.45, head = neck + 0.3;
    const line = (a, b, wide, colour) => {
      const p = this.at(...a), q = this.at(...b), pen = this.pen;
      pen.strokeStyle = colour; pen.lineWidth = wide * p[2]; pen.lineCap = 'round';
      pen.beginPath(); pen.moveTo(p[0], p[1]); pen.lineTo(q[0], q[1]); pen.stroke();
    };
    const [sx, sy, s] = this.at(x, 0, 0);
    this.pen.fillStyle = 'rgba(18, 22, 61, .3)';
    this.pen.beginPath(); this.pen.ellipse(sx, sy, 0.5 * s * (1 - up * 0.2), 0.14 * s, 0, 0, 7); this.pen.fill();
    for (const side of [-1, 1]) {
      const lift = Math.max(0, swing * side) * 0.45, foot = up + (up ? 0.25 : lift), knee = (hip + foot) / 2 + 0.06;
      const step = up ? 0.2 * side : swing * side * 0.25;
      line([x + side * 0.16, hip, 0], [x + side * 0.19, knee, step], 0.25, '#1d2258');
      line([x + side * 0.19, knee, step], [x + side * 0.17, foot + 0.1, step - lift * 0.8], 0.19, '#1d2258');
      line([x + side * 0.17, foot + 0.08, step - lift * 0.8], [x + side * 0.2, foot + 0.08, step + 0.12 - lift * 0.8], 0.2, '#f6f4ea');
      const hand = neck - 0.45 + (up ? 0.7 : -swing * side * 0.16);
      line([x + side * 0.27 + tilt, neck - 0.02, 0], [x + side * 0.46 + tilt, (neck + hand) / 2 - 0.08, 0], 0.17, '#1f9e98');
      line([x + side * 0.46 + tilt, (neck + hand) / 2 - 0.08, 0], [x + side * 0.42 + tilt, hand, 0.15], 0.13, '#c98f68');
    }
    line([x, hip + 0.05, 0], [x + tilt, neck - 0.08, 0], 0.55, stumble ? '#ef6351' : '#25b5ad');
    line([x - 0.2, hip + 0.3, -0.05], [x + 0.2, hip + 0.3, -0.05], 0.08, '#ffc53d');
    const [hx, hy, hs] = this.at(x + tilt, head, 0);
    this.pen.fillStyle = '#2f2430'; this.pen.beginPath(); this.pen.arc(hx, hy, 0.24 * hs, 0, 7); this.pen.fill();
  }
}
