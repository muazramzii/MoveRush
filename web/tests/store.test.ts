import { expect, it } from 'vitest';
import { Store } from '../src/game/store';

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
  expect(store.finish(10, 500, 'sawah', 'quick')).toBe(true);
  expect(store.finish(4, 200, 'kampung', 'quick')).toBe(false);
  expect(store.finish(6, 100, 'kampung', 'quick')).toBe(false);
  expect(store.finish(6, 90, 'kampung', 'quick')).toBe(false);
  expect(store.finish(3, 90, 'kampung', 'timed60')).toBe(true);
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
  expect(store.finish(49, 950, 'sawah', 'ranked')).toBe(false);
  expect(store.finish(51, 800, 'sawah', 'ranked')).toBe(true);
  expect(new Store(storage).best('timed120')).toEqual({ coins: 51, score: 800 });
});

it('writes nothing down about a training', () => {
  const store = new Store(storageWith({}));
  expect(store.finish(20, 900, 'kampung', 'training')).toBe(false);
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
