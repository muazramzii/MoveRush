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
  const { choices } = new Store(storageWith({ quality: 'ultra', sensitivity: 3, isCalm: 'yes', jump: 'hands', extra: 1 }));
  expect(choices).toMatchObject({ quality: 'auto', sensitivity: 'normal', isCalm: false, jump: 'hands' });
  expect(choices).not.toHaveProperty('extra');
});

it('works without any storage and with a damaged one', () => {
  const broken = { getItem: () => '{', setItem: () => undefined } as unknown as Storage;
  for (const storage of [null, broken]) expect(new Store(storage).choices.language).toBe('ms');
});
