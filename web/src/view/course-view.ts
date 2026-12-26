import * as THREE from 'three';
import { Hazard, RULES } from '../sim/rules';
import type { Run } from '../sim/run';
import { coinShape, type ObstacleKit } from './obstacles';
import { AHEAD, BEHIND, laneX, METRES, ROWS_BEHIND } from './scale';
import { matt } from './material';

const COIN_HEIGHT = 0.95;
const HIGH_COIN_HEIGHT = 2.05;
const MOST_COINS = 160;
const MOST_OBSTACLES = 40;
/** Things grow out of the ground in the distance instead of appearing. */
const RISE = 14;
const COINS_BEHIND = 24;

/** Draws the part of the course around the runner with a handful of draw calls and no new objects. */
export class CourseView {
  readonly root = new THREE.Group();
  private readonly coins: THREE.InstancedMesh;
  private readonly kinds: { readonly mesh: THREE.InstancedMesh; count: number }[];
  private readonly blockKinds: number;
  private readonly place = new THREE.Object3D();

  constructor(kit: ObstacleKit) {
    const paint = matt({ dissolves: true });
    const shapes = [...kit.blocks, kit.low, kit.high];
    this.blockKinds = kit.blocks.length;
    this.kinds = shapes.map(shape => ({ mesh: instanced(shape, paint, MOST_OBSTACLES), count: 0 }));
    const gold = matt({ roughness: 0.32, metalness: 0.35, emissive: '#7a4a00', emissiveIntensity: 0.55 });
    this.coins = instanced(coinShape(), gold, MOST_COINS);
    this.root.add(this.coins, ...this.kinds.map(kind => kind.mesh));
  }

  /** The place of the runner includes the part of the tick that is not over yet. */
  update(run: Run, mm: number, time: number): void {
    this.drawRows(run, mm);
    this.drawCoins(run, mm, time);
  }

  dispose(): void {
    for (const mesh of [this.coins, ...this.kinds.map(kind => kind.mesh)]) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      mesh.dispose();
    }
  }

  /** Makes the next picture draw at least one of everything, unseen if need be, so that the graphics card has it ready. */
  rehearse(): void {
    for (const mesh of [this.coins, ...this.kinds.map(kind => kind.mesh)]) {
      if (mesh.count > 0) continue;
      mesh.setMatrixAt(0, NOTHING);
      finish(mesh, 1);
    }
  }

  private drawRows(run: Run, mm: number): void {
    for (const kind of this.kinds) kind.count = 0;
    const { rows } = run.course;
    // An endless course has thousands of rows behind the runner.
    for (let index = Math.max(run.cleared - ROWS_BEHIND, 0); index < rows.length; index++) {
      const row = rows[index]!;
      const ahead = (row.mm - mm) * METRES;
      if (ahead < -BEHIND) continue;
      if (ahead > AHEAD) break;
      for (let lane = 0; lane < RULES.laneCount; lane++) {
        const hazard = row.hazards[lane]!;
        if (hazard === Hazard.None || run.missed.get(row) === lane) continue;
        const block = (index * 7 + lane * 3) % this.blockKinds;
        const kind = this.kinds[hazard === Hazard.Block ? block : this.blockKinds + (hazard === Hazard.Low ? 0 : 1)]!;
        if (kind.count >= MOST_OBSTACLES) continue;
        this.put(kind.mesh, kind.count++, laneX(lane), 0, -ahead, 0, rise(ahead));
      }
    }
    for (const { mesh, count } of this.kinds) finish(mesh, count);
  }

  private drawCoins(run: Run, mm: number, time: number): void {
    let count = 0;
    const { coins } = run.course;
    for (let index = Math.max(run.coinsPassed - COINS_BEHIND, 0); index < coins.length; index++) {
      const coin = coins[index]!;
      const ahead = (coin.mm - mm) * METRES;
      if (ahead < -BEHIND) continue;
      if (ahead > AHEAD * 0.75 || count === MOST_COINS) break;
      if (run.taken.has(coin)) continue;
      const bob = Math.sin(time * 3 + ahead * 0.5) * 0.05;
      const y = (coin.airborne ? HIGH_COIN_HEIGHT : COIN_HEIGHT) + bob;
      this.put(this.coins, count++, laneX(coin.lane), y, -ahead, time * 2.4 + ahead * 0.35, rise(ahead));
    }
    finish(this.coins, count);
  }

  private put(mesh: THREE.InstancedMesh, index: number, x: number, y: number, z: number, turn: number, scale: number): void {
    this.place.position.set(x, y, z);
    this.place.rotation.y = turn;
    this.place.scale.setScalar(scale);
    this.place.updateMatrix();
    mesh.setMatrixAt(index, this.place.matrix);
  }
}

const NOTHING = new THREE.Matrix4().makeScale(0, 0, 0);

const rise = (ahead: number) => Math.max(0.001, Math.min(1, (AHEAD - ahead) / RISE));

function instanced(shape: THREE.BufferGeometry, material: THREE.Material, most: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(shape, material, most);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}

function finish(mesh: THREE.InstancedMesh, count: number): void {
  mesh.count = count;
  mesh.instanceMatrix.needsUpdate = true;
}
