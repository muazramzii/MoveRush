import * as THREE from 'three';

export type Point = readonly [x: number, y: number, z: number];

/** Collects single triangles with their own colours, for leaves and other thin things. */
export class Sheet {
  private readonly places: number[] = [];
  private readonly colors: number[] = [];
  private readonly normals: number[] = [];
  private readonly color = new THREE.Color();

  /** Without a normal the light comes from above, which is what leaves look best with. */
  triangle(points: readonly [Point, Point, Point], colors: readonly [string, string, string], normal: Point = [0, 1, 0]): void {
    points.forEach((point, i) => {
      this.places.push(...point);
      this.normals.push(...normal);
      const { r, g, b } = this.color.set(colors[i]!);
      this.colors.push(r, g, b);
    });
  }

  /** Corners go round. The first two have the first colour, the others the second. */
  quad(corners: readonly [Point, Point, Point, Point], near: string, far: string, normal?: Point): void {
    const [a, b, c, d] = corners;
    this.triangle([a, b, c], [near, near, far], normal);
    this.triangle([a, c, d], [near, far, far], normal);
  }

  build(): THREE.BufferGeometry {
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(this.places, 3));
    shape.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    shape.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    shape.computeBoundingSphere();
    return shape;
  }
}
