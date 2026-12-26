import type { Game, GameEvent } from '../game/game';
import type { WorldId } from '../view/worlds/plan';
import { Answers, type Earned } from './answers';
import { CUES, type CueName } from './cues';
import { Mixer, type Volumes } from './mixer';
import { Music } from './music';
import { fullnessOf, sceneOf } from './scene';
import { Studio } from './studio';
import { Library, Voices } from './voices';

/** Seconds in which the sound of one place turns into that of another. */
const JOURNEY = 1.2;

/** What can only be made once the player has touched the page. */
interface Desk {
  readonly context: AudioContext;
  readonly mixer: Mixer;
  readonly studio: Studio;
  readonly music: Music;
  readonly answers: Answers;
}

/** Makes the game heard. It follows the game and never changes it. */
export class Soundscape {
  private desk: Desk | null = null;
  private world: WorldId = 'sawah';
  private since = 0;
  /** The bar with which the music of a run goes on after a pause. */
  private bar = 0;
  private place: { readonly world: WorldId; leave: () => void } | null = null;

  constructor(
    private readonly game: Game,
    private volumes: Volumes,
    private readonly makeWorker: () => Worker
  ) {
    // Browsers keep a page silent until somebody touches it.
    for (const name of ['pointerdown', 'keydown']) window.addEventListener(name, () => this.open(), { capture: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void this.desk?.context.suspend();
      else void this.desk?.context.resume();
    });
    document.addEventListener('click', ({ target }) => this.desk?.answers.press(target));
    document.addEventListener('focusin', ({ target }) => this.desk?.answers.focus(target));
  }

  set(volumes: Volumes): void {
    this.volumes = { ...volumes };
    this.desk?.mixer.set(this.volumes);
  }

  hear(event: GameEvent, now: number, earned: Earned): void {
    const { desk, world, game } = this;
    const { run } = game.session ?? {};
    if (event.type === 'phase') {
      this.since = now;
      if (event.phase === 'countdown' && run?.tick === 0) this.bar = 0;
    }
    if (!desk) return;
    desk.answers.hear(event, now, earned);
    // The run and its first bar begin together.
    if (event.type === 'count') desk.music.prepare(world, this.bar, fullnessOf(run?.pace ?? 0));
  }

  /** Call it for every drawn picture. */
  update(world: WorldId, screen: string, now: number): void {
    this.world = world;
    const { desk, game } = this;
    if (!desk) return;
    if (this.place?.world !== world) this.travel(desk, world);
    const { phase, session } = game;
    const scene = sceneOf({ phase, since: now - this.since, screen, world, pace: session?.run.pace ?? 0 });
    const { music } = desk;
    music.fullness = scene.fullness;
    if (scene.song !== music.song) {
      const isPlaying = phase === 'playing';
      const next = music.stop(scene.fade);
      if (phase === 'paused' || phase === 'lost') this.bar = next;
      if (scene.song) music.play(scene.song, scene.level, scene.fade, isPlaying ? this.bar : 0);
    }
    music.setLevel(scene.level, scene.fade);
    music.update();
    desk.answers.follow();
  }

  private open(): void {
    if (this.desk) {
      if (this.desk.context.state === 'suspended' && !document.hidden) void this.desk.context.resume();
      return;
    }
    const context = new AudioContext({ latencyHint: 'interactive' });
    const mixer = new Mixer(context);
    mixer.set(this.volumes);
    const studio = new Studio(this.makeWorker);
    const library = new Library(studio, Object.keys(CUES) as CueName[]);
    const answers = new Answers(this.game, mixer, new Voices(mixer, 'effects', library), new Voices(mixer, 'ui', library));
    this.desk = { context, mixer, studio, music: new Music(context, mixer.into('music'), studio), answers };
  }

  /** The sound of a place goes on all the time, also while the music rests. */
  private travel({ context, mixer, studio }: Desk, world: WorldId): void {
    this.place?.leave();
    const out = new GainNode(context, { gain: 0 });
    let source: AudioBufferSourceNode | null = null;
    const place = {
      world,
      leave: () => {
        out.gain.setTargetAtTime(0, context.currentTime, JOURNEY / 4);
        source?.stop(context.currentTime + JOURNEY);
      }
    };
    this.place = place;
    void studio.order({ kind: 'place', world }).then(buffer => {
      if (this.place !== place) return;
      source = new AudioBufferSourceNode(context, { buffer, loop: true });
      source.onended = () => out.disconnect();
      source.connect(out).connect(mixer.into('ambience'));
      source.start();
      out.gain.setTargetAtTime(1, context.currentTime, JOURNEY / 4);
    });
  }
}
