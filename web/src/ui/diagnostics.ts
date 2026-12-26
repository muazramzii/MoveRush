import type { Game } from '../game/game';
import type { PoseTracker } from '../pose/tracker';
import { Measurements, Rate } from '../pose/stats';
import type { Command } from '../sim/rules';
import type { Stage } from '../view/stage';
import { el } from './dom';

const MOVES = ['', 'left', 'right', 'jump', 'duck'];

/** Measures the way from the camera to the picture. The player only sees it after asking for it. */
export class Diagnostics {
  readonly root = el('pre', { class: 'diagnostics' });
  readonly pictures = new Rate();
  readonly frames = new Measurements(600);
  /** From taking the picture with a movement in it to the drawn picture that shows it. */
  readonly responses = new Measurements(200);
  private lastFrame = 0;
  private lastText = 0;
  private pending = NaN;
  private lastMove = '';

  constructor(
    private readonly game: Game,
    private readonly tracker: PoseTracker,
    private readonly stage: Stage
  ) {
    this.root.hidden = true;
  }

  moved(command: Command, pictureTime: number): void {
    this.lastMove = MOVES[command] ?? '';
    this.pending = pictureTime;
  }

  /** Call it right after drawing. */
  drawn(now: number): void {
    if (this.lastFrame > 0) this.frames.add((now - this.lastFrame) * 1000);
    this.lastFrame = now;
    if (!Number.isNaN(this.pending)) this.responses.add((performance.now() / 1000 - this.pending) * 1000);
    this.pending = NaN;
    if (this.root.hidden || now - this.lastText < 0.25) return;
    this.lastText = now;
    this.root.textContent = this.text(now);
  }

  /** What is kept on the graphics card. It must not grow from run to run. */
  get memory(): { geometries: number; textures: number } {
    const { geometries, textures } = this.stage.info.memory;
    return { geometries, textures };
  }

  numbers(now: number): Record<string, number | string> {
    const { tracker, frames, responses, stage } = this;
    const of = (values: Measurements, share: number) => Math.round(values.quantile(share) * 10) / 10;
    return {
      processor: tracker.processor,
      device: tracker.device,
      cameraPerSecond: this.pictures.perSecond(now),
      posesPerSecond: tracker.rate.perSecond(now),
      modelP50: of(tracker.modelTimes, 0.5),
      modelP95: of(tracker.modelTimes, 0.95),
      poseAgeP50: of(tracker.ages, 0.5),
      poseAgeP95: of(tracker.ages, 0.95),
      responses: responses.count,
      responseP50: of(responses, 0.5),
      responseP95: of(responses, 0.95),
      frameP50: of(frames, 0.5),
      frameP95: of(frames, 0.95),
      frameP99: of(frames, 0.99),
      skipped: tracker.skipped,
      drawCalls: stage.info.render.calls,
      triangles: stage.info.render.triangles
    };
  }

  private text(now: number): string {
    const n = this.numbers(now);
    const { flow, phase } = this.game;
    return [
      `phase    ${phase} / ${flow.stage}`,
      `camera   ${n.cameraPerSecond}/s, poses ${n.posesPerSecond}/s, skipped ${n.skipped}`,
      `model    ${n.modelP50} ms, p95 ${n.modelP95} (${n.processor})`,
      `pose age ${n.poseAgeP50} ms, p95 ${n.poseAgeP95}`,
      `response ${n.responseP50} ms, p95 ${n.responseP95} (${n.responses})`,
      `frame    ${n.frameP50} ms, p99 ${n.frameP99}, ${n.drawCalls} calls`,
      `body     side ${flow.side}, duck ${flow.isCrouching ? 'yes' : 'no'}, ${Math.round(flow.stepsPerMinute)} steps/min`,
      `last     ${this.lastMove}`,
      'H shows the hitboxes'
    ].join('\n');
  }
}
