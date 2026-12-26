import { Joint, type Pose } from '../motion/body';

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

/** The player as in a mirror, with the joints that the game uses. */
export class Preview {
  readonly canvas = document.createElement('canvas');
  private readonly pen = this.canvas.getContext('2d')!;
  private readonly outlines = new Map<string, HTMLCanvasElement>();

  constructor(private readonly video: HTMLVideoElement) {
    this.canvas.setAttribute('aria-hidden', 'true');
  }

  /** Until the player is measured, an outline shows where to stand. */
  draw(pose: Pose | null, isGood: boolean, isMirrored: boolean, isMeasured: boolean): void {
    const { canvas, pen, video } = this;
    if (!canvas.isConnected || video.videoWidth === 0) return;
    const width = Math.round((HEIGHT * video.videoWidth) / video.videoHeight);
    if (canvas.width !== width) [canvas.width, canvas.height] = [width, HEIGHT];
    pen.save();
    if (!isMirrored) {
      pen.translate(width, 0);
      pen.scale(-1, 1);
    }
    pen.drawImage(video, 0, 0, width, HEIGHT);
    pen.restore();
    if (!isMeasured) pen.drawImage(this.outline(isGood ? '#c4f35c' : '#f7f4e8'), (width - HEIGHT) / 2, 0);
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
