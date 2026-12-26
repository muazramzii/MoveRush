import { expect, it } from 'vitest';
import type { PracticeMove } from '../src/motion/flow';
import { SideCheck } from '../src/motion/side-check';

const practice = (side: -1 | 0 | 1, ...done: PracticeMove[]) => ({ side, stage: 'practice' as const, practised: new Set(done) });

it('suspects a mirrored camera after two leans to the wrong side', () => {
  const check = new SideCheck();
  expect(check.see(practice(1))).toBe(false);
  expect(check.see(practice(1))).toBe(false);
  expect(check.see(practice(0))).toBe(false);
  expect(check.see(practice(1))).toBe(true);
});

it('trusts the camera after a lean to the right side and outside the practice', () => {
  const check = new SideCheck();
  for (let i = 0; i < 4; i++) {
    expect(check.see(practice(1, 'left'))).toBe(false);
    expect(check.see(practice(0, 'left'))).toBe(false);
    expect(check.see({ ...practice(1), stage: 'ready' })).toBe(false);
    expect(check.see(practice(0))).toBe(false);
  }
});

it('starts again for the next player', () => {
  const check = new SideCheck();
  check.see(practice(1));
  check.restart();
  expect(check.see(practice(1))).toBe(false);
});
