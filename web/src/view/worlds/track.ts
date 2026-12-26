import * as THREE from 'three';
import { follow } from '../material';
import { randomFrom } from '../random';
import { AHEAD, BEHIND } from '../scale';
import { TRACK } from './ground';
import type { TrackLook } from './plan';

const LENGTH = AHEAD + BEHIND + 30;
const TILE = 8;
const SIZE = 512;
const KERB = { width: 0.2, height: 0.13 };

/** The three lanes and their kerbs. They stand still, and the pattern on them moves. */
export class Track {
  readonly root = new THREE.Group();
  private readonly pattern: THREE.CanvasTexture;

  constructor(look: TrackLook) {
    this.pattern = new THREE.CanvasTexture(draw(look));
    this.pattern.colorSpace = THREE.SRGBColorSpace;
    this.pattern.wrapS = this.pattern.wrapT = THREE.RepeatWrapping;
    this.pattern.anisotropy = 8;
    this.pattern.repeat.set(1, LENGTH / TILE);
    const lanes = new THREE.Mesh(
      new THREE.PlaneGeometry(TRACK, LENGTH, 1, 60).rotateX(-Math.PI / 2),
      follow(new THREE.MeshStandardMaterial({ map: this.pattern, roughness: 0.92 }))
    );
    const edge = follow(new THREE.MeshStandardMaterial({ color: look.edge, roughness: 0.8 }));
    const kerbs = [-1, 1].map(side => {
      const kerb = new THREE.Mesh(new THREE.BoxGeometry(KERB.width, KERB.height + 0.3, LENGTH, 1, 1, 60), edge);
      kerb.position.set(side * (TRACK / 2 + KERB.width / 2), KERB.height / 2 - 0.15, 0);
      return kerb;
    });
    this.root.add(lanes, ...kerbs);
    this.root.position.z = BEHIND - LENGTH / 2;
    this.root.traverse(node => {
      node.receiveShadow = true;
      node.frustumCulled = false;
    });
  }

  update(metres: number): void {
    this.pattern.offset.y = (metres / TILE) % 1;
  }

  dispose(): void {
    this.pattern.dispose();
  }
}

function draw({ base, middle, line, edge, pattern }: TrackLook): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const pen = canvas.getContext('2d')!;
  const next = randomFrom(3);
  const lane = SIZE / 3;
  for (let i = 0; i < 3; i++) {
    pen.fillStyle = i === 1 ? middle : base;
    pen.fillRect(i * lane, 0, lane + 1, SIZE);
  }
  const mark = (alpha: number, isLight: boolean) => (isLight ? `rgba(255,248,230,${alpha})` : `rgba(50,30,15,${alpha})`);
  if (pattern === 'earth' || pattern === 'asphalt') {
    const strength = pattern === 'earth' ? 0.13 : 0.08;
    for (let i = 0; i < 1100; i++) {
      pen.fillStyle = mark(strength, next() < 0.5);
      pen.fillRect(next() * SIZE, next() * SIZE, 2 + next() * 9, 2 + next() * 5);
    }
  } else if (pattern === 'planks') {
    const boards = 20;
    for (let i = 0; i < boards; i++) {
      const y = (i * SIZE) / boards;
      pen.fillStyle = mark(0.04 + next() * 0.1, i % 3 === 0);
      pen.fillRect(0, y, SIZE, SIZE / boards);
      pen.fillStyle = mark(0.38, false);
      pen.fillRect(0, y, SIZE, 3);
      for (let k = 0; k < 5; k++) {
        pen.fillStyle = mark(0.09, false);
        pen.fillRect(next() * SIZE, y + 6 + next() * 14, 40 + next() * 90, 2);
      }
    }
  } else {
    const across = 18;
    const step = SIZE / across;
    for (let y = 0; y < across; y++) {
      for (let x = -1; x < across; x++) {
        pen.fillStyle = mark(0.03 + next() * 0.09, next() < 0.45);
        pen.fillRect((x + (y % 2) / 2) * step + 1.5, y * step + 1.5, step - 3, step - 3);
      }
      pen.fillStyle = mark(0.14, false);
      pen.fillRect(0, y * step, SIZE, 2);
    }
  }
  // Two dashes for each tile, so that the lanes also show how fast the runner is.
  pen.fillStyle = line;
  for (const x of [lane, lane * 2]) for (const y of [36, 292]) pen.fillRect(x - 5, y, 10, 150);
  pen.fillStyle = edge;
  pen.fillRect(0, 0, 7, SIZE);
  pen.fillRect(SIZE - 7, 0, 7, SIZE);
  return canvas;
}
