export interface SoundStrings {
  readonly title: string;
  readonly master: string;
  readonly music: string;
  readonly effects: string;
  readonly ambience: string;
  /** What the button does, and what is said once it is done. */
  readonly mute: string;
  readonly unmute: string;
  readonly isOff: string;
  readonly isOn: string;
}

const ms: SoundStrings = {
  title: 'Bunyi',
  master: 'Kelantangan utama',
  music: 'Muzik',
  effects: 'Kesan bunyi',
  ambience: 'Bunyi latar',
  mute: 'Senyapkan bunyi',
  unmute: 'Hidupkan bunyi',
  isOff: 'Bunyi dimatikan',
  isOn: 'Bunyi dihidupkan'
};

const en: SoundStrings = {
  title: 'Sound',
  master: 'Main volume',
  music: 'Music',
  effects: 'Sound effects',
  ambience: 'Background sounds',
  mute: 'Turn sound off',
  unmute: 'Turn sound on',
  isOff: 'Sound is off',
  isOn: 'Sound is on'
};

export const soundStrings = { ms, en };
