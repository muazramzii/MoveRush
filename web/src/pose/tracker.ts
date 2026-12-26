import type { Point, Pose } from '../motion/body';
import type { FromWorker, Processor, ToWorker } from './protocol';
import { Measurements, Rate } from './stats';

const JOINT_VALUES = 3;
const PICTURE_WIDTH = 640;
/** A model that does not answer for this long is started again. */
const SILENCE = 4000;
/** Milliseconds for one look. A graphics card above this is compared with the processor. */
const SLOW_LOOK = 60;

export type TrackerState = 'off' | 'loading' | 'ready' | 'failed';

/**
 * Asks the pose model about the newest picture only. While it works, new pictures replace each other
 * instead of waiting in a queue, so a slow computer sees less often but never late.
 */
export class PoseTracker {
  onPose: (pose: Pose) => void = () => undefined;
  onState: (state: TrackerState) => void = () => undefined;
  /** True for a camera that delivers mirrored pictures. */
  isMirrored = false;
  state: TrackerState = 'off';
  processor: Processor = 'GPU';
  device = '';
  /** Milliseconds: the model alone, and from taking the picture to the pose. */
  readonly modelTimes = new Measurements();
  readonly ages = new Measurements();
  readonly rate = new Rate();
  skipped = 0;
  private worker: Worker | null = null;
  private isBusy = false;
  private newest = -Infinity;
  private shown = -Infinity;
  private aspect = 16 / 9;
  private alarm = 0;
  /** What a slow graphics card needs, or zero while nothing speaks against it. */
  private cardMs = 0;

  constructor(
    private readonly video: HTMLVideoElement,
    private readonly path: string,
    private readonly createWorker: () => Worker
  ) {}

  /** Loads the model and lets it compile. Later calls cost nothing, so a new run never waits. */
  start(processor: Processor = this.processor): void {
    if (this.worker) return;
    this.processor = processor;
    this.setState('loading');
    this.worker = this.createWorker();
    this.worker.onmessage = ({ data }: MessageEvent<FromWorker>) => this.receive(data);
    this.worker.onerror = event => this.recover(event.message);
    this.tell({ type: 'load', path: this.path, processor });
  }

  stop(): void {
    window.clearTimeout(this.alarm);
    this.worker?.terminate();
    this.worker = null;
    this.isBusy = false;
    this.setState('off');
  }

  /** Loading blocks the graphics card for up to a second at a time. A run with the keyboard does without it. */
  interruptLoading(): void {
    if (this.state === 'loading') this.stop();
  }

  /** A new picture is in the video element. */
  offer(time: number): void {
    if (this.newest > this.shown && this.isBusy) this.skipped++;
    this.newest = time;
    void this.look();
  }

  private async look(): Promise<void> {
    if (this.state !== 'ready' || this.isBusy || this.newest <= this.shown) return;
    const { video, newest: time } = this;
    if (video.videoWidth === 0) return;
    this.isBusy = true;
    this.shown = time;
    const { worker } = this;
    this.aspect = video.videoWidth / video.videoHeight;
    // The model works with 256 pixels, so a small copy loses nothing and travels faster.
    const picture = await createImageBitmap(video, {
      resizeWidth: PICTURE_WIDTH,
      resizeHeight: Math.round(PICTURE_WIDTH / this.aspect),
      resizeQuality: 'low'
    }).catch(() => null);
    if (worker !== this.worker) {
      picture?.close();
      return;
    }
    if (!picture) {
      this.isBusy = false;
      return;
    }
    window.clearTimeout(this.alarm);
    this.alarm = window.setTimeout(() => this.recover('no answer'), SILENCE);
    this.tell({ type: 'look', picture, time }, [picture]);
  }

  private receive(message: FromWorker): void {
    switch (message.type) {
      case 'ready':
        this.device = message.device;
        if (this.isOtherFaster(message.modelMs)) {
          this.stop();
          this.start(this.processor === 'GPU' ? 'CPU' : 'GPU');
          break;
        }
        this.setState('ready');
        void this.look();
        break;
      case 'failed':
        this.recover(message.message);
        break;
      case 'pose': {
        window.clearTimeout(this.alarm);
        this.isBusy = false;
        const now = performance.now();
        this.modelTimes.add(message.modelMs);
        this.ages.add(now - message.time * 1000);
        this.rate.add(now / 1000);
        this.onPose(toPose(message.points, message.time, this.aspect, this.isMirrored));
        void this.look();
        break;
      }
    }
  }

  /** Tries the processor instead of a slow graphics card, and returns to the card when that was no better. */
  private isOtherFaster(modelMs: number): boolean {
    if (this.processor === 'CPU') return this.cardMs > 0 && modelMs > this.cardMs;
    if (this.cardMs > 0 || modelMs <= SLOW_LOOK) return false;
    this.cardMs = modelMs;
    return true;
  }

  /** Graphics drivers fail now and then. The processor alone is slower but always there. */
  private recover(reason: string): void {
    const { processor } = this;
    console.warn(`Pose model on ${processor} stopped: ${reason}`);
    this.stop();
    this.cardMs = 0;
    if (processor === 'GPU') this.start('CPU');
    else this.setState('failed');
  }

  private tell(message: ToWorker, transfer: Transferable[] = []): void {
    this.worker?.postMessage(message, transfer);
  }

  private setState(state: TrackerState): void {
    if (state === this.state) return;
    this.state = state;
    this.onState(state);
  }
}

const NOBODY: Point = { x: 0, y: 0, confidence: 0 };

/** From shares of the picture to heights from its middle. X grows to the player's right. */
export function toPose(values: Float32Array | null, time: number, aspect: number, isMirrored: boolean): Pose {
  const points = Array.from({ length: 10 }, (_, joint): Point => {
    if (!values) return NOBODY;
    const [x, y, confidence] = values.subarray(joint * JOINT_VALUES) as unknown as [number, number, number];
    return { x: (isMirrored ? x - 0.5 : 0.5 - x) * aspect, y: 0.5 - y, confidence };
  });
  return { time, halfWidth: aspect / 2, points };
}
