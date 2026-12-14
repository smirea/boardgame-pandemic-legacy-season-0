<script lang="ts" module>
  import { OctahedronGeometry, PlaneGeometry, SphereGeometry } from "three";

  const FLASH_GEO = new SphereGeometry(1, 20, 16);
  const SPARK_GEO = new OctahedronGeometry(1, 0);
  const SMOKE_GEO = new PlaneGeometry(1, 1);
  const SPARK_COUNT = 22;
</script>

<script lang="ts">
  import PieceBeacon from "./PieceBeacon.svelte";
  import type { CityId } from "@repo/game";
  import { T, useTask, useThrelte } from "@threlte/core";
  import { onDestroy } from "svelte";
  import {
    AdditiveBlending,
    Color,
    DoubleSide,
    InstancedMesh,
    Matrix4,
    MeshBasicMaterial,
    Quaternion,
    ShaderMaterial,
    Vector3,
    type Mesh,
  } from "three";
  import { CITY_POS } from "#lib/board/mapData.ts";
  import { sheetToDesk } from "../layout.ts";
  import type { Palette } from "../palette.ts";

  export type ExplosionKind = "incident" | "medusa" | "briefcase";

  export type ExplosionSpec = {
    id: string;
    city: CityId;
    kind: ExplosionKind;
    /** 0 = inactive, 0..1 = deterministic detonation lifecycle (flash → shockwave → embers → smoke). */
    progress: number;
    seed?: number;
  };

  type Props = {
    spec: ExplosionSpec;
    palette: Palette;
  };
  let { spec, palette }: Props = $props();

  const { camera, invalidate } = useThrelte();

  const spot = $derived(sheetToDesk(CITY_POS[spec.city]));
  const p = $derived(Math.min(1, Math.max(0, spec.progress)));
  const active = $derived(p > 0.002 && p < 0.998);

  const primaryColor = $derived(
    spec.kind === "medusa" ? palette.medusa : spec.kind === "briefcase" ? palette.attention : palette.ember,
  );
  const rimColor = $derived(
    spec.kind === "medusa" ? palette.positive : spec.kind === "briefcase" ? palette.classified : palette.stamp,
  );

  // Deterministic 22-spark ballistic burst radiating from the blast center with gravity bounce.
  const sparks = $derived.by(() => {
    const seed = spec.seed ?? spec.city.length * 17 + 3;
    const list: { angle: number; speed: number; up: number; size: number; drag: number }[] = [];
    for (let i = 0; i < 22; i++) {
      const h1 = Math.abs(Math.sin((seed + i * 12.9898) * 78.233)) % 1;
      const h2 = Math.abs(Math.sin((seed + i * 45.164) * 37.719)) % 1;
      const h3 = Math.abs(Math.sin((seed + i * 91.7) * 19.19)) % 1;
      list.push({
        angle: (i / 22) * Math.PI * 2 + (h1 - 0.5) * 0.28,
        speed: 0.045 + h2 * 0.095,
        up: 0.055 + h3 * 0.11,
        size: 0.0024 + h1 * 0.0028,
        drag: 0.65 + h2 * 0.35,
      });
    }
    return list;
  });

  // Volumetric shader plume for rising scorched/bio blast cloud.
  const smokeMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      uProgress: { value: 0 },
      uCoreColor: { value: new Color() },
      uSmokeColor: { value: new Color() },
      uSeed: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform vec3 uCoreColor;
      uniform vec3 uSmokeColor;
      uniform float uSeed;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float t = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          t += noise(p) * a;
          p = p * 2.05 + 13.7;
          a *= 0.5;
        }
        return t;
      }

      void main() {
        vec2 centered = (vUv - vec2(0.5, 0.34)) * vec2(1.15, 1.05);
        float d = length(centered);
        float turb = fbm(vec2(vUv.x * 4.5 + uSeed, vUv.y * 4.2 - uProgress * 2.8));
        float radius = mix(0.14, 0.48, smoothstep(0.0, 0.65, uProgress));
        float cloud = smoothstep(radius, radius * 0.25, d + (turb - 0.5) * 0.24);
        float heat = smoothstep(0.55, 0.02, uProgress) * smoothstep(0.32, 0.0, d);
        float fade = smoothstep(0.0, 0.08, uProgress) * smoothstep(1.0, 0.45, uProgress);
        vec3 col = mix(uSmokeColor, uCoreColor, heat * 0.92);
        gl_FragColor = vec4(col, cloud * fade * 0.88);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const sparkMat = new MeshBasicMaterial({
    transparent: true,
    opacity: 1,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const sparkMesh = new InstancedMesh(SPARK_GEO, sparkMat, SPARK_COUNT);
  sparkMesh.frustumCulled = false;
  sparkMesh.raycast = () => {};
  const sparkMatrix = new Matrix4();
  const sparkPos = new Vector3();
  const sparkScale = new Vector3();
  const sparkQuat = new Quaternion();
  const sparkColor = new Color();

  onDestroy(() => {
    smokeMat.dispose();
    sparkMat.dispose();
    sparkMesh.dispose();
  });

  $effect(() => {
    smokeMat.uniforms.uProgress!.value = p;
    smokeMat.uniforms.uCoreColor!.value.set(primaryColor);
    smokeMat.uniforms.uSmokeColor!.value.set(spec.kind === "medusa" ? palette.room : palette.ink);
    smokeMat.uniforms.uSeed!.value = spec.seed ?? 3.1;

    const showSparks = active && p < 0.85;
    sparkMesh.visible = showSparks;
    if (showSparks) {
      const sparkFade = Math.max(0, 1 - p / 0.85);
      sparkMat.opacity = sparkFade;
      const t = p * 1.15;
      for (let i = 0; i < sparks.length; i++) {
        const spark = sparks[i]!;
        const travel = spark.speed * (1 - Math.exp(-t * 3.1 * spark.drag));
        const rawY = spark.up * t - 0.16 * t * t;
        const sy = Math.max(0.003, rawY < 0 ? Math.abs(rawY) * 0.25 : rawY);
        const s = spark.size * (0.45 + sparkFade * 0.75);
        sparkPos.set(Math.cos(spark.angle) * travel, sy, Math.sin(spark.angle) * travel);
        sparkScale.set(s, s, s);
        sparkMatrix.compose(sparkPos, sparkQuat, sparkScale);
        sparkMesh.setMatrixAt(i, sparkMatrix);
        sparkColor.set(i % 3 === 0 ? palette.lamp : i % 2 === 0 ? primaryColor : rimColor);
        sparkMesh.setColorAt(i, sparkColor);
      }
      sparkMesh.count = sparks.length;
      sparkMesh.instanceMatrix.needsUpdate = true;
      if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
    }
    invalidate();
  });

  let smokeMesh = $state<Mesh>();
  useTask(() => {
    if (smokeMesh && active) smokeMesh.quaternion.copy(camera.current.quaternion);
  }, { autoInvalidate: false });

  // Fast flash core curve, dual expanding shockwaves, and dynamic point light burst.
  const flashScale = $derived(0.005 + Math.pow(Math.min(1, p * 2.4), 0.55) * 0.036);
  const flashOpacity = $derived(Math.max(0, 1 - Math.pow(Math.min(1, p * 2.2), 1.45)));
  const lightIntensity = $derived(Math.max(0, Math.sin(Math.min(1, p * 2.6) * Math.PI) * 1.45 * (1 - p * 0.7)));

  const ring1Radius = $derived(0.008 + Math.pow(Math.min(1, p * 1.45), 0.55) * 0.095);
  const ring1Opacity = $derived(Math.max(0, (1 - Math.min(1, p * 1.35)) * 0.95));

  const ring2Phase = $derived(Math.max(0, (p - 0.08) / 0.92));
  const ring2Radius = $derived(0.006 + Math.pow(ring2Phase, 0.62) * 0.135);
  const ring2Opacity = $derived(ring2Phase > 0 ? Math.max(0, (1 - ring2Phase) * 0.72) : 0);

  const smokeY = $derived(0.006 + p * 0.082);
  const smokeScale = $derived(0.075 + Math.pow(p, 0.6) * 0.105);
</script>

{#if active}
  <T.Group position={[spot.x, spot.y, spot.z]} renderOrder={4}>
    <!-- Dynamic blast illumination casting onto the 3D folded map & miniatures -->
    {#if lightIntensity > 0.01}
      <T.PointLight position={[0, 0.036, 0]} color={primaryColor} intensity={lightIntensity} distance={0.42} decay={1.6} />
    {/if}

    <!-- Blinding incandescent blast core -->
    {#if flashOpacity > 0.01}
      <T.Mesh position={[0, 0.014, 0]} scale={flashScale}>
        <T is={FLASH_GEO} dispose={false} />
        <T.MeshBasicMaterial
          color={palette.lamp}
          transparent
          opacity={flashOpacity * 0.95}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </T.Mesh>
      <T.Mesh position={[0, 0.014, 0]} scale={flashScale * 1.55}>
        <T is={FLASH_GEO} dispose={false} />
        <T.MeshBasicMaterial
          color={primaryColor}
          transparent
          opacity={flashOpacity * 0.62}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </T.Mesh>
    {/if}

    {#if ring1Opacity > 0.01}
      <PieceBeacon preset="shockwave" radius={ring1Radius} opacity={ring1Opacity} color={primaryColor} />
    {/if}
    {#if ring2Opacity > 0.01}
      <PieceBeacon preset="shockwave" radius={ring2Radius} opacity={ring2Opacity} color={rimColor} />
    {/if}

    <!-- Ballistic glowing 3D embers/sparks -->
    <T is={sparkMesh} dispose={false} />

    <!-- Billowing scorched / biohazard smoke cloud billboard -->
    <T.Mesh bind:ref={smokeMesh} position={[0, smokeY, 0]} scale={[smokeScale, smokeScale, 1]}>
      <T is={SMOKE_GEO} dispose={false} />
      <T is={smokeMat} dispose={false} />
    </T.Mesh>
  </T.Group>
{/if}
