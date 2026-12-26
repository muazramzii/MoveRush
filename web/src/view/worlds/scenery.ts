import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { air, CLOCK, follow, matt } from '../material';
import { AHEAD, BEHIND } from '../scale';
import type { World } from '../world';
import { footOf, Ground } from './ground';
import type { Prop, SegmentPlan, Spot, WorldPlan } from './plan';
import { spotsOf } from './placer';
import { Route } from './route';
import { cloudShape } from './sky';
import { Track } from './track';
import { Water } from './water';

/** Beyond this the fog has covered everything. */
const SIGHT = AHEAD + 18;
const PASSED = BEHIND + 4;

interface Dense {
  readonly mesh: THREE.InstancedMesh;
  readonly most: number;
}

/** Draws a planned world. Every segment is built once and only moved afterwards. */
export class Scenery implements World {
  readonly root = new THREE.Group();
  readonly weather: World['weather'];
  readonly obstacles: World['obstacles'];
  readonly blocks: World['blocks'];
  readonly dust: string;
  readonly flecks: string | null;
  readonly vista: number;
  readonly portrait: number;
  private readonly route: Route;
  private readonly segments: THREE.Group[];
  private readonly track: Track;
  private readonly water: Water | null;
  private readonly clouds: THREE.Mesh;
  private readonly shapes = new Map<string, THREE.BufferGeometry>();
  private readonly lights = new Map<string, THREE.Mesh>();
  private readonly paints = new Map<number, THREE.MeshStandardMaterial>();
  private readonly dense: Dense[] = [];
  private readonly soil = matt({ roughness: 1 });

  constructor(plan: WorldPlan, seed: number) {
    this.weather = plan.weather;
    this.obstacles = plan.obstacles;
    this.blocks = plan.blocks;
    this.dust = plan.dust;
    this.flecks = plan.flecks ?? null;
    this.vista = plan.vista;
    this.portrait = plan.portrait;
    this.track = new Track(plan.track);
    const fog = new THREE.Fog(plan.weather.fog, plan.weather.fogFrom, plan.weather.fogTo);
    this.water = plan.water && new Water(plan.water.level, plan.water.deep, plan.water.shine, fog);
    this.segments = plan.segments.map((segment, index) => this.segment(plan, segment, index));
    this.route = new Route(
      plan.segments.map(({ length }) => length),
      seed
    );
    // Painted in the colours of the haze already, so no light and no fog changes them.
    const far = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false, side: THREE.DoubleSide });
    const heaps = [cloudShape(plan.clouds, 9), ...(plan.mist ? [cloudShape(plan.mist, 10, true)] : [])];
    this.clouds = new THREE.Mesh(mergeGeometries(heaps), far);
    heaps.forEach(shape => shape.dispose());
    const horizon = new THREE.Mesh(plan.horizon(), far);
    horizon.frustumCulled = this.clouds.frustumCulled = false;
    this.root.add(this.track.root, horizon, this.clouds, ...this.segments);
    if (this.water) this.root.add(this.water.mesh);
  }

  update(metres: number, time: number): void {
    air.time.value = time % CLOCK;
    this.track.update(metres);
    this.water?.update(metres);
    this.clouds.rotation.y = Math.sin(time * 0.004) * 0.12;
    for (const segment of this.segments) segment.visible = false;
    for (const { segment, start } of this.route.within(metres - PASSED, metres + SIGHT)) {
      const group = this.segments[segment]!;
      group.visible = true;
      group.position.z = metres - start;
    }
  }

  setDetail(share: number): void {
    for (const { mesh, most } of this.dense) mesh.count = Math.ceil(most * share);
  }

  dispose(): void {
    this.root.traverse(node => {
      if (node instanceof THREE.InstancedMesh) node.dispose();
      if (!(node instanceof THREE.Mesh)) return;
      (node.geometry as THREE.BufferGeometry).dispose();
      (node.material as THREE.Material).dispose();
    });
    this.track.dispose();
  }

  private segment(plan: WorldPlan, segment: SegmentPlan, index: number): THREE.Group {
    const group = new THREE.Group();
    const ground = new Ground(segment, plan.seam, 40 + index);
    const land = new THREE.Mesh(ground.shape(), this.soil);
    land.receiveShadow = true;
    group.add(land);
    const kinds = new Map<string, Spot[]>();
    for (const spot of spotsOf(segment, 100 + index)) {
      const spots = kinds.get(spot.prop);
      if (spots) spots.push(spot);
      else kinds.set(spot.prop, [spot]);
    }
    for (const [name, spots] of kinds) {
      const prop = plan.props[name];
      if (!prop) throw new Error(`${plan.id}/${segment.name} has no prop called ${name}`);
      const things = this.instances(name, prop, spots, (x, along) => footOf(prop, ground, plan.water, x, along));
      group.add(things);
      if (prop.lights) group.add(this.shine(name, prop.lights, prop.traffic, things));
    }
    return group;
  }

  /** Stands wherever the things stand, but no shadow and no evening makes it darker. */
  private shine(name: string, shape: () => THREE.BufferGeometry, drift: Prop['traffic'], things: THREE.InstancedMesh): THREE.InstancedMesh {
    const first = this.lights.get(name) ?? new THREE.Mesh(shape(), follow(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide }), drift ? { drift } : {}));
    this.lights.set(name, first);
    const mesh = new THREE.InstancedMesh(first.geometry, first.material, things.count);
    mesh.instanceMatrix.copy(things.instanceMatrix);
    return mesh;
  }

  private instances(name: string, prop: Prop, spots: readonly Spot[], footAt: (x: number, along: number) => number): THREE.InstancedMesh {
    const shape = this.shapes.get(name) ?? prop.shape();
    this.shapes.set(name, shape);
    const sway = prop.sway ?? 0;
    const paint = this.paints.get(sway) ?? matt({ sway, side: sway > 0 ? THREE.DoubleSide : THREE.FrontSide });
    this.paints.set(sway, paint);
    const mesh = new THREE.InstancedMesh(shape, paint, spots.length);
    const place = new THREE.Object3D();
    // Dense props are mixed, so that a part of them still covers the whole field.
    const order = prop.isDense ? spots.map((spot, i) => ({ spot, key: (i * 7919) % spots.length })).sort((a, b) => a.key - b.key).map(({ spot }) => spot) : spots;
    order.forEach(({ x, along, turn, size }, i) => {
      place.position.set(x, footAt(x, along), -along);
      place.rotation.y = turn;
      place.scale.setScalar(size);
      place.updateMatrix();
      mesh.setMatrixAt(i, place.matrix);
    });
    mesh.castShadow = prop.hasShadow ?? true;
    mesh.receiveShadow = !prop.isDense;
    if (prop.isDense) this.dense.push({ mesh, most: spots.length });
    return mesh;
  }
}
