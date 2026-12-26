import * as THREE from 'three';
import { Glow } from './glow';

interface Grain {
  life: number;
  readonly speed: THREE.Vector3;
  readonly place: THREE.Vector3;
  size: number;
  fall: number;
  /** Paper turns while it falls. Everything else is round enough. */
  isPaper: boolean;
}

const MOST = 180;
/** Seconds of confetti, and pieces in each of them. */
const PARTY = { seconds: 2.4, often: 46 };
const PAPER = ['#c4f35c', '#f7c943', '#fa7054', '#69d0e5', '#f7f4e8'];

/** Small things that fly: dust below the feet, sparks of a coin, confetti. All in one draw call. */
export class Effects {
  readonly mesh: THREE.InstancedMesh;
  isQuiet = false;
  private readonly grains: Grain[] = Array.from({ length: MOST }, () => ({
    life: 0,
    speed: new THREE.Vector3(),
    place: new THREE.Vector3(),
    size: 0,
    fall: 0,
    isPaper: false
  }));
  private readonly helper = new THREE.Object3D();
  private readonly color = new THREE.Color();
  private readonly glow = new Glow();
  private next = 0;
  private party = 0;
  private partyAt = 0;
  private owed = 0;

  constructor() {
    const material = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.92 });
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), material, MOST);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < MOST; i++) this.mesh.setColorAt(i, this.color.set('#ffffff'));
    this.mesh.add(this.glow.mesh);
    this.update(0, 0);
  }

  coin(x: number, y: number): void {
    if (!this.isQuiet) this.glow.at(x, y, -0.1);
    this.burst(9, x, y, -0.2, '#ffdf6b', { spread: 2.6, up: 2.2, size: 0.06, life: 0.42, fall: 5 });
  }

  dust(x: number, color: string): void {
    this.burst(2, x, 0.05, 0.15, color, { spread: 0.7, up: 0.7, size: 0.07, life: 0.4, fall: 1 });
  }

  /** A blade of grass or a leaf that the shoes throw up. */
  fleck(x: number, color: string): void {
    this.burst(1, x, 0.08, 0.1, color, { spread: 1.1, up: 1.9, size: 0.055, life: 0.5, fall: 6 });
  }

  /** Confetti from both sides of the track, over the runner. */
  celebrate(x: number): void {
    this.party = PARTY.seconds;
    this.partyAt = x;
  }

  /** A ring of dust that runs away over the ground. */
  landing(x: number, color: string): void {
    this.burst(18, x, 0.05, 0, color, { spread: 2.7, up: 0.5, size: 0.1, life: 0.42, fall: 1.5, isRing: true });
  }

  crash(x: number): void {
    this.burst(16, x, 1.1, -0.5, '#fff1c2', { spread: 3.4, up: 2.8, size: 0.09, life: 0.7, fall: 6 });
    this.burst(10, x, 0.9, -0.5, '#fa7054', { spread: 3, up: 2.4, size: 0.08, life: 0.7, fall: 6 });
  }

  /** The world moves towards the camera, and the grains move with it. */
  update(seconds: number, worldSpeed: number): void {
    const { helper } = this;
    this.glow.update(seconds, worldSpeed);
    this.party = Math.max(0, this.party - seconds);
    this.owed = this.party > 0 ? this.owed + PARTY.often * seconds : 0;
    for (; this.owed >= 1; this.owed--) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const color = PAPER[Math.floor(Math.random() * PAPER.length)]!;
      this.burst(1, this.partyAt + side * 1.7, 1.4, -1.2, color, { spread: 1.5, up: 5.2, size: 0.09, life: 1.7, fall: 4.6, isPaper: true });
    }
    this.grains.forEach((grain, index) => {
      grain.life = Math.max(0, grain.life - seconds);
      grain.speed.y -= grain.fall * seconds;
      grain.place.addScaledVector(grain.speed, seconds);
      grain.place.z += worldSpeed * seconds;
      helper.position.copy(grain.place);
      const size = grain.life > 0 ? grain.size * Math.min(1, grain.life * 5) : 0;
      if (grain.isPaper) {
        helper.rotation.set(grain.life * 7 + index, index, grain.life * 4);
        helper.scale.set(size * 1.3, size * 0.12, size * 0.8);
      } else {
        helper.rotation.set(0, 0, 0);
        helper.scale.setScalar(size);
      }
      helper.updateMatrix();
      this.mesh.setMatrixAt(index, helper.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear(): void {
    this.party = 0;
    this.glow.clear();
    for (const grain of this.grains) grain.life = 0;
  }

  private burst(count: number, x: number, y: number, z: number, color: string, kind: { spread: number; up: number; size: number; life: number; fall: number; isRing?: boolean; isPaper?: boolean }): void {
    if (this.isQuiet) return;
    this.color.set(color);
    for (let i = 0; i < count; i++) {
      const index = this.next;
      this.next = (this.next + 1) % MOST;
      const grain = this.grains[index]!;
      const angle = ((kind.isRing ? i + 0.5 : Math.random() * count) / count) * Math.PI * 2;
      const speed = kind.spread * (kind.isRing ? 1 : 0.4 + Math.random() * 0.6);
      grain.place.set(x, y, z);
      grain.speed.set(Math.cos(angle) * speed, kind.up * (0.4 + Math.random()), Math.sin(angle) * speed * 0.6);
      grain.size = kind.size * (0.6 + Math.random() * 0.8);
      grain.life = kind.life * (0.7 + Math.random() * 0.5);
      grain.fall = kind.fall;
      grain.isPaper = kind.isPaper ?? false;
      this.mesh.setColorAt(index, this.color);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
