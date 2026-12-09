<script lang="ts">
  import { T, useTask, useThrelte } from "@threlte/core";
  import { onDestroy } from "svelte";
  import { Color, DoubleSide, ShaderMaterial } from "three";
  import type { Mesh } from "three";

  type Props = {
    position: [number, number, number];
    width: number;
    height: number;
    color: string;
    strength: number;
    seed: number;
    /** How thin the plume starts and how wide it ends, as fractions of the width. */
    spread?: [number, number];
    running: boolean;
    /** Optional deterministic clock in seconds (used during frame-by-frame capture). */
    clockSec?: number;
  };
  let { position, width, height, color, strength, seed, spread = [0.08, 0.34], running, clockSec }: Props = $props();

  const { camera, invalidate } = useThrelte();
  const FRAME = 1 / 30;

  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new Color() },
      uStrength: { value: 0 },
      uSeed: { value: 0 },
      uSpread: { value: [0, 0] },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uStrength;
      uniform float uSeed;
      uniform vec2 uSpread;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      float fbm(vec2 p) {
        float total = 0.0;
        float gain = 0.5;
        for (int octave = 0; octave < 4; octave++) {
          total += noise(p) * gain;
          p = p * 2.03 + 17.0;
          gain *= 0.5;
        }
        return total;
      }

      void main() {
        float rise = uTime * 0.16;
        float sway = (noise(vec2(vUv.y * 2.2 - rise * 1.4, uSeed)) - 0.5) * 0.62 * vUv.y;
        float across = vUv.x - 0.5 - sway;
        float reach = mix(uSpread.x, uSpread.y, vUv.y);
        float body = smoothstep(reach, 0.0, abs(across));
        float billow = fbm(vec2(across * 4.0 + uSeed, vUv.y * 2.6 - rise * 2.4));
        float curl = fbm(vec2(across * 9.0 - rise, vUv.y * 6.0 - rise * 3.6 + uSeed));
        float alpha = body * smoothstep(0.18, 0.62, billow * 0.62 + curl * 0.5);
        alpha *= smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.4, vUv.y);
        gl_FragColor = vec4(uColor, alpha * uStrength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  onDestroy(() => material.dispose());
  $effect(() => {
    material.uniforms.uColor!.value.set(color);
    material.uniforms.uStrength!.value = strength;
    material.uniforms.uSeed!.value = seed;
    material.uniforms.uSpread!.value = spread;
    invalidate();
  });

  let mesh = $state<Mesh>();
  let waited = 0;

  // The plume is a flat sheet, so it has to keep facing the lens as the camera leans in and out.
  useTask(() => mesh?.quaternion.copy(camera.current.quaternion), { autoInvalidate: false });

  // Half the display's rate is plenty for smoke, and halves what an idle desk costs.
  useTask(
    (delta) => {
      waited += delta;
      // A little under a frame's worth, or a display that ticks a hair early turns every other frame into every third.
      if (waited < FRAME * 0.9) return;
      material.uniforms.uTime!.value += waited;
      waited = 0;
      invalidate();
    },
    { autoInvalidate: false, running: () => running && clockSec === undefined },
  );
  $effect(() => {
    if (clockSec !== undefined) {
      material.uniforms.uTime!.value = clockSec;
      invalidate();
    } else if (running) {
      invalidate();
    }
  });
</script>

<T.Mesh bind:ref={mesh} {position} renderOrder={3}>
  <T.PlaneGeometry
    args={[width, height]}
    oncreate={(plane) => {
      plane.translate(0, height / 2, 0);
    }}
  />
  <T is={material} dispose={false} />
</T.Mesh>
