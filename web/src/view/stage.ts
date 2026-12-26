import * as THREE from 'three';
import { speedAt } from '../sim/rules';
import type { Session } from '../sim/session';
import { CourseView } from './course-view';
import { Effects } from './effects';
import { Hitboxes } from './hitboxes';
import { obstacleKit } from './obstacles';
import { ARI, Runner, type Action } from './runner';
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
}

const PIXELS: Record<Quality, number> = { low: 0.75, medium: 1.25, high: 2 };
const SHADOWS: Record<Quality, number> = { low: 0, medium: 1024, high: 2048 };
const VIEW = { height: 3.5, back: 5.7, lookHeight: 1.35, lookAhead: 9, angle: 58 };

/** The three-dimensional picture. It reads the run and never changes it. */
export class Stage {
  readonly effects = new Effects();
  isCalm = false;
  readonly hitboxes = new Hitboxes();
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(VIEW.angle, 16 / 9, 0.1, 260);
  private readonly runner = new Runner(ARI);
  private readonly sun = new THREE.DirectionalLight();
  private readonly air = new THREE.HemisphereLight();
  private readonly sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private readonly blob: THREE.Mesh;
  private course: CourseView | null = null;
  private world: World | null = null;
  private quality: Quality = 'medium';
  private pixels = 1;
  private last = 0;
  private tilt = 0;
  private lastX = 0;
  private speed = 0;
  private wasAirborne = false;
  private lastStep = 0;
  /** Distance shown behind the menus, where nobody runs. */
  private strolled = 0;

  constructor(canvas: HTMLCanvasElement) {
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

  setWorld(world: World): void {
    if (this.world) this.scene.remove(this.world.root);
    this.world?.dispose();
    this.course?.dispose();
    if (this.course) this.scene.remove(this.course.root);
    this.world = world;
    this.course = new CourseView(obstacleKit(world.obstacles));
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
    const colors = this.sky.material.uniforms as { top: { value: THREE.Color }; low: { value: THREE.Color } };
    colors.top.value.set(weather.skyTop);
    colors.low.value.set(weather.skyLow);
  }

  setQuality(quality: Quality, pixels = 1): void {
    this.quality = quality;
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
  }

  resize(): void {
    const { clientWidth: width, clientHeight: height } = this.renderer.domElement;
    if (width === 0 || height === 0) return;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, PIXELS[this.quality]) * this.pixels);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    // A narrow window still has to show all three lanes.
    this.camera.fov = width / height < 1.2 ? 78 : VIEW.angle;
    this.camera.updateProjectionMatrix();
  }

  /** Forgets everything that moved in the last run. */
  reset(): void {
    this.tilt = this.speed = this.lastStep = 0;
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
    const mm = run ? run.mm + (moves ? speedAt(run.mm) * session.tickProgress : 0) : 0;
    if (!run && !this.isCalm) this.strolled += seconds * 2.2;
    const metres = run ? mm * METRES : this.strolled;
    const x = run ? laneX(run.lanePlace) : 0;
    this.follow(scene, metres, x, seconds, now);
    this.world?.update(metres, now);
    if (run) this.course?.update(run, mm, now);
    if (this.course) this.course.root.visible = Boolean(run);
    if (run) this.hitboxes.update(run, mm);
    this.effects.update(seconds, moves ? speedAt(run.mm) * METRES * 50 : 0);
    this.look(x, Boolean(moves), seconds);
    this.renderer.render(this.scene, this.camera);
  }

  private follow(scene: Scene, metres: number, x: number, seconds: number, now: number): void {
    const run = scene.session?.run;
    const drift = seconds > 0 ? (x - this.lastX) / seconds : 0;
    this.lastX = x;
    this.tilt += (Math.max(-1, Math.min(1, drift / 11)) - this.tilt) * (1 - Math.exp(-14 * seconds));
    this.runner.root.position.x = x;
    this.runner.show(this.actionOf(scene, metres, now), this.tilt, seconds);
    this.blob.position.set(x, 0.02, 0);
    this.blob.scale.setScalar(Math.max(0.45, 1 - this.runner.height * 0.4));
    const dust = this.world?.dust ?? '#ffffff';
    if (this.wasAirborne && run && !run.isAirborne && !run.isFinished) this.effects.landing(x, dust);
    this.wasAirborne = run?.isAirborne ?? false;
    const step = Math.floor(Runner.cycleOf(metres) * 2);
    if (step !== this.lastStep && run?.isMoving && !run.isAirborne && scene.isRunning) this.effects.dust(x, dust);
    this.lastStep = step;
  }

  private actionOf({ session, crashedFor, isRunning, hasWon }: Scene, metres: number, now: number): Action {
    const run = session?.run;
    if (crashedFor !== null) return { kind: 'stumbling', progress: crashedFor };
    if (hasWon) return { kind: 'cheering', progress: now };
    if (!run) return { kind: this.isCalm ? 'waiting' : 'running', progress: this.isCalm ? now : metres };
    if (run.isAirborne) return { kind: 'jumping', progress: run.jumpProgress };
    if (run.isLow) return { kind: 'ducking', progress: metres };
    return run.isMoving && isRunning ? { kind: 'running', progress: metres } : { kind: 'waiting', progress: now };
  }

  /** Stays behind the runner. A wider view at high speed shows more of what comes. */
  private look(x: number, moves: boolean, seconds: number): void {
    const { camera } = this;
    const run = moves ? 1 : 0;
    this.speed += (run - this.speed) * (1 - Math.exp(-2.5 * seconds));
    camera.position.set(x * 0.62, VIEW.height, VIEW.back + (this.isCalm ? 0 : this.speed * 0.35));
    camera.lookAt(x * 0.74, VIEW.lookHeight, -VIEW.lookAhead);
    this.sky.position.copy(camera.position);
  }
}

function skyDome(): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() } },
    vertexShader: 'varying float h; void main() { h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader:
      'uniform vec3 top; uniform vec3 low; varying float h; void main() { gl_FragColor = vec4(mix(low, top, smoothstep(-0.02, 0.42, h)), 1.0);\n#include <colorspace_fragment>\n}'
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(230, 24, 16), material);
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  return dome;
}

/** Stands in for the real shadow at low quality, so that the feet still touch the ground. */
function blobShadow(): THREE.Mesh {
  const material = new THREE.MeshBasicMaterial({ color: '#0c2323', transparent: true, opacity: 0.3, depthWrite: false });
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), material);
  blob.rotation.x = -Math.PI / 2;
  return blob;
}
