import * as THREE from 'three';
import type { Weather } from './world';

interface SkyUniforms extends Record<string, THREE.IUniform> {
  top: { value: THREE.Color };
  low: { value: THREE.Color };
  glow: { value: THREE.Color };
  sun: { value: THREE.Vector3 };
  strength: { value: number };
}

export type SkyDome = THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial & { uniforms: SkyUniforms }>;

/** The colour of the sky from the horizon upwards, with the light around a low sun. */
export function skyDome(): SkyDome {
  const uniforms: SkyUniforms = {
    top: { value: new THREE.Color() },
    low: { value: new THREE.Color() },
    glow: { value: new THREE.Color() },
    sun: { value: new THREE.Vector3(0, 0, -1) },
    strength: { value: 0 }
  };
  const material = Object.assign(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: /* glsl */ `
        varying vec3 way;
        void main() {
          way = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 top;
        uniform vec3 low;
        uniform vec3 glow;
        uniform vec3 sun;
        uniform float strength;
        varying vec3 way;
        void main() {
          vec3 here = normalize(way);
          vec3 color = mix(low, top, smoothstep(-0.02, 0.46, here.y));
          float near = max(0.0, dot(here, sun));
          float light = 0.55 * pow(near, 7.0) + 0.5 * pow(near, 60.0) + smoothstep(0.9982, 0.9988, near);
          color = mix(color, glow, clamp(light * strength, 0.0, 1.0));
          gl_FragColor = vec4(color, 1.0);
          #include <colorspace_fragment>
        }`
    }),
    { uniforms }
  );
  const dome = new THREE.Mesh(new THREE.SphereGeometry(230, 32, 20), material);
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  return dome;
}

export function paintSky({ material: { uniforms } }: SkyDome, { skyTop, skyLow, glow }: Weather): void {
  uniforms.top.value.set(skyTop);
  uniforms.low.value.set(skyLow);
  uniforms.strength.value = glow?.strength ?? 0;
  if (!glow) return;
  uniforms.glow.value.set(glow.color);
  uniforms.sun.value.set(...glow.from).normalize();
}
