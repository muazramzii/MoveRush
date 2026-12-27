// Runs inside the page of a browser test, before the game. It replaces the webcam with a drawn person
// that moves on request, so the real pose model and everything after it can be checked without people.
(() => {
  const TORSO = 0.25;
  const GRAVITY = 19.6;
  const SIZE = { width: 640, height: 360 };
  const smooth = x => {
    const t = Math.min(1, Math.max(0, x));
    return t * t * (3 - 2 * t);
  };
  const now = () => performance.now() / 1000;
  const bump = (age, hold, ramp) => smooth(age / ramp) - smooth((age - ramp - hold) / ramp);

  const person = {
    moves: [],
    steps: 0,
    isHidden: false,
    startedAt: 0,
    walks: [],
    /** left, right, jump, duck, bow, hands, or a swipe of the right hand to the left or right. The hold is in seconds. */
    move(name, hold = 0.35) {
      this.moves.push({ name, hold, at: now() });
      return now();
    },
    /** Steps to the side, in upper bodies. First one foot, then the other. */
    step(by, seconds = 0.45) {
      this.walks.push({ by, seconds, at: now() });
      return now();
    },
    march(stepsPerMinute) {
      this.steps = stepsPerMinute;
      this.startedAt = now();
    }
  };

  /** Where the body and each foot stand. */
  function placeOf(time) {
    const place = { body: 0, left: 0, right: 0 };
    for (const { by, seconds, at } of person.walks) {
      const part = (from, to) => by * smooth(((time - at) / seconds - from) / (to - from));
      place.body += part(0.05, 0.95);
      place.left += by < 0 ? part(0, 0.55) : part(0.45, 1);
      place.right += by < 0 ? part(0.45, 1) : part(0, 0.55);
    }
    return place;
  }

  /** The right hand beside the shoulders and above the hips, in upper bodies: lifted, across, and down again. */
  function swiping(age, side) {
    const [near, far] = [-0.15, 1.2];
    const [from, to] = side > 0 ? [near, far] : [far, near];
    const stops = [[0.4, from, 0.75], [0.1, from, 0.75], [0.35, to, 0.85], [0.15, to, 0.85], [0.4, 0.5, -0.05]];
    let [x, y, start] = [0.5, -0.05, 0];
    if (age < 0 || age > 1.4) return null;
    for (const [seconds, nextX, nextY] of stops) {
      const share = smooth((age - start) / seconds);
      x += (nextX - x) * share;
      y += (nextY - y) * share;
      start += seconds;
    }
    return [x, y];
  }

  function shape(time) {
    const shape = { lean: 0, hips: 0, feet: 0, squat: 0, bow: 0, arms: 0, legs: [0, 0], hand: null };
    person.moves = person.moves.filter(move => time - move.at < move.hold + 2);
    for (const { name, hold, at } of person.moves) {
      const age = time - at;
      if (name === 'left' || name === 'right') shape.lean += (name === 'left' ? -0.75 : 0.75) * bump(age, hold, 0.2);
      if (name === 'duck') shape.squat += 0.62 * bump(age, hold, 0.22);
      if (name === 'bow') shape.bow += 0.55 * bump(age, hold, 0.25);
      if (name.startsWith('swipe')) shape.hand = swiping(age, name === 'swipeRight' ? 1 : -1);
      if (name === 'hands') shape.arms += 0.95 * bump(age, hold, 0.3);
      if (name === 'jump') {
        const height = 0.5;
        const flight = 2 * Math.sqrt((2 * height) / GRAVITY);
        const air = age - 0.3;
        const up = air > 0 && air < flight ? (GRAVITY * flight * air) / 2 - (GRAVITY * air * air) / 2 : 0;
        shape.feet += up;
        shape.hips += up - (up > 0 ? 0 : 0.25 * bump(age, 0.02, 0.14) + 0.25 * bump(age - 0.3 - flight, 0.02, 0.12));
      }
    }
    if (person.steps > 0) {
      const swing = Math.sin(((time - person.startedAt) * Math.PI * person.steps) / 60);
      shape.legs = [Math.max(0, swing) * 0.3, Math.max(0, -swing) * 0.3];
      shape.hips += Math.abs(swing) * 0.05;
    }
    return shape;
  }

  function limb(pen, color, size, points) {
    for (const [tone, share] of [
      ['rgba(0,0,0,0.45)', 1.08],
      [color, 1],
      ['rgba(255,255,255,0.12)', 0.45]
    ]) {
      pen.strokeStyle = tone;
      pen.lineWidth = size * share * SIZE.height;
      pen.beginPath();
      points.forEach(point => pen.lineTo(...point));
      pen.stroke();
    }
  }

  function draw(pen, time) {
    const { width, height } = SIZE;
    pen.fillStyle = '#d3c9ba';
    pen.fillRect(0, 0, width, height);
    pen.fillStyle = '#8b6844';
    pen.fillRect(0, height * 0.83, width, height * 0.17);
    pen.fillStyle = '#5b3f2b';
    pen.fillRect(width * 0.77, height * 0.46, width * 0.18, height * 0.39);
    pen.fillStyle = '#7da0b8';
    pen.fillRect(width * 0.07, height * 0.14, width * 0.19, height * 0.26);
    if (person.isHidden) return;
    const { lean, hips, feet, squat, bow, arms, legs, hand } = shape(time);
    pen.lineCap = pen.lineJoin = 'round';
    // To the right of the person, up from the middle, as heights of the picture. A camera shows it swapped.
    const place = placeOf(time);
    const on = (own, x, y) => [width / 2 - (x + own * TORSO) * height, (0.5 - y) * height];
    const at = (x, y) => on(place.body, x, y);
    const lower = hips - squat;
    const angle = Math.PI * arms;
    for (const side of [-1, 1]) {
      const lift = legs[side < 0 ? 0 : 1];
      const hip = at(side * 0.05 + lean * 0.3 * TORSO, 0.02 + lower * TORSO);
      const foot = side < 0 ? place.left : place.right;
      const knee = on((place.body + foot) / 2, side * (0.052 + squat * 0.05), -0.19 + (feet - squat * 0.4 + lift) * TORSO);
      const ankle = on(foot, side * 0.05, -0.4 + (feet + lift) * TORSO);
      limb(pen, '#28406b', 0.075, [hip, knee]);
      limb(pen, '#28406b', 0.06, [knee, ankle]);
      limb(pen, '#f4f4f2', 0.045, [on(foot, side * 0.05, -0.42 + (feet + lift) * TORSO), on(foot, side * 0.068, -0.432 + (feet + lift) * TORSO)]);
    }
    const chest = (x, y) => at(x + lean * TORSO, 0.27 + y + (lower - bow) * TORSO);
    const waist = (x, y) => at(x + lean * 0.3 * TORSO, 0.02 + y + lower * TORSO);
    pen.fillStyle = '#c7362c';
    pen.strokeStyle = 'rgba(0,0,0,0.4)';
    pen.lineWidth = 2;
    pen.beginPath();
    [chest(-0.1, 0.015), chest(0.1, 0.015), waist(0.066, -0.01), waist(-0.066, -0.01)].forEach(point => pen.lineTo(...point));
    pen.closePath();
    pen.fill();
    pen.stroke();
    for (const side of [-1, 1]) {
      const reach = share => [side * (0.09 + (0.035 + 0.26 * Math.sin(angle)) * share), -0.27 * Math.cos(angle) * share];
      if (side > 0 && hand) {
        const [wristX, wristY] = [hand[0] * TORSO, (hand[1] - 1) * TORSO];
        // The elbow hangs a little below the straight way.
        const elbow = chest((0.09 + wristX) / 2 + 0.02, wristY / 2 - 0.04);
        limb(pen, '#c7362c', 0.05, [chest(0.09, 0), elbow]);
        limb(pen, '#e0a680', 0.034, [elbow, chest(wristX, wristY)]);
        continue;
      }
      limb(pen, '#c7362c', 0.05, [chest(...reach(0)), chest(...reach(0.5))]);
      limb(pen, '#e0a680', 0.034, [chest(...reach(0.5)), chest(...reach(1.08))]);
    }
    limb(pen, '#e0a680', 0.045, [chest(0, 0.01), chest(0, 0.06)]);
    const [x, y] = chest(0, 0.105);
    const oval = (color, dx, dy, w, h) => {
      pen.fillStyle = color;
      pen.beginPath();
      pen.ellipse(x + dx * height, y + dy * height, w * height, h * height, 0, 0, Math.PI * 2);
      pen.fill();
    };
    oval('#2a1c14', 0, -0.016, 0.046, 0.056);
    oval('#e0a680', 0, 0.006, 0.039, 0.05);
    for (const side of [-1, 1]) {
      oval('#ffffff', side * 0.015, -0.002, 0.008, 0.005);
      oval('#22160f', side * 0.015, -0.002, 0.004, 0.005);
      oval('#4a2f20', side * 0.015, -0.014, 0.009, 0.0025);
    }
    oval('#c98d69', 0, 0.012, 0.005, 0.01);
    oval('#a2483f', 0, 0.029, 0.013, 0.004);
  }

  const canvas = document.createElement('canvas');
  canvas.width = SIZE.width;
  canvas.height = SIZE.height;
  const pen = canvas.getContext('2d');
  let stream = null;
  window.drawn = {
    person,
    refusal: null,
    unplug() {
      const [track] = stream.getVideoTracks();
      track.stop();
      track.dispatchEvent(new Event('ended'));
    }
  };
  navigator.mediaDevices.getUserMedia = async () => {
    const { refusal } = window.drawn;
    if (refusal) throw new DOMException('Refused by the test', refusal);
    let next = performance.now();
    const paint = () => {
      draw(pen, now());
      next += 1000 / 30;
      setTimeout(paint, Math.max(0, next - performance.now()));
    };
    if (!stream) paint();
    stream = canvas.captureStream(30);
    return stream;
  };
})();
