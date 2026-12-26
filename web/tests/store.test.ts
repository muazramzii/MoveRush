import { describe, expect, it } from 'vitest';
import { Store } from '../src/game/store';
import { WORLD_IDS } from '../src/view/worlds/plan';

const storageWith = (choices: unknown) => {
  const values = new Map([['moverush.choices.1', JSON.stringify(choices)]]);
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value) } as unknown as Storage;
};

it('keeps what the player chose', () => {
  const first = storageWith({});
  const store = new Store(first);
  Object.assign(store.choices, { language: 'en', quality: 'low', isMirrored: true, camera: 'abc' });
  store.save();
  expect(new Store(first).choices).toMatchObject({ language: 'en', quality: 'low', isMirrored: true, camera: 'abc' });
});

it('explains the setup of the camera until it was done once', () => {
  const storage = storageWith({});
  const store = new Store(storage);
  expect(store.choices.hasSetUp).toBe(false);
  store.choices.hasSetUp = true;
  store.save();
  expect(new Store(storage).choices.hasSetUp).toBe(true);
});

it('takes the default for everything it does not offer', () => {
  const { choices } = new Store(storageWith({ quality: 'ultra', mode: 'ranked', runner: 'someone', sensitivity: 3, isCalm: 'yes', jump: 'hands', extra: 1 }));
  expect(choices).toMatchObject({ quality: 'auto', sensitivity: 'normal', isCalm: false, jump: 'hands', runner: 'ari', mode: 'quick' });
  expect(choices).not.toHaveProperty('extra');
});

it('works without any storage and with a damaged one', () => {
  const broken = { getItem: () => '{', setItem: () => undefined } as unknown as Storage;
  for (const storage of [null, broken]) expect(new Store(storage).choices.language).toBe('ms');
});

it('keeps the best run of each world and of each way to play', () => {
  const store = new Store(storageWith({}));
  expect(store.finish(10, 500, 'sawah', 'quick').isRecord).toBe(true);
  expect(store.finish(4, 200, 'kampung', 'quick').isRecord).toBe(false);
  expect(store.finish(6, 100, 'kampung', 'quick').isRecord).toBe(false);
  expect(store.finish(6, 90, 'kampung', 'quick').isRecord).toBe(false);
  expect(store.finish(3, 90, 'kampung', 'timed60').isRecord).toBe(true);
  expect(store.bestIn('kampung')).toEqual({ coins: 6, score: 100 });
  expect(store.bestIn('sawah')).toEqual({ coins: 10, score: 500 });
  expect(store.best('quick')).toEqual({ coins: 10, score: 500 });
  expect(store.best('timed60')).toEqual({ coins: 3, score: 90 });
  expect(store.best('timed120')).toBeNull();
});

it('keeps a record from the time when every run took two minutes', () => {
  const storage = storageWith({});
  storage.setItem('moverush.best.1', '{"coins":50,"score":900}');
  const store = new Store(storage);
  expect([store.best('quick'), store.best('timed120')]).toEqual([null, { coins: 50, score: 900 }]);
  // A run of the challenge has the same rules.
  expect(store.finish(49, 950, 'sawah', 'ranked').isRecord).toBe(false);
  expect(store.finish(51, 800, 'sawah', 'ranked').isRecord).toBe(true);
  expect(new Store(storage).best('timed120')).toEqual({ coins: 51, score: 800 });
});

it('writes nothing down about a training', () => {
  const store = new Store(storageWith({}));
  expect(store.finish(20, 900, 'kampung', 'training').isRecord).toBe(false);
  expect([store.bestIn('kampung'), store.best('quick')]).toEqual([null, null]);
});

it('ignores a damaged record of a world', () => {
  const storage = storageWith({});
  storage.setItem('moverush.worlds.1', '{"sawah":7,"kampung":{"coins":"many"}}');
  const store = new Store(storage);
  expect([store.bestIn('sawah'), store.bestIn('kampung')]).toEqual([null, null]);
  store.finish(1, 10, 'sawah', 'quick');
  expect(store.bestIn('sawah')).toEqual({ coins: 1, score: 10 });
});

describe('stamps', () => {
  it('are earned once, by one good run in the world', () => {
    const store = new Store(storageWith({}));
    expect(store.finish(39, 900, 'coast', 'quick').stamp).toBeNull();
    expect(store.finish(39, 901, 'coast', 'quick').stamp).toBeNull();
    expect(store.stamps).toEqual([]);
    expect(store.finish(40, 500, 'coast', 'timed60').stamp).toBe('coast');
    expect(store.finish(90, 950, 'coast', 'ranked').stamp).toBeNull();
    expect(store.stamps).toEqual(['coast']);
  });

  it('count for runs from before there were any', () => {
    const storage = storageWith({});
    storage.setItem('moverush.worlds.1', JSON.stringify({ sawah: { coins: 80, score: 1 }, metro: { coins: 12, score: 1 }, atlantis: { coins: 99, score: 1 }, river: 'x' }));
    expect(new Store(storage).stamps).toEqual(['sawah']);
  });

  it('open an outfit after two, four and all worlds', () => {
    const store = new Store(storageWith({}));
    expect(WORLD_IDS.map(world => store.finish(50, 500, world, 'quick').outfit)).toEqual([null, 'raya', null, 'rimau', null, null, null, 'kunang']);
  });

  it('are needed for an outfit that somebody has written into the storage', () => {
    const storage = storageWith({ outfit: 'raya' });
    expect(new Store(storage).choices.outfit).toBe('own');
    storage.setItem('moverush.worlds.1', JSON.stringify({ sawah: { coins: 80, score: 1 }, metro: { coins: 40, score: 1 } }));
    expect(new Store(storage).choices.outfit).toBe('raya');
  });

  it('are not given for a training', () => {
    const store = new Store(storageWith({}));
    expect(store.finish(60, 900, 'kampung', 'training')).toEqual({ isRecord: false, stamp: null, outfit: null });
    expect(store.stamps).toEqual([]);
  });
});
