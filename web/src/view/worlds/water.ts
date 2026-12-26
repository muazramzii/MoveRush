import * as THREE from 'three';
import { air } from '../material';
import { AHEAD, BEHIND } from '../scale';

const LENGTH = AHEAD + BEHIND + 60;

/** A sheet of water below the land. It is seen wherever the ground of a segment goes deeper. */
export class Water {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly travel = { value: 0 };

  constructor(level: number, deep: string, shine: string, fog: THREE.Fog) {
    const material = new THREE.ShaderMaterial({
      uniforms: {
        bend: air.bend,
        time: air.time,
        travel: this.travel,
        deep: { value: new THREE.Color(deep) },
        shine: { value: new THREE.Color(shine) },
        fogColor: { value: fog.color.clone().convertLinearToSRGB() },
        fogEnds: { value: new THREE.Vector2(fog.near, fog.far) }
      },
      vertexShader: /* glsl */ `
        uniform vec2 bend;
        varying vec2 place;
        varying float depth;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          place = world.xz;
          vec4 view = viewMatrix * world;
          float far = max(0.0, -view.z - 8.0);
          view.xy += bend * far * far;
          depth = -view.z;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 deep;
        uniform vec3 shine;
        uniform vec3 fogColor;
        uniform vec2 fogEnds;
        uniform float time;
        uniform float travel;
        varying vec2 place;
        varying float depth;
        void main() {
          vec2 p = vec2(place.x, place.y - travel);
          float swell = sin(p.x * 0.9 + sin(p.y * 0.55 + time * 0.5) * 1.6 + time * 0.7);
          float ripple = sin(p.y * 2.6 + sin(p.x * 1.4 - time * 0.8) * 1.2 + time * 1.3);
          // Far water mirrors the sky, near water shows its own colour.
          float mirror = smoothstep(4.0, 70.0, depth);
          vec3 color = mix(deep, shine, clamp(0.18 + 0.12 * swell + 0.62 * mirror, 0.0, 1.0));
          float glint = smoothstep(0.86, 0.97, swell * 0.5 + ripple * 0.5) * (1.0 - smoothstep(35.0, 90.0, depth));
          color += glint * 0.4;
          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogEnds.x, fogEnds.y, depth));
        }`
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(320, LENGTH, 16, 40).rotateX(-Math.PI / 2), material);
    this.mesh.position.set(0, level, BEHIND - LENGTH / 2);
    this.mesh.frustumCulled = false;
  }

  update(metres: number): void {
    // The pattern repeats after a while, which keeps the numbers small on long runs.
    this.travel.value = metres % 1000;
  }
}
