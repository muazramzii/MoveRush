import { describe, expect, it } from 'vitest';
import { PRACTICE_MOVES } from '../src/motion/flow';
import { demonstrate, type Demo, type Shown } from '../src/view/demo';

const times = Array.from({ length: 520 }, (_, index) => index / 100);
const showing = (part: Partial<Demo>) => times.map(time => demonstrate({ move: 'left', jump: 'hop', lanes: 'lean', ...part }, time));
const furthest = (shown: readonly Shown[], part: 'x' | 'tilt') => shown.map(one => one[part]).reduce((far, now) => (Math.abs(now) > Math.abs(far) ? now : far), 0);
const kinds = (shown: readonly Shown[]) => new Set(shown.map(({ action }) => action.kind));

describe('the runner who shows the movements', () => {
  it('moves to the side of the screen that the player has to move to', () => {
    expect(furthest(showing({ move: 'left', lanes: 'position' }), 'x')).toBeLessThan(-0.5);
    expect(furthest(showing({ move: 'right', lanes: 'position' }), 'x')).toBeGreaterThan(0.5);
    // The runner looks at the player, so a lean to the left of the screen is one to the runner's own right.
    expect(furthest(showing({ move: 'left' }), 'tilt')).toBeGreaterThan(0.9);
    expect(furthest(showing({ move: 'right' }), 'tilt')).toBeLessThan(-0.9);
    expect(furthest(showing({ move: 'left' }), 'x')).toBe(0);
  });

  it('jumps or raises the hands, as the player has chosen', () => {
    expect(kinds(showing({ move: 'jump' }))).toEqual(new Set(['waiting', 'jumping']));
    expect(kinds(showing({ move: 'jump', jump: 'hands' }))).toEqual(new Set(['waiting', 'raising']));
    expect(kinds(showing({ move: 'hands' }))).toEqual(new Set(['waiting', 'raising']));
  });

  it('stays low for a while, because a duck has to be held', () => {
    const low = showing({ move: 'crouch' }).filter(({ action }) => action.kind === 'squatting');
    expect(low.length / 100 / 2).toBeGreaterThan(1);
  });

  it('never jumps from one place to another', () => {
    for (const move of PRACTICE_MOVES) {
      for (const lanes of ['lean', 'position'] as const) {
        const shown = showing({ move, lanes });
        for (let i = 1; i < shown.length; i++) {
          expect(Math.abs(shown[i]!.x - shown[i - 1]!.x), `${move} at ${i / 100} s`).toBeLessThan(0.05);
          expect(Math.abs(shown[i]!.tilt - shown[i - 1]!.tilt), `${move} at ${i / 100} s`).toBeLessThan(0.06);
        }
      }
    }
  });
});
