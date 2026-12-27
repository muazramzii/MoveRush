export type Sensitivity = 'gentle' | 'normal' | 'firm';
export type JumpStyle = 'hop' | 'hands';
export type LaneStyle = 'lean' | 'position';

/**
 * Every threshold of the recognition. Lengths are shares of the player's upper body, times are seconds.
 * The numbers were measured in AI_MOTION_GUIDE.md, first in C#.
 */
export function motionSettings(sensitivity: Sensitivity = 'normal') {
  const scale = sensitivity === 'gentle' ? 0.8 : sensitivity === 'firm' ? 1.25 : 1;
  return {
    calibrationTime: 1.5,
    calibrationPoses: 20,
    countdown: 3,
    torsoConfidence: 0.5,
    legConfidence: 0.4,
    handConfidence: 0.5,
    /** Feet below the picture are guessed with up to 0.77, visible ones have 0.87 and more. */
    calibrationFeet: 0.8,
    lostAfter: 0.5,
    foundAfter: 0.3,
    /** Whatever is older than this is not played any more. */
    oldestPose: 0.25,
    neutralHold: 0.4,
    neutralAverage: 1,
    neutralPatience: 5,
    laneEnter: 0.35 * scale,
    laneExit: 0.18 * scale,
    laneRest: 0.15,
    /** Both feet are this far from their old place after a step. Somebody who leans leaves one where it was. */
    stepEnter: 0.25 * scale,
    /** Feet that stay within a tenth of an upper body for this long have arrived. */
    stepSettled: 0.13,
    zoneWidth: scale,
    zoneEnter: 0.5 * scale,
    zoneExit: 0.35 * scale,
    /** Two lanes at once need this long between them. It is a little more than the runner takes for one. */
    zoneRest: 0.17,
    /** Somebody on the way to a line is counted this much earlier, in seconds of their speed, but never further ahead. */
    zoneAhead: 0.06,
    zoneFurthest: 0.15,
    jumpRise: 0.16 * scale,
    jumpFeet: 0.08 * scale,
    jumpSpeed: 1.4,
    /** Quick steps to the side are often small hops. Faster than this only a higher one is a jump. */
    hopSpeed: 1.5,
    hopRise: 0.22 * scale,
    /** A hop to the side may still go up for this long after the feet have arrived. */
    hopAfter: 0.2,
    handsUp: 0.2 * scale,
    handsDown: -0.1,
    landing: 0.35,
    crouchEnter: 0.35 * scale,
    crouchExit: 0.18 * scale,
    crouchHold: 0.07,
    /** A duck counts on the way down, once it will be this deep after `sinkAhead` seconds at the same speed. */
    sinkEnter: 0.5 * scale,
    sinkStart: 0.12 * scale,
    sinkAhead: 0.08,
    /** Two pictures of an ordinary camera, or three of a fast one, have to agree. */
    sinkHold: 0.03,
    /** How far the shoulders sink when somebody only bends forward. */
    bowEnter: 0.4 * scale,
    bowExit: 0.25 * scale,
    stepLead: 0.06 * scale,
    leanLead: 0.15,
    shortestStep: 0.18,
    longestStep: 1.1,
    longestPause: 1.5,
    standingStill: 1,
    firstStepPace: 0.4,
    easyCadence: 80,
    fullCadence: 150,
    paceGain: 3,
    paceLoss: 2,
    driftTime: 4,
    driftLimit: 0.6,
    /** Whoever changes lanes with steps ends up this far from the first place, and may stay there. */
    stepLimit: 2.5,
    restCutoff: 4,
    speedCutoff: 4
  };
}
export type MotionSettings = ReturnType<typeof motionSettings>;

/** Raises a threshold for a restless picture, but never so far that the movement becomes hard. */
export const aboveSway = (threshold: number, sway: number, most = 1.4) =>
  Math.min(Math.max(threshold, sway * 5), threshold * most);
