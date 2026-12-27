import { Joint, type Pose } from '../motion/body';
import type { Side } from '../motion/detectors';
import { spread } from './spread';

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
const INK = '#102b2b';
const LIME = '#c4f35c';
const CREAM = '#f7f4e8';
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
const LABEL = 62;
const LABEL_FONT = `800 ${LABEL}px 'Bricolage Grotesque Variable', sans-serif`;

export interface Sight {
  readonly pose: Pose | null;
  readonly isGood: boolean;
  readonly isMirrored: boolean;
  /** Where the lanes beside the player begin. Until the player is measured, an outline shows where to stand. */
  readonly borders: readonly [number, number] | null;
  /** On a screen with buttons there are no lanes. */
  readonly isPlain?: boolean;
  readonly side: Side;
  /** Of the places on the left, in the middle and on the right. */
  readonly names: readonly string[];
}

/** The player as in a mirror, with the joints that the game uses and the three places between the lines. */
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

  draw({ pose, isGood, isMirrored, borders, side, names, isPlain }: Sight): void {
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
    if (!borders && !isPlain) pen.drawImage(this.outline(isGood ? LIME : CREAM), (width - HEIGHT) / 2, 0);
    const edges = borders && !isPlain ? [0, ...borders.map(x => width / 2 + x * HEIGHT), width] : null;
    if (edges) this.lines(edges, side + 1);
    if (pose) this.bones(pose, isGood, width);
    if (edges) this.labels(names, edges, side + 1);
  }

  private bones(pose: Pose, isGood: boolean, width: number): void {
    const { pen } = this;
    // Poses already have the right of the player on the right, exactly like a mirror.
    const place = (joint: Joint) => {
      const { x, y } = pose.points[joint]!;
      return [width / 2 + x * HEIGHT, (0.5 - y) * HEIGHT] as const;
    };
    const isSure = (joint: Joint) => pose.points[joint]!.confidence >= SURE;
    pen.lineCap = 'round';
    for (const [color, size] of [
      ['rgba(16,43,43,0.75)', 13],
      [isGood ? LIME : '#f7c943', 7]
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

  /** The place in which the player is lights up. */
  private lines(edges: readonly number[], here: number): void {
    const { pen } = this;
    pen.fillStyle = 'rgba(196,243,92,0.3)';
    pen.fillRect(edges[here]!, 0, edges[here + 1]! - edges[here]!, HEIGHT);
    pen.lineCap = 'butt';
    for (const [color, size] of [
      ['rgba(16,43,43,0.6)', 13],
      [CREAM, 7]
    ] as const) {
      pen.strokeStyle = color;
      pen.lineWidth = size;
      pen.beginPath();
      for (const x of edges.slice(1, -1)) {
        pen.moveTo(x, 0);
        pen.lineTo(x, HEIGHT);
      }
      pen.stroke();
    }
  }

  /** Somebody at the side of the picture leaves little room for the names there. */
  private labels(names: readonly string[], edges: readonly number[], here: number): void {
    const { pen } = this;
    pen.font = LABEL_FONT;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    const widths = names.map(name => pen.measureText(name).width + LABEL * 0.7);
    const middles = names.map((_, i) => (edges[i]! + edges[i + 1]!) / 2);
    const places = spread(middles, widths, edges.at(-1)!, LABEL * 0.12);
    names.forEach((name, i) => this.label(name, places[i]!, widths[i]!, i === here));
  }

  private label(name: string, x: number, width: number, isHere: boolean): void {
    const { pen } = this;
    const y = HEIGHT - LABEL * 0.9;
    pen.fillStyle = isHere ? LIME : 'rgba(16,43,43,0.8)';
    pen.beginPath();
    pen.roundRect(x - width / 2, y - LABEL * 0.65, width, LABEL * 1.3, LABEL * 0.3);
    pen.fill();
    pen.fillStyle = isHere ? INK : CREAM;
    pen.fillText(name, x, y);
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
