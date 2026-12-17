"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { GPUComputationRenderer, type Variable } from "three/addons/misc/GPUComputationRenderer.js";
import type { EffectProps } from "../types";
import { hexToVec3 } from "@/components/ShaderCanvas";
import { ThreeStage } from "./shared";

const BOUNDS = 800;

// ── 계산 셰이더 ──────────────────────────────────────────────
// 위치 텍스처: xyz = 위치, w = 날갯짓 위상. 빠르게·위로 날수록 날갯짓이 빨라집니다.
const POSITION_SHADER = `
uniform float delta;
void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec4 p = texture2D(texturePosition, uv);
  vec3 v = texture2D(textureVelocity, uv).xyz;
  float phase = mod(p.w + delta + length(v.xz) * delta * 3.0 + max(v.y, 0.0) * delta * 6.0, 62.83);
  gl_FragColor = vec4(p.xyz + v * delta * 15.0, phase);
}`;

// 속도 텍스처: 이웃과의 거리 구간에 따라 밀어내기(분리) → 방향 맞추기(정렬) → 끌어당기기(응집).
// 포인터(포식자) 근처에서는 달아나고, 무리 전체는 원점 쪽으로 약하게 끌립니다.
const VELOCITY_SHADER = `
uniform float delta;
uniform float separationDistance;
uniform float alignmentDistance;
uniform float cohesionDistance;
uniform vec3 predator;

const float PI2 = 6.283185307179586;
const float SPEED_LIMIT = 9.0;
const float PREY_RADIUS = 150.0;

void main() {
  float zone = separationDistance + alignmentDistance + cohesionDistance;
  float zone2 = zone * zone;
  float sepEdge = separationDistance / zone;
  float aliEdge = (separationDistance + alignmentDistance) / zone;

  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec3 self = texture2D(texturePosition, uv).xyz;
  vec3 vel = texture2D(textureVelocity, uv).xyz;
  float limit = SPEED_LIMIT;

  vec3 toPredator = predator * BOUNDS - self;
  toPredator.z = 0.0;
  float pd = length(toPredator);
  if (pd < PREY_RADIUS) {
    vel += normalize(toPredator) * (pd * pd / (PREY_RADIUS * PREY_RADIUS) - 1.0) * delta * 100.0;
    limit += 5.0;
  }

  vec3 home = self;
  home.y *= 2.5;
  vel -= normalize(home) * delta * 5.0;

  for (float y = 0.0; y < resolution.y; y++) {
    for (float x = 0.0; x < resolution.x; x++) {
      vec2 ref = vec2(x + 0.5, y + 0.5) / resolution.xy;
      vec3 offset = texture2D(texturePosition, ref).xyz - self;
      float d2 = dot(offset, offset);
      if (d2 < 1e-8 || d2 > zone2) continue;
      float t = d2 / zone2;
      vec3 dir = normalize(offset);
      if (t < sepEdge) {
        vel -= dir * (sepEdge / t - 1.0) * delta;
      } else if (t < aliEdge) {
        float k = (t - sepEdge) / (aliEdge - sepEdge);
        vel += normalize(texture2D(textureVelocity, ref).xyz) * (1.0 - cos(k * PI2) * 0.5) * delta;
      } else {
        float span = 1.0 - aliEdge;
        float k = span == 0.0 ? 1.0 : (t - aliEdge) / span;
        // 구간 안쪽에선 당기고 바깥 끝으로 갈수록 힘이 약해졌다 반대로 돌아섭니다.
        vel += dir * 0.5 * cos(k * PI2) * delta;
      }
    }
  }

  if (length(vel) > limit) vel = normalize(vel) * limit;
  gl_FragColor = vec4(vel, 1.0);
}`;

// ── 새 렌더링 ────────────────────────────────────────────────
// 한 마리 = 삼각형 3개(몸통, 왼날개, 오른날개). 날개 끝 정점(4, 7)만 위상에 따라 위아래로 움직입니다.
const BIRD_VS = `
attribute vec2 reference;
attribute float birdVertex;
attribute float shade;
uniform sampler2D texturePosition;
uniform sampler2D textureVelocity;
varying float vShade;
varying float vDepth;
void main() {
  vec4 p = texture2D(texturePosition, reference);
  vec3 f = normalize(texture2D(textureVelocity, reference).xyz);
  vec3 local = position;
  if (birdVertex == 4.0 || birdVertex == 7.0) local.y = sin(p.w) * 5.0;
  // 속도 방향을 앞(+z)으로 하는 기저를 만들어 새를 진행 방향으로 돌립니다.
  vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), f) + vec3(1e-5, 0.0, 0.0));
  vec3 u = cross(f, r);
  vec3 world = mat3(r, u, f) * local + p.xyz;
  vShade = shade;
  vDepth = world.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}`;

// 카메라에 가까울수록(z가 클수록) 어둡게: 흰 안개 배경 속 깊이감
const BIRD_FS = `
uniform vec3 tint;
varying float vShade;
varying float vDepth;
void main() {
  float g = 0.2 + (1000.0 - vDepth) / 1000.0 * vShade;
  gl_FragColor = vec4(tint * g, 1.0);
}`;

function birdGeometry(width: number) {
  const count = width * width;
  const verts = count * 9;
  const position = new Float32Array(verts * 3);
  const reference = new Float32Array(verts * 2);
  const birdVertex = new Float32Array(verts);
  const shade = new Float32Array(verts);
  // 몸통 / 왼날개 / 오른날개 (0.2배 축소 전 좌표, 머리 방향 +z)
  const shapeVerts = [0, 0, -20, 0, 4, -20, 0, 0, 30, 0, 0, -15, -20, 0, 0, 0, 0, 15, 0, 0, 15, 20, 0, 0, 0, 0, -15];
  for (let b = 0; b < count; b++) {
    const u = (b % width) / width;
    const v = Math.floor(b / width) / width;
    // sRGB 회색(0.4→0.8)을 선형값으로 바꿔 씁니다. 셰이더 출력에 감마 보정이 없어 이 값이 곧 어두운 회색 톤이 됩니다.
    const srgb = 0.4 + (b / count) * 0.4;
    const s = Math.pow((srgb + 0.055) / 1.055, 2.4);
    for (let k = 0; k < 9; k++) {
      const i = b * 9 + k;
      position.set([shapeVerts[k * 3] * 0.2, shapeVerts[k * 3 + 1] * 0.2, shapeVerts[k * 3 + 2] * 0.2], i * 3);
      reference.set([u, v], i * 2);
      birdVertex[i] = k;
      shade[i] = s;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(position, 3));
  g.setAttribute("reference", new THREE.BufferAttribute(reference, 2));
  g.setAttribute("birdVertex", new THREE.BufferAttribute(birdVertex, 1));
  g.setAttribute("shade", new THREE.BufferAttribute(shade, 1));
  // 정점이 셰이더에서 크게 옮겨지므로 화면 밖 판정으로 잘리지 않게 합니다.
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), BOUNDS * 2);
  return g;
}

interface Params {
  width: number;
  separation: number;
  alignment: number;
  cohesion: number;
  tint: string;
  animate: boolean;
}

function Flock({ width, separation, alignment, cohesion, tint, animate }: Params) {
  const { gl, size, invalidate } = useThree();
  const predator = useRef(new THREE.Vector3(10000, 10000, 0));

  const sim = useMemo(() => {
    const gpu = new GPUComputationRenderer(width, width, gl);
    const pos0 = gpu.createTexture();
    const vel0 = gpu.createTexture();
    const pd = pos0.image.data as Float32Array;
    const vd = vel0.image.data as Float32Array;
    for (let i = 0; i < pd.length; i += 4) {
      pd.set([Math.random() * BOUNDS - BOUNDS / 2, Math.random() * BOUNDS - BOUNDS / 2, Math.random() * BOUNDS - BOUNDS / 2, 1], i);
      vd.set([(Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, 1], i);
    }
    const velVar: Variable = gpu.addVariable("textureVelocity", VELOCITY_SHADER, vel0);
    const posVar: Variable = gpu.addVariable("texturePosition", POSITION_SHADER, pos0);
    gpu.setVariableDependencies(velVar, [posVar, velVar]);
    gpu.setVariableDependencies(posVar, [posVar, velVar]);
    posVar.material.uniforms.delta = { value: 0 };
    Object.assign(velVar.material.uniforms, {
      delta: { value: 0 },
      separationDistance: { value: 20 },
      alignmentDistance: { value: 20 },
      cohesionDistance: { value: 20 },
      predator: { value: new THREE.Vector3() },
    });
    velVar.material.defines.BOUNDS = BOUNDS.toFixed(2);
    posVar.wrapS = posVar.wrapT = THREE.RepeatWrapping;
    velVar.wrapS = velVar.wrapT = THREE.RepeatWrapping;
    const err = gpu.init();
    if (err) console.error(err);
    return { gpu, posVar, velVar };
  }, [gl, width]);
  useEffect(() => () => sim.gpu.dispose(), [sim]);

  const geometry = useMemo(() => birdGeometry(width), [width]);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { texturePosition: { value: null }, textureVelocity: { value: null }, tint: { value: new THREE.Vector3(1, 1, 1) } },
        vertexShader: BIRD_VS,
        fragmentShader: BIRD_FS,
        side: THREE.DoubleSide,
      }),
    [],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useEffect(() => {
    const u = sim.velVar.material.uniforms;
    u.separationDistance.value = separation;
    u.alignmentDistance.value = alignment;
    u.cohesionDistance.value = cohesion;
    material.uniforms.tint.value.set(...hexToVec3(tint));
    invalidate();
  }, [sim, material, separation, alignment, cohesion, tint, invalidate]);

  // 포인터가 포식자. 움직인 프레임에만 유효하고, 다음 프레임엔 멀리 치웁니다(원본과 같은 방식).
  useEffect(() => {
    const el = gl.domElement;
    const onMove = (e: PointerEvent) => {
      if (!e.isPrimary) return;
      const r = el.getBoundingClientRect();
      const hx = r.width / 2;
      const hy = r.height / 2;
      predator.current.set((0.5 * (e.clientX - r.left - hx)) / hx, (-0.5 * (e.clientY - r.top - hy)) / hy, 0);
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerdown", onMove);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerdown", onMove);
    };
  }, [gl, size]);

  useFrame((_, dt) => {
    if (animate) {
      const d = Math.min(dt, 0.05);
      sim.posVar.material.uniforms.delta.value = d;
      sim.velVar.material.uniforms.delta.value = d;
      sim.velVar.material.uniforms.predator.value.copy(predator.current);
      predator.current.set(10000, 10000, 0);
      sim.gpu.compute();
    }
    material.uniforms.texturePosition.value = sim.gpu.getCurrentRenderTarget(sim.posVar).texture;
    material.uniforms.textureVelocity.value = sim.gpu.getCurrentRenderTarget(sim.velVar).texture;
  });

  return <mesh geometry={geometry} material={material} frustumCulled={false} />;
}

export default function GpuFlocking({ values, playing, reducedMotion }: EffectProps) {
  const animate = playing && !reducedMotion;
  return (
    <ThreeStage
      animate={animate}
      camera={{ fov: 75, near: 1, far: 3000, position: [0, 0, 350] }}
      scene={{ background: new THREE.Color(0xffffff), fog: new THREE.Fog(0xffffff, 100, 1000) }}
    >
      <Flock
        width={Number(values.width)}
        separation={Number(values.separation)}
        alignment={Number(values.alignment)}
        cohesion={Number(values.cohesion)}
        tint={String(values.tint)}
        animate={animate}
      />
    </ThreeStage>
  );
}
