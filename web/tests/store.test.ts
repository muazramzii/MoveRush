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

it('takes the default for everything it does not offer', () => {
  const { choices } = new Store(storageWith({ quality: 'ultra', runner: 'someone', sensitivity: 3, isCalm: 'yes', jump: 'hands', extra: 1 }));
  expect(choices).toMatchObject({ quality: 'auto', sensitivity: 'normal', isCalm: false, jump: 'hands', runner: 'ari' });
  expect(choices).not.toHaveProperty('extra');
});

it('works without any storage and with a damaged one', () => {
  const broken = { getItem: () => '{', setItem: () => undefined } as unknown as Storage;
  for (const storage of [null, broken]) expect(new Store(storage).choices.language).toBe('ms');
});

it('keeps the best run of each world and the best of all', () => {
  const store = new Store(storageWith({}));
  expect(store.finish(10, 500, 'sawah')).toBe(true);
  expect(store.finish(4, 200, 'kampung')).toBe(false);
  expect(store.finish(6, 100, 'kampung')).toBe(false);
  expect(store.finish(6, 90, 'kampung')).toBe(false);
  expect(store.bestIn('kampung')).toEqual({ coins: 6, score: 100 });
  expect(store.bestIn('sawah')).toEqual({ coins: 10, score: 500 });
  expect(store.best).toEqual({ coins: 10, score: 500 });
});

it('ignores a damaged record of a world', () => {
  const storage = storageWith({});
  storage.setItem('moverush.worlds.1', '{"sawah":7,"kampung":{"coins":"many"}}');
  const store = new Store(storage);
  expect([store.bestIn('sawah'), store.bestIn('kampung')]).toEqual([null, null]);
  store.finish(1, 10, 'sawah');
  expect(store.bestIn('sawah')).toEqual({ coins: 1, score: 10 });
});
