import { describe, expect, it } from 'vitest';
import { ambienceOf } from '../src/sound/ambience';
import { CUES } from '../src/sound/cues';
import { DRUMS } from '../src/sound/drums';
import { Orchestra, TAIL } from '../src/sound/mixdown';
import { notesOf, pitchOf, secondsOfBar, STEPS, type Fullness, type Song } from '../src/sound/score';
import { SONGS } from '../src/sound/songs';
import { MOTIF } from '../src/sound/songs/jom-gerak';
import { draw, type SoundName } from '../src/sound/sounds';
import { RATE } from '../src/sound/synth';
import { WORLD_IDS } from '../src/view/worlds/plan';

const songs = Object.entries(SONGS);
const orchestra = new Orchestra();
const peakOf = (samples: Float32Array) => samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
const barsOf = (song: Song) => [...song.drums.map(({ hits }) => hits), ...song.lines.map(({ bars }) => bars), ...song.chordal.map(({ bars }) => bars)];

describe('the songs', () => {
  it.each(songs)('%s is written in whole bars that repeat with the song', (_, song) => {
    for (const bars of barsOf(song)) {
      expect(song.chords.length % bars.length).toBe(0);
      for (const bar of bars) expect(bar).toMatch(/^[0-9.]{16}$|^[A-Ga-g1-8.-]{16}$/);
    }
  });

  it.each(songs)('%s stays where instruments sound well', (_, song) => {
    for (let bar = 0; bar < song.chords.length; bar++) {
      for (const { pitch, step, gain } of notesOf(song, bar, 3)) {
        expect(step).toBeGreaterThanOrEqual(0);
        expect(step).toBeLessThan(STEPS);
        expect(gain).toBeGreaterThan(0);
        if (pitch !== null) expect(pitch >= 33 && pitch <= 100, `bar ${bar}, pitch ${pitch}`).toBe(true);
      }
    }
  });

  it.each(WORLD_IDS)('%s quotes the melody of the game at a tempo to run to', world => {
    const song = SONGS[world];
    expect(song.lines.some(({ bars }) => bars.includes(MOTIF[0]))).toBe(true);
    expect(song.tempo).toBeGreaterThanOrEqual(124);
    expect(song.tempo).toBeLessThanOrEqual(138);
  });

  it.each(songs)('%s holds no note that grates against its chord', (_, song) => {
    for (let bar = 0; bar < song.chords.length; bar++) {
      const chord = [0, 2, 4].map(third => pitchOf(song.key, song.chords[bar]! + third) % 12);
      for (const { pitch, length } of notesOf({ ...song, chordal: [], bed: { ...song.bed, from: 3, until: 0 } }, bar, 3)) {
        if (pitch === null || length === null || length < 3) continue;
        const isRough = !chord.includes(pitch % 12) && chord.some(tone => (pitch - tone + 24) % 12 === 1);
        expect(isRough, `bar ${bar}, pitch ${pitch}`).toBe(false);
      }
    }
  });

  it('only grows when it gets fuller', () => {
    for (const world of WORLD_IDS) {
      const counts = ([0, 1, 2, 3] as Fullness[]).map(fullness => Array.from({ length: 32 }, (_, bar) => notesOf(SONGS[world], bar, fullness).length).reduce((a, b) => a + b));
      expect(counts).toEqual([...counts].sort((a, b) => a - b));
      expect(new Set(counts).size).toBe(4);
    }
  });

  it('are about equally loud and leave room before they are cut off', () => {
    const loudness = WORLD_IDS.map(world => {
      let power = 0;
      for (const bar of [2, 11, 26]) {
        const channels = orchestra.bar(SONGS[world], bar, 3);
        expect(channels[0].length).toBe(Math.ceil((secondsOfBar(SONGS[world]) + TAIL) * RATE));
        for (const channel of channels) {
          expect(peakOf(channel)).toBeLessThan(1.4);
          expect(channel.at(-1)).toBeCloseTo(0, 5);
          power += channel.reduce((sum, sample) => sum + sample * sample, 0);
        }
      }
      return 10 * Math.log10(power);
    });
    expect(Math.max(...loudness) - Math.min(...loudness)).toBeLessThan(3);
  });
});

describe('single sounds', () => {
  it.each([...Object.keys(CUES), ...Object.keys(DRUMS)] as SoundName[])('%s begins and ends without a click', name => {
    const samples = draw(name, null);
    expect(peakOf(samples)).toBeCloseTo(0.8, 2);
    expect(Math.abs(samples[0]!)).toBeLessThan(0.05);
    expect(Math.abs(samples.at(-1)!)).toBeLessThan(0.001);
    expect(samples.every(Number.isFinite)).toBe(true);
  });

  it('answer at once when the player moves', () => {
    for (const name of ['swish', 'jump', 'duck', 'land', 'hit', 'coin', 'count', 'go'] as const) {
      const samples = draw(name, null);
      const start = samples.findIndex(sample => Math.abs(sample) > 0.2);
      expect(start / RATE, name).toBeLessThan(0.06);
    }
  });

  it.each(WORLD_IDS)('the sound of %s can be repeated without a seam', world => {
    for (const channel of ambienceOf(world)) {
      let usual = 0;
      for (let i = 1; i < channel.length; i++) usual = Math.max(usual, Math.abs(channel[i]! - channel[i - 1]!));
      expect(Math.abs(channel[0]! - channel.at(-1)!)).toBeLessThanOrEqual(usual);
    }
  });
});
