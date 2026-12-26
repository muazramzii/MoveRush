import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CAST, HEADWEAR, lookOf, RUNNER_IDS, SKINS, type LookChoice } from '../src/view/characters/cast';
import { GATE_CLEARANCE, HURDLE_HEIGHT } from '../src/view/obstacles';
import { CLEAR } from '../src/view/poses';
import { Runner, type Action } from '../src/view/runner';
import { Spring } from '../src/view/spring';

const PICTURE = 1 / 60;
const dressed = (choice: Partial<LookChoice>) => new Runner(lookOf({ runner: 'ari', skin: 'own', headwear: 'own', outfit: 'own', ...choice }));

/** Moves for a while and returns the space that the body fills. */
function after(runner: Runner, seconds: number, action: (time: number) => Action): THREE.Box3 {
  for (let time = 0; time < seconds; time += PICTURE) runner.show(action(time), 0, PICTURE);
  runner.root.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(runner.root, true);
}
const run = (time: number): Action => ({ kind: 'running', progress: time * 9 });

describe.each(RUNNER_IDS)('the runner %s', id => {
  it('stands and runs on the ground', () => {
    const runner = dressed({ runner: id });
    expect(after(runner, 1, time => ({ kind: 'waiting', progress: time })).min.y).toBeCloseTo(0, 1);
    let lowest = Infinity;
    for (let i = 0; i < 24; i++) {
      const { min } = after(runner, 0.05, time => run(i * 0.05 + time));
      expect(min.y).toBeGreaterThan(-0.05);
      lowest = Math.min(lowest, min.y);
    }
    expect(lowest).toBeLessThan(0.05);
  });

  it('gets up behind the obstacle and not inside it', () => {
    const runner = dressed({ runner: id });
    after(runner, 1.5, time => ({ kind: 'stumbling', progress: time }));
    const sat = runner.back;
    const { min } = after(runner, 1.5, time => ({ kind: 'cheering', progress: time, back: CLEAR }));
    expect(runner.back).toBeCloseTo(sat, 1);
    expect(min.z).toBeGreaterThan(0.8);
  });

  it.each(HEADWEAR)('fits below a gate with a %s', headwear => {
    const runner = dressed({ runner: id, headwear });
    after(runner, 0.5, run);
    // The rules count a crouch at once, so the picture may not take long either.
    const { max } = after(runner, 0.2, time => ({ kind: 'ducking', progress: time * 9 }));
    expect(max.y).toBeLessThan(GATE_CLEARANCE);
  });

  it('is above a hurdle in the middle of a jump and lands on the feet', () => {
    const runner = dressed({ runner: id });
    after(runner, 0.5, run);
    const jump = (from: number, to: number) => after(runner, 0.3, time => ({ kind: 'jumping', progress: from + ((to - from) * time) / 0.3 }));
    expect(jump(0, 0.5).min.y).toBeGreaterThan(HURDLE_HEIGHT);
    jump(0.5, 1);
    expect(after(runner, 0.3, run).min.y).toBeGreaterThan(-0.05);
  });
});

it('gives everybody clothes of their own', () => {
  for (const part of ['jacket', 'panel', 'back', 'hairstyle'] as const) {
    expect(new Set(RUNNER_IDS.map(id => CAST[id][part])).size).toBe(RUNNER_IDS.length);
  }
});

it('wears what was chosen, and what suits the runner without a choice', () => {
  expect(lookOf({ runner: 'nia', skin: 'dark', headwear: 'scarf', outfit: 'own' })).toMatchObject({ skin: SKINS.dark, headwear: 'scarf', jacket: CAST.nia.jacket });
  expect(lookOf({ runner: 'nia', skin: 'own', headwear: 'own', outfit: 'own' })).toMatchObject({ skin: SKINS.light, headwear: 'band' });
});

it('keeps a spring calm when a picture takes very long', () => {
  const spring = new Spring(210, 17);
  spring.push(-4);
  for (let i = 0; i < 20; i++) {
    spring.follow(0, 5);
    expect(Math.abs(spring.value)).toBeLessThan(0.3);
  }
  expect(spring.value).toBeCloseTo(0, 3);
});
