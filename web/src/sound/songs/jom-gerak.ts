/**
 * "Jom Gerak!", the melody of the game. It was written for MoveRush and is quoted in the music of every world.
 * Its mark is the rhythm of the first bar: two short notes, a push before the third beat and a long note at the end.
 */
export const MOTIF = [
  '5.56..a-..c.b---',
  'a..6..5---..3.5.',
  '6.6a..b-..c.a---',
  'b..a..7---..5.7.',
  'c.cb..a-..6.a---',
  'b..a..6---..4.6.',
  'b.bc..d-..c.b---',
  'a..7..b-----5.7.'
] as const;

/** The quieter second half, for an instrument that can hold a note. */
export const ANSWER = [
  'a-------6---4---',
  'b-----a-7-------',
  '7-------5---3---',
  'a-----7-6-------',
  '6.6a..6.6.a.d---',
  '7.7b..7.7.b.e---',
  'c--b--a--5--3.5.',
  'a-------..5.6.7.'
] as const;

export const SILENCE = '................';
export const silent = (bars: number): readonly string[] => Array.from({ length: bars }, () => SILENCE);
