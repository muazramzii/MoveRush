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

  test('judges again for a run after a slow start of the page', () => {
    const seen: Level[] = [];
    const quality = new AdaptiveQuality(level => seen.push(level));
    quality.restart();
    for (let i = 0; i < 300; i++) quality.add(45);
    expect(seen.at(-1)!.quality).toBe('medium');
    quality.judgeAgain();
    for (let i = 0; i < 300; i++) quality.add(seen.at(-1)!.quality === 'medium' ? 28 : 16.7);
    expect(seen.at(-1)!.quality).toBe('low');
  });

  test('keeps what the player chose', () => {
    const seen: Level[] = [];
    const quality = new AdaptiveQuality(level => seen.push(level));
    quality.choose('high');
    quality.judgeAgain();
    for (let i = 0; i < 300; i++) quality.add(90);
    expect(seen).toEqual([{ quality: 'high', pixels: 1 }]);
    quality.choose('auto');
    for (let i = 0; i < 60; i++) quality.add(90);
    expect(seen.at(-1)!.quality).toBe('low');
  });

  test('ignores the time in the background', () => {
    let i = 0;
    expect(watch(() => (++i % 3 ? 900 : 16.7))).toEqual(['medium 1']);
  });

  test('ignores the same choice, so that another setting never disturbs the picture', () => {
    const seen: Level[] = [];
    const quality = new AdaptiveQuality(level => seen.push(level));
    quality.choose('auto');
    for (let i = 0; i < 300; i++) quality.add(seen.at(-1)!.quality === 'medium' ? 40 : 16.7);
    const settled = seen.length;
    quality.choose('auto');
    expect(seen.length).toBe(settled);
    quality.choose('high');
    quality.choose('auto');
    expect(seen.slice(settled).map(level => level.quality)).toEqual(['high', 'medium']);
  });
});
