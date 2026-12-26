import * as THREE from 'three';

const MOST = 6;
const SECONDS = 0.34;
const COLOR = '#ffcf4a';

/** A soft light where a coin was. It only ever adds a little to the picture and never flashes. */
export class Glow {
  readonly mesh: THREE.InstancedMesh;
  private readonly spots = Array.from({ length: MOST }, () => ({ age: SECONDS, x: 0, y: 0, z: 0 }));
  private readonly helper = new THREE.Object3D();
  private readonly color = new THREE.Color();
  private next = 0;

  constructor() {
    const material = new THREE.MeshBasicMaterial({ map: softDisc(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false });
    // The camera of a run looks straight ahead, so a plane that faces it is enough.
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, MOST);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.update(0, 0);
  }

  at(x: number, y: number, z: number): void {
    Object.assign(this.spots[this.next]!, { age: 0, x, y, z });
    this.next = (this.next + 1) % MOST;
  }

  update(seconds: number, worldSpeed: number): void {
    const { helper, mesh, color } = this;
    this.spots.forEach((spot, index) => {
      spot.age = Math.min(SECONDS, spot.age + seconds);
      spot.z += worldSpeed * seconds * 0.35;
      const share = spot.age / SECONDS;
      helper.position.set(spot.x, spot.y, spot.z);
      helper.scale.setScalar(share < 1 ? 0.7 + share * 0.9 : 0);
      helper.updateMatrix();
      mesh.setMatrixAt(index, helper.matrix);
      mesh.setColorAt(index, color.set(COLOR).multiplyScalar(0.55 * (1 - share) ** 1.5));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  clear(): void {
    for (const spot of this.spots) spot.age = SECONDS;
  }
}

function softDisc(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext('2d')!;
  const light = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  light.addColorStop(0, '#ffffff');
  light.addColorStop(0.35, '#8a8a8a');
  light.addColorStop(1, '#000000');
  pen.fillStyle = light;
  pen.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
