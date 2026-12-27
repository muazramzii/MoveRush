export interface HandStrings {
  readonly raise: string;
  /** What else a swipe leads to: another button, or another world. */
  readonly swipe: string;
  readonly swipeWorlds: string;
  readonly unseen: string;
}

const ms: HandStrings = {
  raise: 'Angkat dua tangan',
  swipe: 'Leret sebelah tangan untuk pilihan lain',
  swipeWorlds: 'Leret sebelah tangan untuk dunia lain',
  unseen: 'Berdiri di hadapan kamera'
};

const en: HandStrings = {
  raise: 'Raise both hands',
  swipe: 'Swipe one hand for another choice',
  swipeWorlds: 'Swipe one hand for another world',
  unseen: 'Stand in front of the camera'
};

export const handStrings = { ms, en };
