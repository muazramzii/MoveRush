import { randomFrom } from '../../random';
import { Sheet, type Point } from './sheet';

export interface Cityline {
  /** Metres from the runner. */
  readonly far: number;
  readonly count: number;
  readonly low: number;
  readonly high: number;
  readonly wall: string;
  /** The haze at the foot. */
  readonly haze: string;
  readonly rooms: readonly string[];
  readonly seed: number;
}

/** High buildings around the horizon with lit windows. All outlines are invented. */
export function cityline(sheet: Sheet, { far, count, low, high, wall, haze, rooms, seed }: Cityline): void {
  const next = randomFrom(seed);
  const place = (angle: number, across: number, y: number, near = 0): Point => {
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    return [sin * (far - near) + cos * across, y, -cos * (far - near) + sin * across];
  };
  const face = (angle: number, left: number, right: number, from: number, to: number, top: string, foot: string, near = 0) =>
    sheet.quad([place(angle, left, to, near), place(angle, right, to, near), place(angle, right, from, near), place(angle, left, from, near)], top, foot);
  for (let i = 0; i < count; i++) {
    const angle = -1.25 + (2.5 * (i + 0.2 + next() * 0.6)) / count;
    const wide = 3.2 + next() * 4;
    const tall = low + next() ** 1.8 * (high - low);
    face(angle, -wide, wide, tall * 0.35, tall, wall, wall);
    face(angle, -wide, wide, -14, tall * 0.35, wall, haze);
    const crown = next();
    if (crown < 0.3) {
      face(angle, -wide * 0.62, wide * 0.62, tall, tall * 1.08, wall, wall);
      face(angle, -wide * 0.3, wide * 0.3, tall * 1.08, tall * 1.15, wall, wall);
    } else if (crown < 0.55) {
      sheet.triangle([place(angle, -wide, tall), place(angle, wide, tall), place(angle, 0, tall * 1.18)], [wall, wall, wall]);
      face(angle, -0.18, 0.18, tall * 1.15, tall * 1.32, wall, wall);
    } else if (crown < 0.75) sheet.triangle([place(angle, -wide, tall), place(angle, wide, tall), place(angle, wide, tall * 1.14)], [wall, wall, wall]);
    const columns = Math.floor(wide);
    for (let y = tall * 0.3; y < tall - 2; y += 2.1) {
      const share = next() < 0.3 ? 0.15 : 0.5;
      for (let k = -columns; k < columns; k++) {
        if (next() > share) continue;
        const color = rooms[Math.floor(next() * rooms.length)]!;
        face(angle, k + 0.18, k + 0.82, y, y + 1.1, color, color, 0.6);
      }
    }
  }
}
