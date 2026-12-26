import { postureOf, seesTorso, torsoOf, type Pose } from './body';
import type { MotionSettings } from './settings';

/** Lengths are upper bodies of the player, times are seconds. */
const LEAP = 0.9;
const GROWTH = 0.25;
const GROWTH_PER_SECOND = 0.7;
/** Long enough that the game takes the player for lost and starts again with a countdown. */
const QUIET = 0.6;
const AT_PLACE = 0.6;
/** Whoever is as large as the player and stays elsewhere this long is the player. */
const MOVED_AFTER = 2;
const SAME_SIZE = 0.2;

/**
 * Notices when somebody walks in front of the player. The points then jump aside, or the body grows at
 * once. Their movements must not steer the game.
 */
export class PlayerGuard {
  isCovered = false;
  private place: { x: number; torso: number; time: number } | null = null;
  private coveredAt = 0;
  private elsewhereSince = NaN;

  constructor(private readonly settings: MotionSettings) {}

  forget(): void {
    this.place = null;
    this.isCovered = false;
    this.elsewhereSince = NaN;
  }

  /** True when the pose belongs to the player. */
  accepts(pose: Pose, torso: number): boolean {
    if (!seesTorso(pose, this.settings)) return !this.isCovered;
    const posture = postureOf(pose);
    const now = { x: posture.hipX, torso: torsoOf(posture), time: pose.time };
    if (this.isCovered) return this.hasReturned(now, torso);
    const { place } = this;
    const seconds = place ? now.time - place.time : 0;
    const leaps = place !== null && seconds < QUIET && Math.abs(now.x - place.x) > LEAP * torso;
    const allowed = Math.max(place?.torso ?? torso, torso) * (1 + GROWTH + GROWTH_PER_SECOND * Math.min(seconds, 1));
    if (!leaps && now.torso <= allowed) {
      this.place = now;
      return true;
    }
    this.isCovered = true;
    this.coveredAt = now.time;
    this.elsewhereSince = NaN;
    return false;
  }

  private hasReturned(now: { x: number; torso: number; time: number }, torso: number): boolean {
    const sameSize = Math.abs(now.torso / torso - 1) <= SAME_SIZE;
    const atPlace = this.place === null || Math.abs(now.x - this.place.x) <= AT_PLACE * torso;
    if (!sameSize || atPlace) this.elsewhereSince = NaN;
    else if (Number.isNaN(this.elsewhereSince)) this.elsewhereSince = now.time;
    const quiet = now.time - this.coveredAt >= QUIET;
    const moved = now.time - this.elsewhereSince >= MOVED_AFTER;
    if (!sameSize || !quiet || !(atPlace || moved)) return false;
    this.isCovered = false;
    this.place = now;
    return true;
  }
}
