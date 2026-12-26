import * as THREE from 'three';
import { randomFrom } from './random';
import { AHEAD, BEHIND, LANE_WIDTH } from './scale';
import { ball, build, matt, rod, type Part } from './shapes';
import type { World } from './world';

const TRACK = LANE_WIDTH * 3;
const LENGTH = AHEAD + BEHIND + 40;
const TILE = 8;
const LEAF = ['#2f7d4a', '#3c9455', '#27693f'];

/** A quiet green place to learn the movements. */
export function practiceWorld(): World {
  const root = new THREE.Group();
  const path = trackTexture();
  const track = new THREE.Mesh(new THREE.PlaneGeometry(TRACK, LENGTH), new THREE.MeshStandardMaterial({ map: path, roughness: 0.95 }));
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(260, LENGTH), new THREE.MeshStandardMaterial({ color: '#6fb159', roughness: 1 }));
  for (const plane of [track, grass]) {
    plane.rotation.x = -Math.PI / 2;
    plane.position.z = -(AHEAD - BEHIND) / 2 - 10;
    plane.receiveShadow = true;
    root.add(plane);
  }
  grass.position.y = -0.03;
  path.repeat.set(1, LENGTH / TILE);
  const palms = new Row(palm(), 34, 7, 10, 34);
  const bushes = new Row(bush(), 60, 11, 5.2, 24);
  root.add(palms.mesh, bushes.mesh, hills());
  return {
    root,
    dust: '#e8d3a4',
    obstacles: { frame: '#164c42', body: '#2f8c86', cover: '#f7c943', warning: '#fa7054', light: '#f7ecd2' },
    weather: {
      skyTop: '#4aa8dc',
      skyLow: '#e9f5ea',
      fog: '#d9eee4',
      fogFrom: 45,
      fogTo: 125,
      sun: '#fff0cf',
      sunStrength: 2.6,
      sunFrom: [-9, 16, 8],
      skyLight: '#d9f0ff',
      groundLight: '#86a866',
      ambient: 1.35
    },
    update(metres) {
      path.offset.y = (metres / TILE) % 1;
      palms.update(metres);
      bushes.update(metres);
    },
    dispose() {
      root.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        (node.geometry as THREE.BufferGeometry).dispose();
        (node.material as THREE.Material).dispose();
      });
      path.dispose();
    }
  };
}

/** Things beside the track that come round again once they are behind the runner. */
class Row {
  readonly mesh: THREE.InstancedMesh;
  private readonly spots: { x: number; along: number; turn: number; size: number }[];
  private readonly place = new THREE.Object3D();

  constructor(shape: THREE.BufferGeometry, count: number, seed: number, near: number, far: number) {
    const next = randomFrom(seed);
    this.mesh = new THREE.InstancedMesh(shape, matt({ roughness: 0.9 }), count);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.spots = Array.from({ length: count }, (_, i) => ({
      x: (i % 2 === 0 ? -1 : 1) * (near + next() ** 1.6 * (far - near)),
      along: ((i + next()) / count) * LENGTH,
      turn: next() * Math.PI * 2,
      size: 0.8 + next() * 0.6
    }));
  }

  update(metres: number): void {
    this.spots.forEach(({ x, along, turn, size }, index) => {
      const ahead = (((along - metres) % LENGTH) + LENGTH) % LENGTH;
      this.place.position.set(x, 0, BEHIND + 6 - ahead);
      this.place.rotation.y = turn;
      this.place.scale.setScalar(size);
      this.place.updateMatrix();
      this.mesh.setMatrixAt(index, this.place.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

function trackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const pen = canvas.getContext('2d')!;
  const next = randomFrom(3);
  const lane = canvas.width / 3;
  for (let i = 0; i < 3; i++) {
    pen.fillStyle = i === 1 ? '#e6cf9f' : '#dcc292';
    pen.fillRect(i * lane, 0, lane, canvas.height);
  }
  for (let i = 0; i < 900; i++) {
    pen.fillStyle = next() < 0.5 ? 'rgba(140,100,55,0.13)' : 'rgba(255,248,225,0.2)';
    pen.fillRect(next() * 512, next() * 512, 3 + next() * 9, 2 + next() * 4);
  }
  pen.fillStyle = '#fffaf0';
  for (const x of [lane, lane * 2]) pen.fillRect(x - 5, 40, 10, 240);
  pen.fillStyle = '#164c42';
  pen.fillRect(0, 0, 12, 512);
  pen.fillRect(500, 0, 12, 512);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** A coconut palm with a bent trunk and drooping leaves. */
export function palm(): THREE.BufferGeometry {
  const parts: Part[] = [];
  let x = 0;
  for (let i = 0; i < 7; i++) {
    x = 0.028 * i * i;
    parts.push({ shape: rod(0.13 - i * 0.008, 0.155 - i * 0.008, 0.86, 7), color: i % 2 === 0 ? '#8c6a48' : '#7d5d3f', at: [x, 0.4 + i * 0.8, 0], turn: [0, 0, -0.03 - i * 0.032] });
  }
  const top = 5.9;
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2 + (i % 2) * 0.2;
    const droop = 0.35 + (i % 3) * 0.22;
    for (let k = 0; k < 4; k++) {
      const out = 0.42 + k * 0.62;
      const down = droop * (k * 0.42) ** 1.7;
      parts.push({
        shape: new THREE.ConeGeometry(0.3 - k * 0.05, 0.86, 4),
        color: LEAF[(i + k) % 3]!,
        at: [x + Math.cos(angle) * out, top + 0.32 - down, Math.sin(angle) * out],
        turn: [0, -angle, -Math.PI / 2 - 0.25 - k * 0.22],
        scale: [1, 1, 0.16]
      });
    }
  }
  for (let i = 0; i < 4; i++) parts.push({ shape: ball(0.14, 8), color: '#a7792f', at: [x + Math.cos(i * 1.6) * 0.2, top + 0.05, Math.sin(i * 1.6) * 0.2] });
  return build(parts);
}

const bush = () =>
  build(
    [0, 1, 2, 3].map((i): Part => ({
      shape: ball(0.42 + (i % 2) * 0.12, 8),
      color: LEAF[i % 3]!,
      at: [Math.cos(i * 1.9) * 0.36, 0.26 + (i % 2) * 0.12, Math.sin(i * 1.9) * 0.3],
      scale: [1, 0.8, 1]
    }))
  );

function hills(): THREE.Mesh {
  const next = randomFrom(21);
  const parts = Array.from({ length: 16 }, (_, i): Part => ({
    shape: ball(1, 12),
    color: i % 2 === 0 ? '#8fc39a' : '#a6cfb2',
    at: [(i - 7.5) * 17 + next() * 8, -4, -AHEAD - 12 - next() * 22],
    scale: [16 + next() * 14, 12 + next() * 13, 10]
  }));
  return new THREE.Mesh(build(parts), matt({ roughness: 1, fog: false }));
}
