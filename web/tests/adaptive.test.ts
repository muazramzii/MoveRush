import { describe, expect, test } from 'vitest';
import { AdaptiveQuality, type Level } from '../src/view/adaptive';

function watch(time: (level: Level) => number, frames = 1000): string[] {
  const seen: Level[] = [];
  const quality = new AdaptiveQuality(level => seen.push(level));
  quality.restart();
  for (let i = 0; i < frames; i++) quality.add(time(seen.at(-1)!));
  return seen.map(({ quality, pixels }) => `${quality} ${pixels}`);
}

describe('picture quality that follows the computer', () => {
  test('stays when the picture is smooth', () => {
    expect(watch(() => 16.7)).toEqual(['medium 1']);
  });

  test('draws less until the picture is smooth', () => {
    expect(watch(({ quality }) => (quality === 'medium' ? 40 : 16.7))).toEqual(['medium 1', 'low 1']);
    expect(watch(({ quality, pixels }) => (quality === 'medium' ? 90 : 60 * pixels))).toEqual(['medium 1', 'low 1', 'low 0.62']);
  });

  test('returns when the display and not the graphics card is slow', () => {
    expect(watch(() => 33.3)).toEqual(['medium 1', 'low 1', 'medium 1']);
  });

  test('ignores the time in the background', () => {
    let i = 0;
    expect(watch(() => (++i % 3 ? 900 : 16.7))).toEqual(['medium 1']);
  });
});
