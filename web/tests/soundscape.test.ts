import { beforeEach, describe, expect, it, vi } from 'vitest';
import { strengthOf } from '../src/sound/mixer';
import { Music } from '../src/sound/music';
import { fullnessOf, sceneOf, type Moment } from '../src/sound/scene';
import { secondsOfBar, type Fullness } from '../src/sound/score';
import { SONGS } from '../src/sound/songs';
import type { Order } from '../src/sound/worker';

/** Writes down what would be heard. */
class FakeContext {
  currentTime = 0;
}
const started: { order: Order & { kind: 'bar' }; at: number; stopped: number | null }[] = [];

class FakeNode {
  readonly gain = { value: 0, setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn() };
  readonly connect = vi.fn((to: unknown) => to);
  readonly disconnect = vi.fn();
}

class FakeSource extends FakeNode {
  onended: (() => void) | null = null;
  private entry: (typeof started)[number] | null = null;

  constructor(
    _: FakeContext,
    private readonly options: { buffer: unknown }
  ) {
    super();
  }

  start(at: number): void {
    this.entry = { order: this.options.buffer as Order & { kind: 'bar' }, at, stopped: null };
    started.push(this.entry);
  }

  stop(at: number): void {
    this.entry!.stopped = at;
  }
}

const BAR = secondsOfBar(SONGS.sawah);

function setUp(delay = 0) {
  const context = new FakeContext();
  const waiting: { at: number; give: () => void }[] = [];
  const order = (wanted: Order) => new Promise<AudioBuffer>(resolve => waiting.push({ at: context.currentTime + delay, give: () => resolve(wanted as unknown as AudioBuffer) }));
  const music = new Music(context as unknown as BaseAudioContext, new FakeNode() as unknown as AudioNode, { order });
  const run = async (seconds: number) => {
    for (const end = context.currentTime + seconds; context.currentTime < end; context.currentTime += 1 / 60) {
      music.update();
      for (const one of waiting.splice(0).filter(item => item.at <= context.currentTime || (waiting.push(item), false))) one.give();
      await Promise.resolve();
      await Promise.resolve();
    }
  };
  return { music, run };
}

describe('the music', () => {
  beforeEach(() => {
    started.length = 0;
    vi.stubGlobal('GainNode', FakeNode);
    vi.stubGlobal('AudioBufferSourceNode', FakeSource);
  });

  it('plays bar after bar without a gap', async () => {
    const { music, run } = setUp(0.2);
    music.play('sawah', 1, 0.1);
    await run(BAR * 6);
    expect(started.map(({ order }) => order.bar)).toEqual([0, 1, 2, 3, 4, 5, 6].slice(0, started.length));
    expect(started.length).toBeGreaterThanOrEqual(6);
    for (let i = 2; i < started.length; i++) expect(started[i]!.at - started[i - 1]!.at).toBeCloseTo(BAR, 6);
  });

  it('gets fuller only with a new bar, and within two of them', async () => {
    const { music, run } = setUp();
    music.play('sawah', 1, 0.1);
    await run(BAR * 1.5);
    music.fullness = 2;
    await run(BAR * 3);
    const parts = started.map(({ order }) => order.fullness);
    expect(parts.slice(0, 2)).toEqual([1, 1]);
    expect(parts.slice(2).every(part => part === 2)).toBe(true);
  });

  it('never lets two songs go on side by side', async () => {
    const { music, run } = setUp();
    music.play('sawah', 1, 0.1);
    await run(BAR * 2.5);
    music.play('kampung', 1, 0.5);
    const [before] = started.splice(0).slice(-1);
    expect(before!.stopped).not.toBeNull();
    await run(BAR * 3);
    expect(started.every(({ order }) => order.song === 'kampung')).toBe(true);
  });

  it('drops a bar that arrives after the song was stopped', async () => {
    const { music, run } = setUp(0.5);
    music.play('sawah', 1, 0.1);
    await run(0.2);
    music.stop(0.1);
    await run(2);
    expect(started).toEqual([]);
    expect(music.song).toBeNull();
  });

  it('goes on after a pause with the bar that would have come next', async () => {
    const { music, run } = setUp();
    music.play('sawah', 1, 0.1);
    await run(BAR * 2.5);
    const last = started.at(-1)!.order.bar;
    const next = music.stop(0.1);
    expect(next).toBe(last + 1);
    music.prepare('sawah', next, 3);
    music.fullness = 3;
    music.play('sawah', 1, 0.1, next);
    await run(0.1);
    expect(started.at(-1)!.order).toEqual({ kind: 'bar', song: 'sawah', bar: next, fullness: 3 });
  });

  it('goes on later when a bar was late, and does not tumble', async () => {
    const { music, run } = setUp(BAR * 1.4);
    music.play('sawah', 1, 0.1);
    await run(BAR * 8);
    expect(started.length).toBeGreaterThan(3);
    for (let i = 1; i < started.length; i++) expect(started[i]!.at - started[i - 1]!.at).toBeGreaterThanOrEqual(BAR - 1e-6);
  });
});

describe('what is heard when', () => {
  const at = (part: Partial<Moment>) => sceneOf({ phase: 'idle', since: 10, screen: 'home', world: 'kampung', mm: 0, ...part });

  it('previews a world only where worlds are chosen', () => {
    expect(at({}).song).toBe('home');
    expect(at({ screen: 'settings' }).song).toBe('home');
    expect(at({ screen: 'worlds' }).song).toBe('kampung');
  });

  it('leaves room for the instructions before a run', () => {
    expect(at({ phase: 'setup', screen: 'setup' })).toMatchObject({ song: 'kampung', fullness: 0 });
  });

  it('plays no groove while the runner stands still', () => {
    for (const phase of ['countdown', 'paused', 'lost', 'crashed'] as const) expect(at({ phase }).song, phase).toBeNull();
  });

  it('gives way to a crash faster than to anything else', () => {
    const crash = at({ phase: 'crashed' }).fade;
    expect(crash).toBeLessThanOrEqual(0.1);
    for (const phase of ['paused', 'lost', 'countdown', 'idle'] as const) expect(at({ phase }).fade).toBeGreaterThan(crash);
  });

  it('lets the end be heard before the calm music begins', () => {
    expect(at({ phase: 'result', since: 0.5 }).song).toBeNull();
    expect(at({ phase: 'result', since: 5 })).toMatchObject({ song: 'home' });
  });

  it('gets fuller whenever the run gets faster', () => {
    expect([0, 149_999, 150_000, 300_000, 700_000].map(fullnessOf)).toEqual([1, 1, 2, 3, 3] satisfies Fullness[]);
  });

  it('has silence at one end of the volume and all of it at the other', () => {
    expect([strengthOf(0), strengthOf(10), strengthOf(99), strengthOf(-1)]).toEqual([0, 1, 1, 0]);
    expect(strengthOf(5)).toBeGreaterThan(0.3);
  });
});
