import * as THREE from 'three';

/** Seconds after which the time begins again, because a graphics card is inexact with large numbers. */
export const CLOCK = 600;

/** Shared by everything in the scene, so that one change moves all of it. */
export const air = {
  /** How strongly the way bends to the side and down in the distance. */
  bend: { value: new THREE.Vector2() },
  time: { value: 0 }
};

/** Close to the runner everything is straight, so what is seen is what counts. */
const STRAIGHT = '8.0';

const BEND = /* glsl */ `
  float far = max(0.0, -mvPosition.z - ${STRAIGHT});
  mvPosition.xy += bend * far * far;
  gl_Position = projectionMatrix * mvPosition;`;

const SWAY = /* glsl */ `
  #ifdef USE_INSTANCING
    vec2 root = instanceMatrix[3].xz;
  #else
    vec2 root = vec2(0.0);
  #endif
  float gust = sin(time * 1.6 + root.x * 0.35 + root.y * 0.22) + 0.4 * sin(time * 3.7 + root.x * 1.3);
  transformed.x += sway * gust * position.y * position.y;
  transformed.z += sway * 0.5 * gust * position.y * position.y;`;

/** What is between the camera and the runner dissolves in a fine pattern, so that it never hides the runner. */
const DISSOLVE = /* glsl */ `
  #include <clipping_planes_fragment>
  float solid = smoothstep(3.6, 5.8, vViewPosition.z);
  if (solid < 1.0) {
    vec2 cell = mod(floor(gl_FragCoord.xy), 4.0);
    vec2 half_ = mod(cell, 2.0);
    vec2 whole = floor(cell / 2.0);
    float order = mod(half_.x * 2.0 + half_.y * 3.0, 4.0) * 4.0 + mod(whole.x * 2.0 + whole.y * 3.0, 4.0);
    if ((order + 0.5) / 16.0 >= solid) discard;
  }`;

export interface Following {
  /** Metres that the wind moves something of one metre height. It grows with the square of the height. */
  readonly sway?: number;
  /** Dissolves close to the camera. */
  readonly dissolves?: boolean;
  /** Moves along z: metres in a second, and after how many metres the pattern repeats. */
  readonly drift?: readonly [speed: number, every: number];
}

export interface MattOptions extends THREE.MeshStandardMaterialParameters, Omit<Following, 'drift'> {}

/** Makes a material follow the bend of the way, and the wind if it is asked for. */
export function follow<T extends THREE.Material>(material: T, { sway = 0, dissolves = false, drift }: Following = {}): T {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { bend: air.bend, time: air.time, sway: { value: sway }, drift: { value: new THREE.Vector2(...(drift ?? [0, 1])) } });
    shader.vertexShader = `uniform vec2 bend;\nuniform float time;\nuniform float sway;\nuniform vec2 drift;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${sway > 0 ? SWAY : ''}${drift ? 'transformed.z += mod(time * drift.x, drift.y);' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${BEND}`);
    // Leaves are as bright from below as from above.
    if (sway > 0) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal *= faceDirection;');
    if (dissolves) shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>', DISSOLVE);
  };
  material.customProgramCacheKey = () => `follow${sway > 0 ? '-sway' : ''}${dissolves ? '-dissolve' : ''}${drift ? '-drift' : ''}`;
  return material;
}

export function matt({ sway = 0, dissolves = false, ...options }: MattOptions = {}): THREE.MeshStandardMaterial {
  return follow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0, ...options }), { sway, dissolves });
}
