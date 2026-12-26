import * as THREE from 'three';
import { RULES } from '../sim/rules';
import type { Session } from '../sim/session';
import { CameraWork, type View } from './camera-work';
import { isSame, type Look } from './characters/cast';
import { CourseView } from './course-view';
import { demonstrate, type Demo, type Shown } from './demo';
import { Effects } from './effects';
import { Hitboxes } from './hitboxes';
import { air } from './material';
import { obstacleKit } from './obstacles';
import { CLEAR } from './poses';
import { paintSky, skyDome, type SkyDome } from './sky-dome';
import { Runner, type Action } from './runner';
import { laneX, METRES } from './scale';
import type { World } from './world';

export type Quality = 'low' | 'medium' | 'high';

/** What the picture has to show besides the run itself. */
export interface Scene {
  readonly session: Session | null;
  /** Seconds since the hit, or null. */
  readonly crashedFor: number | null;
  readonly isRunning: boolean;
  readonly hasWon: boolean;
  /** What the runner shows to the player while there is no run. */
  readonly demo: Demo | null;
}

const PIXELS: Record<Quality, number> = { low: 0.75, medium: 1.25, high: 2 };
const SHADOWS: Record<Quality, number> = { low: 0, medium: 1024, high: 2048 };
const DETAIL: Record<Quality, number> = { low: 0.45, medium: 0.8, high: 1 };
/** Seconds without another choice before the new picture is prepared for a run. */
const CALM = 0.35;
/** The way falls gently at the horizon and swings from side to side while somebody runs. */
const BEND = { down: -0.00042, side: 0.00075, often: 0.011 };

/** The three-dimensional picture. It reads the run and never changes it. */
export class Stage {
  readonly effects = new Effects();
  isCalm = false;
  readonly hitboxes = new Hitboxes();
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 260);
  private readonly work = new CameraWork(this.camera);
  private runner: Runner;
  private readonly sun = new THREE.DirectionalLight();
  private readonly air = new THREE.HemisphereLight();
  private readonly sky: SkyDome;
  private readonly blob: THREE.Mesh;
  private course: CourseView | null = null;
  private world: World | null = null;
  /** Chosen already, but not ready to be drawn. */
  private awaited: World | null = null;
  private quality: Quality = 'medium';
  private pixels = 1;
  private last = 0;
  private tilt = 0;
  private lastX = 0;
  private wasAirborne = false;
  private lastStep = 0;
  private readonly spot = new THREE.Vector3();
  private isPhotographed = false;
  private lesson: Demo['move'] | null = null;
  private lessonStart = 0;
  /** When to prepare what only appears in a run. Infinity while everything is ready. */
  private rehearsal = Infinity;

  constructor(canvas: HTMLCanvasElement, look: Look) {
    this.runner = new Runner(look);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.sky = skyDome();
    this.blob = blobShadow();
    this.sun.castShadow = true;
    Object.assign(this.sun.shadow.camera, { left: -9, right: 9, top: 14, bottom: -14, near: 1, far: 60 });
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sky, this.sun, this.sun.target, this.air, this.runner.root, this.blob, this.effects.mesh, this.hitboxes.root);
    this.setQuality('medium');
  }

  get info(): THREE.WebGLInfo {
    return this.renderer.info;
  }

  /** Shows a world as soon as the graphics card knows its materials. Until then the one before stays. */
  setWorld(world: World): void {
    this.awaited?.dispose();
    this.awaited = null;
    if (!this.world) {
      this.enter(world);
      return;
    }
    this.awaited = world;
    void this.renderer.compileAsync(world.root, this.camera, this.scene).then(() => {
      if (this.awaited !== world) return;
      this.awaited = null;
      this.enter(world);
    });
  }

  private enter(world: World): void {
    if (this.world) this.scene.remove(this.world.root);
    this.world?.dispose();
    this.course?.dispose();
    if (this.course) this.scene.remove(this.course.root);
    this.world = world;
    world.setDetail?.(DETAIL[this.quality]);
    this.course = new CourseView(obstacleKit(world.obstacles, world.blocks));
    const { weather } = world;
    this.scene.add(world.root, this.course.root);
    this.scene.fog = new THREE.Fog(weather.fog, weather.fogFrom, weather.fogTo);
    this.sun.color.set(weather.sun);
    this.sun.intensity = weather.sunStrength;
    this.sun.position.set(...weather.sunFrom);
    this.sun.target.position.set(0, 0, -7);
    this.air.color.set(weather.skyLight);
    this.air.groundColor.set(weather.groundLight);
    this.air.intensity = weather.ambient;
    paintSky(this.sky, weather);
    this.rehearsal = this.last + CALM;
  }

  /** Another runner, or other clothes. Nothing else changes. */
  dress(look: Look): void {
    const before = this.runner;
    if (isSame(look, before.look)) return;
    this.runner = new Runner(look);
    this.runner.root.visible = before.root.visible;
    this.scene.remove(before.root);
    before.dispose();
    this.scene.add(this.runner.root);
  }

  setQuality(quality: Quality, pixels = 1): void {
    this.quality = quality;
    this.world?.setDetail?.(DETAIL[quality]);
    this.pixels = pixels;
    const size = SHADOWS[quality];
    this.renderer.shadowMap.enabled = size > 0;
    this.sun.castShadow = size > 0;
    if (size > 0) this.sun.shadow.mapSize.set(size, size);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.blob.visible = size === 0;
    this.scene.traverse(node => {
      if (node instanceof THREE.Mesh && node.material instanceof THREE.Material) node.material.needsUpdate = true;
    });
    this.resize();
    this.rehearsal = this.last + CALM;
  }

  resize(): void {
    const { clientWidth: width, clientHeight: height } = this.renderer.domElement;
    if (width === 0 || height === 0) return;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, PIXELS[this.quality]) * this.pixels);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** Turns the camera to the runner for the menus, and back for a run. */
  show(view: View): void {
    this.work.show(view, this.isCalm);
  }

  /** Shows a place without the runner, for the pictures of the worlds. */
  photograph(): void {
    this.runner.root.visible = false;
    this.work.show('run', true);
    this.isPhotographed = true;
  }

  /** Where a point of the track is on the screen, in pixels of the page. */
  screenOf(x: number, y: number): readonly [x: number, y: number] {
    const { clientWidth, clientHeight } = this.renderer.domElement;
    const point = this.spot.set(x, y, 0).project(this.camera);
    return [((point.x + 1) / 2) * clientWidth, ((1 - point.y) / 2) * clientHeight];
  }

  /** Forgets everything that moved in the last run. */
  reset(): void {
    this.tilt = this.lastStep = 0;
    this.lastX = laneX(1);
    this.wasAirborne = false;
    this.effects.clear();
  }

  draw(scene: Scene, now: number): void {
    const seconds = Math.min(Math.max(now - this.last, 0), 0.1);
    this.last = now;
    const { session } = scene;
    const run = session?.run;
    const moves = run?.isMoving && scene.isRunning && !run.isFinished;
    const mm = run ? run.mm + (moves ? run.speed * session.tickProgress : 0) : 0;
    const metres = run ? mm * METRES : ((this.isPhotographed ? this.world?.portrait : this.world?.vista) ?? 0);
    const shown = this.teach(scene, now);
    const x = run ? laneX(run.lanePlace) : (shown?.x ?? 0);
    this.follow(scene, shown, metres, x, seconds, now);
    air.bend.value.set(this.isCalm ? 0 : Math.sin(metres * BEND.often) * BEND.side, BEND.down);
    this.world?.update(metres, now);
    if (run) this.course?.update(run, mm, now);
    const isRehearsal = now > this.rehearsal || (Boolean(run) && this.rehearsal < Infinity);
    if (isRehearsal) {
      this.course?.rehearse();
      this.rehearsal = Infinity;
    }
    if (this.course) this.course.root.visible = Boolean(run) || isRehearsal;
    if (run) this.hitboxes.update(run, mm);
    this.effects.update(seconds, moves ? run.speed * METRES * RULES.tickRate : 0);
    this.work.update(x, moves ? (run.speed - JOG_SPEED) / (SPRINT_SPEED - JOG_SPEED) : null, this.isCalm, seconds);
    this.sky.position.copy(this.camera.position);
    this.renderer.render(this.scene, this.camera);
  }

  private follow(scene: Scene, shown: Shown | null, metres: number, x: number, seconds: number, now: number): void {
    const run = scene.session?.run;
    const drift = seconds > 0 ? (x - this.lastX) / seconds : 0;
    this.lastX = x;
    const tilt = shown?.tilt ?? Math.max(-1, Math.min(1, drift / 11));
    this.tilt += (tilt - this.tilt) * (1 - Math.exp(-14 * seconds));
    this.runner.root.position.x = x;
    this.runner.facing = this.work.facing;
    this.runner.show(shown?.action ?? this.actionOf(scene, metres, now), this.tilt, seconds);
    this.blob.position.set(x, 0.02, this.runner.back);
    this.blob.scale.setScalar(Math.max(0.45, 1 - this.runner.height * 0.4));
    const dust = this.world?.dust ?? '#ffffff';
    if (this.wasAirborne && run && !run.isAirborne && !run.isFinished) this.effects.landing(x, dust);
    this.wasAirborne = run?.isAirborne ?? false;
    const step = Math.floor(Runner.cycleOf(metres) * 2);
    if (step !== this.lastStep && run?.isMoving && !run.isAirborne && scene.isRunning) {
      this.effects.dust(x, dust);
      const flecks = this.world?.flecks;
      if (flecks && step % 2 === 0) this.effects.fleck(x, flecks);
    }
    this.lastStep = step;
  }

  /** Every movement is shown from its beginning. */
  private teach({ demo }: Scene, now: number): Shown | null {
    if (this.lesson !== (demo?.move ?? null)) {
      this.lesson = demo?.move ?? null;
      this.lessonStart = now;
      if (demo) this.show('lesson');
    }
    return demo && demonstrate(demo, now - this.lessonStart);
  }

  private actionOf({ session, crashedFor, isRunning, hasWon }: Scene, metres: number, now: number): Action {
    const run = session?.run;
    if (crashedFor !== null) return { kind: 'stumbling', progress: crashedFor };
    if (hasWon) return { kind: 'cheering', progress: now, back: run?.isCrashed ? CLEAR : 0 };
    if (!run) return { kind: this.isCalm ? 'waiting' : 'greeting', progress: now };
    if (run.isAirborne) return { kind: 'jumping', progress: run.jumpProgress };
    if (run.isLow) return { kind: 'ducking', progress: metres };
    return run.isMoving && isRunning ? { kind: 'running', progress: metres, energy: energyOf(run.speed) } : { kind: 'waiting', progress: now };
  }
}

/** Millimetres for each tick at the beginning of the challenge. */
const JOG_SPEED = 100;
/** The highest speed of an endless run. */
const SPRINT_SPEED = 160;
/** A run begins as a jog and ends as a sprint. */
const ENERGY = { jog: 0.84, more: 1.1 };
const energyOf = (speed: number) => ENERGY.jog + ENERGY.more * (speed / JOG_SPEED - 1);

/** Stands in for the real shadow at low quality, so that the feet still touch the ground. */
function blobShadow(): THREE.Mesh {
  const material = new THREE.MeshBasicMaterial({ color: '#0c2323', transparent: true, opacity: 0.3, depthWrite: false });
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), material);
  blob.rotation.x = -Math.PI / 2;
  return blob;
}
