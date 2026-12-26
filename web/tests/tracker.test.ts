import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Pose } from '../src/motion/body';
import type { FromWorker, ToWorker } from '../src/pose/protocol';
import { PoseTracker, toPose } from '../src/pose/tracker';

/** Answers when the test says so. */
class SlowWorker {
  static all: SlowWorker[] = [];
  readonly heard: ToWorker[] = [];
  onmessage: (event: { data: FromWorker }) => void = () => undefined;
  onerror: (event: { message: string }) => void = () => undefined;
  isStopped = false;

  constructor() {
    SlowWorker.all.push(this);
  }

  postMessage(message: ToWorker): void {
    this.heard.push(message);
  }

  terminate(): void {
    this.isStopped = true;
  }

  say(data: FromWorker): void {
    this.onmessage({ data });
  }

  get times(): number[] {
    return this.heard.flatMap(message => (message.type === 'look' ? [message.time] : []));
  }

  answer(time: number): void {
    this.say({ type: 'pose', time, points: null, modelMs: 5 });
  }
}

const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

describe('the tracker', () => {
  let poses: Pose[];
  let tracker: PoseTracker;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubGlobal('window', globalThis);
    vi.stubGlobal('createImageBitmap', () => Promise.resolve({ close: () => undefined }));
    SlowWorker.all = [];
    poses = [];
    const video = { videoWidth: 1280, videoHeight: 720 } as HTMLVideoElement;
    tracker = new PoseTracker(video, '/pose', () => new SlowWorker() as unknown as Worker);
    tracker.onPose = pose => poses.push(pose);
    tracker.start();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const ready = (worker: SlowWorker) => worker.say({ type: 'ready', processor: 'GPU', device: 'test', modelMs: 12 });

  const answerAll = (cardMs: number, processorMs: number) => {
    for (let i = 0; i < SlowWorker.all.length && i < 5; i++) {
      const load = SlowWorker.all[i]!.heard[0] as ToWorker & { type: 'load' };
      const modelMs = load.processor === 'GPU' ? cardMs : processorMs;
      SlowWorker.all[i]!.say({ type: 'ready', processor: load.processor, device: 'test', modelMs });
    }
    return [tracker.state, tracker.processor, SlowWorker.all.length];
  };

  it('stops loading for a run with the keyboard and loads again for the camera', () => {
    tracker.interruptLoading();
    expect(tracker.state).toBe('off');
    tracker.start();
    ready(SlowWorker.all.at(-1)!);
    tracker.interruptLoading();
    expect([tracker.state, SlowWorker.all.length]).toEqual(['ready', 2]);
  });

  it('keeps a fast graphics card without trying anything else', () => {
    expect(answerAll(15, 40)).toEqual(['ready', 'GPU', 1]);
  });

  it('leaves a slow graphics card for a faster processor', () => {
    expect(answerAll(430, 40)).toEqual(['ready', 'CPU', 2]);
  });

  it('returns to a slow graphics card when the processor is even slower', () => {
    expect(answerAll(80, 120)).toEqual(['ready', 'GPU', 3]);
  });

  it('looks at the newest picture only and never at two at once', async () => {
    const [worker] = SlowWorker.all as [SlowWorker];
    ready(worker);
    tracker.offer(1);
    await flush();
    for (const time of [2, 3, 4, 5]) tracker.offer(time);
    await flush();
    expect(worker.times).toEqual([1]);
    worker.answer(1);
    await flush();
    expect(worker.times).toEqual([1, 5]);
    worker.answer(5);
    await flush();
    expect(worker.times).toEqual([1, 5]);
    expect(poses.map(pose => pose.time)).toEqual([1, 5]);
  });

  it('asks nothing before the model is warm', async () => {
    const [worker] = SlowWorker.all as [SlowWorker];
    tracker.offer(1);
    tracker.offer(2);
    await flush();
    expect(worker.times).toEqual([]);
    ready(worker);
    await flush();
    expect(worker.times).toEqual([2]);
  });

  it('loads the model once for all runs', () => {
    tracker.start();
    tracker.start();
    expect(SlowWorker.all).toHaveLength(1);
  });

  it.each([
    ['fails', (worker: SlowWorker) => worker.say({ type: 'failed', message: 'context lost' })],
    ['crashes', (worker: SlowWorker) => worker.onerror({ message: 'crash' })]
  ])('goes on without the graphics card when the model %s', async (_, fail) => {
    const [worker] = SlowWorker.all as [SlowWorker];
    ready(worker);
    fail(worker);
    expect(worker.isStopped).toBe(true);
    const second = SlowWorker.all[1]!;
    expect(second.heard[0]).toMatchObject({ type: 'load', processor: 'CPU' });
    ready(second);
    tracker.offer(9);
    await flush();
    expect(second.times).toEqual([9]);
    second.say({ type: 'failed', message: 'again' });
    expect(tracker.state).toBe('failed');
  });

  it('starts again when the model does not answer', async () => {
    const [worker] = SlowWorker.all as [SlowWorker];
    ready(worker);
    tracker.offer(1);
    await flush();
    vi.advanceTimersByTime(4100);
    expect(worker.isStopped).toBe(true);
    expect(tracker.processor).toBe('CPU');
  });
});

describe('a pose from the model', () => {
  const values = new Float32Array(30);
  values.set([0.25, 0.1, 0.9], 0);

  it('has the right of the player on the right', () => {
    // A quarter from the left edge of the picture is on the right of somebody who faces the camera.
    expect(toPose(values, 1, 16 / 9, false).points[0]!.x).toBeCloseTo(0.444, 2);
    expect(toPose(values, 1, 16 / 9, false).points[0]!.y).toBeCloseTo(0.4, 5);
  });

  it('is turned round for a camera with mirrored pictures', () => {
    expect(toPose(values, 1, 16 / 9, true).points[0]!.x).toBeCloseTo(-0.444, 2);
  });

  it('shows nobody when nobody was found', () => {
    expect(toPose(null, 1, 16 / 9, false).points.every(point => point.confidence === 0)).toBe(true);
  });
});
