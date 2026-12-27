import { Joint, type Pose } from '../motion/body';
import type { Side } from '../motion/detectors';

const BONES = [
  [Joint.LeftShoulder, Joint.RightShoulder],
  [Joint.LeftHip, Joint.RightHip],
  [Joint.LeftShoulder, Joint.LeftHip],
  [Joint.RightShoulder, Joint.RightHip],
  [Joint.LeftHip, Joint.LeftKnee],
  [Joint.LeftKnee, Joint.LeftAnkle],
  [Joint.RightHip, Joint.RightKnee],
  [Joint.RightKnee, Joint.RightAnkle],
  [Joint.LeftShoulder, Joint.LeftWrist],
  [Joint.RightShoulder, Joint.RightWrist]
] as const;
const SURE = 0.5;
/** Everything is drawn in these lengths, whatever the size of the canvas. */
const HEIGHT = 540;
/** Thick strokes that together are a standing person, from the middle of the picture, in its height. */
const FIGURE: readonly (readonly [width: number, ...points: number[]])[] = [
  [0.105, 0, 0.17, 0, 0.18],
  [0.15, 0, 0.33, 0, 0.5],
  [0.06, -0.075, 0.3, -0.115, 0.42, -0.13, 0.54],
  [0.06, 0.075, 0.3, 0.115, 0.42, 0.13, 0.54],
  [0.075, -0.04, 0.55, -0.05, 0.72, -0.055, 0.88],
  [0.075, 0.04, 0.55, 0.05, 0.72, 0.055, 0.88]
];
const EDGE = 0.012;

export interface Sight {
  readonly pose: Pose | null;
  readonly isGood: boolean;
  readonly isMirrored: boolean;
  /** Where the lanes beside the player begin. Until the player is measured, an outline shows where to stand. */
  readonly borders: readonly [number, number] | null;
  /** On a screen with buttons there are no lanes. */
  readonly isPlain?: boolean;
  readonly side: Side;
}

/** The player as in a mirror, with the joints that the game uses and the lines that change the lane. */
export class Preview {
  readonly canvas = document.createElement('canvas');
  private readonly pen = this.canvas.getContext('2d')!;
  private readonly outlines = new Map<string, HTMLCanvasElement>();

  private last: { time: number; pose: Pose | null } = { time: NaN, pose: null };

  constructor(
    private readonly video: HTMLVideoElement,
    private readonly height = HEIGHT
  ) {
    this.canvas.setAttribute('aria-hidden', 'true');
  }

  draw({ pose, isGood, isMirrored, borders, side, isPlain }: Sight): void {
    const { canvas, pen, video, height, last } = this;
    if (!canvas.isConnected || video.videoWidth === 0) return;
    // The screen is drawn more often than the camera takes pictures.
    if (last.time === video.currentTime && last.pose === pose) return;
    this.last = { time: video.currentTime, pose };
    const width = (HEIGHT * video.videoWidth) / video.videoHeight;
    const scale = height / HEIGHT;
    if (canvas.width !== Math.round(width * scale)) [canvas.width, canvas.height] = [Math.round(width * scale), height];
    pen.setTransform(scale, 0, 0, scale, 0, 0);
    pen.save();
    if (!isMirrored) {
      pen.translate(width, 0);
      pen.scale(-1, 1);
    }
    pen.drawImage(video, 0, 0, width, HEIGHT);
    pen.restore();
    if (!borders && !isPlain) pen.drawImage(this.outline(isGood ? '#c4f35c' : '#f7f4e8'), (width - HEIGHT) / 2, 0);
    if (!isPlain) borders?.forEach((x, i) => this.line(width / 2 + x * HEIGHT, side === (i === 0 ? -1 : 1)));
    if (!pose) return;
    // Poses already have the right of the player on the right, exactly like a mirror.
    const place = (joint: Joint) => {
      const { x, y } = pose.points[joint]!;
      return [width / 2 + x * HEIGHT, (0.5 - y) * HEIGHT] as const;
    };
    const isSure = (joint: Joint) => pose.points[joint]!.confidence >= SURE;
    pen.lineCap = 'round';
    for (const [color, size] of [
      ['rgba(16,43,43,0.75)', 13],
      [isGood ? '#c4f35c' : '#f7c943', 7]
    ] as const) {
      pen.strokeStyle = color;
      pen.lineWidth = size;
      pen.beginPath();
      for (const [from, to] of BONES) {
        if (!isSure(from) || !isSure(to)) continue;
        pen.moveTo(...place(from));
        pen.lineTo(...place(to));
      }
      pen.stroke();
    }
  }

  /** Where the next lane begins. It lights up while the player is behind it. */
  private line(x: number, isCrossed: boolean): void {
    const { pen } = this;
    pen.lineCap = 'butt';
    for (const [color, size] of [
      ['rgba(16,43,43,0.6)', isCrossed ? 18 : 9],
      [isCrossed ? '#c4f35c' : '#f7f4e8', isCrossed ? 11 : 4]
    ] as const) {
      pen.strokeStyle = color;
      pen.lineWidth = size;
      pen.beginPath();
      pen.moveTo(x, 0);
      pen.lineTo(x, HEIGHT);
      pen.stroke();
    }
  }

  /** The edge of the figure in one colour, made once. */
  private outline(color: string): HTMLCanvasElement {
    const known = this.outlines.get(color);
    if (known) return known;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = HEIGHT;
    const pen = canvas.getContext('2d')!;
    pen.scale(HEIGHT, HEIGHT);
    pen.translate(0.5, 0);
    pen.lineCap = pen.lineJoin = 'round';
    pen.strokeStyle = color;
    const paint = (more: number) => {
      for (const [width, x, y, ...rest] of FIGURE) {
        pen.lineWidth = width + more;
        pen.beginPath();
        pen.moveTo(x!, y!);
        for (let i = 0; i < rest.length; i += 2) pen.lineTo(rest[i]!, rest[i + 1]!);
        pen.stroke();
      }
    };
    paint(EDGE);
    pen.globalCompositeOperation = 'destination-out';
    paint(-EDGE);
    this.outlines.set(color, canvas);
    return canvas;
  }
}
