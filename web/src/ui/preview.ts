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

/** The player as in a mirror, with the joints that the game uses. */
export class Preview {
  readonly canvas = document.createElement('canvas');
  private readonly pen = this.canvas.getContext('2d')!;

  constructor(private readonly video: HTMLVideoElement) {
    this.canvas.setAttribute('aria-hidden', 'true');
  }

  draw(pose: Pose | null, isGood: boolean, isMirrored: boolean): void {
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
}
