"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";
import type { EffectProps } from "../types";
import { ThreeStage, useInvalidateOn } from "./shared";

const W = 256;
const D = 256;
const FOG = 0xefd1b5;

/** sin 기반 결정적 난수. 같은 seed면 같은 지형이 나옵니다. */
function sinRandom(seed: number) {
  let s = seed;
  return () => {
    const x = Math.sin(s++) * 10000;
    return x - Math.floor(x);
  };
}

/**
 * 4옥타브 Perlin 노이즈를 누적한 높이맵. Uint8 누적이라 255를 넘으면 0으로 감기는데,
 * 원본도 같은 방식이어서 군데군데 깎인 절벽이 생깁니다.
 */
function heightMap(rand: () => number) {
  const data = new Uint8Array(W * D);
  const perlin = new ImprovedNoise();
  const z = rand() * 100;
  let quality = 1;
  for (let o = 0; o < 4; o++) {
    for (let i = 0; i < data.length; i++) {
      const x = i % W;
      const y = (i / W) | 0;
      data[i] += Math.abs(perlin.noise(x / quality, y / quality, z) * quality * 1.75);
    }
    quality *= 5;
  }
  return data;
}

/** 경사면과 태양(1,1,1) 방향의 내적으로 음영을 굽고, 4배 확대 후 미세한 낟알을 더한 텍스처 */
function bakeTexture(data: Uint8Array, rand: () => number) {
  const sun = new THREE.Vector3(1, 1, 1).normalize();
  const n = new THREE.Vector3();
  const small = document.createElement("canvas");
  small.width = W;
  small.height = D;
  let ctx = small.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, D);
  let img = ctx.getImageData(0, 0, W, D);
  let px = img.data;
  for (let p = 0, j = 0; p < px.length; p += 4, j++) {
    n.set((data[j - 2] ?? 0) - (data[j + 2] ?? 0), 2, (data[j - W * 2] ?? 0) - (data[j + W * 2] ?? 0)).normalize();
    const shade = n.dot(sun);
    const h = 0.5 + data[j] * 0.007;
    px[p] = (96 + shade * 128) * h;
    px[p + 1] = (32 + shade * 96) * h;
    px[p + 2] = shade * 96 * h;
  }
  ctx.putImageData(img, 0, 0);

  const big = document.createElement("canvas");
  big.width = W * 4;
  big.height = D * 4;
  ctx = big.getContext("2d")!;
  ctx.scale(4, 4);
  ctx.drawImage(small, 0, 0);
  img = ctx.getImageData(0, 0, big.width, big.height);
  px = img.data;
  for (let p = 0; p < px.length; p += 4) {
    const g = ~~(rand() * 5);
    px[p] += g;
    px[p + 1] += g;
    px[p + 2] += g;
  }
  ctx.putImageData(img, 0, 0);
  return big;
}

function Ground({ seed, heightScale }: { seed: number; heightScale: number }) {
  const { geometry, texture } = useMemo(() => {
    const rand = sinRandom(Math.PI / 4 + seed);
    const data = heightMap(rand);
    const geometry = new THREE.PlaneGeometry(7500, 7500, W - 1, D - 1);
    geometry.rotateX(-Math.PI / 2);
    const pos = geometry.attributes.position.array as Float32Array;
    for (let i = 0, k = 1; i < data.length; i++, k += 3) pos[k] = data[i] * heightScale;
    geometry.computeBoundingSphere();
    const texture = new THREE.CanvasTexture(bakeTexture(data, rand));
    texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    return { geometry, texture };
  }, [seed, heightScale]);
  useEffect(
    () => () => {
      geometry.dispose();
      texture.dispose();
    },
    [geometry, texture],
  );
  useInvalidateOn(geometry);
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial map={texture} />
    </mesh>
  );
}

/**
 * 비행 조작: 드래그로 시선 회전(터치 포함), WASD/방향키로 이동, R/F로 상승·하강.
 * 자동 비행을 켜면 바라보는 방향으로 계속 전진합니다.
 */
function FlyControls({ speed, autoFly, animate }: { speed: number; autoFly: boolean; animate: boolean }) {
  const { camera, gl, invalidate } = useThree();
  const look = useRef({ yaw: 0, pitch: 0 });
  const keys = useRef(new Set<string>());

  useEffect(() => {
    camera.position.set(100, 800, -800);
    camera.lookAt(-100, 810, -800);
    const e = new THREE.Euler().setFromQuaternion(camera.quaternion, "YXZ");
    look.current = { yaw: e.y, pitch: e.x };
  }, [camera]);

  useEffect(() => {
    const el = gl.domElement;
    el.tabIndex = 0;
    let drag: { id: number; x: number; y: number } | null = null;
    const down = (e: PointerEvent) => {
      el.focus({ preventScroll: true });
      el.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    };
    const move = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const l = look.current;
      l.yaw -= (e.clientX - drag.x) * 0.004;
      l.pitch = THREE.MathUtils.clamp(l.pitch - (e.clientY - drag.y) * 0.004, -1.4, 1.4);
      drag.x = e.clientX;
      drag.y = e.clientY;
      invalidate();
    };
    const up = () => (drag = null);
    const keyDown = (e: KeyboardEvent) => {
      if (/^(Arrow|Key[WASDRF])/.test(e.code)) {
        e.preventDefault();
        keys.current.add(e.code);
        invalidate();
      }
    };
    const keyUp = (e: KeyboardEvent) => keys.current.delete(e.code);
    const blur = () => keys.current.clear();
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("keydown", keyDown);
    el.addEventListener("keyup", keyUp);
    el.addEventListener("blur", blur);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("keydown", keyDown);
      el.removeEventListener("keyup", keyUp);
      el.removeEventListener("blur", blur);
    };
  }, [gl, invalidate]);

  const fwd = useMemo(() => new THREE.Vector3(), []);
  const side = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const l = look.current;
    camera.quaternion.setFromEuler(new THREE.Euler(l.pitch, l.yaw, 0, "YXZ"));
    camera.getWorldDirection(fwd);
    side.crossVectors(fwd, camera.up).normalize();
    const k = keys.current;
    const step = speed * dt;
    if (k.has("KeyW") || k.has("ArrowUp") || (autoFly && animate)) camera.position.addScaledVector(fwd, step);
    if (k.has("KeyS") || k.has("ArrowDown")) camera.position.addScaledVector(fwd, -step);
    if (k.has("KeyA") || k.has("ArrowLeft")) camera.position.addScaledVector(side, -step);
    if (k.has("KeyD") || k.has("ArrowRight")) camera.position.addScaledVector(side, step);
    if (k.has("KeyR")) camera.position.y += step;
    if (k.has("KeyF")) camera.position.y -= step;
    // 멈춤(demand) 상태에서도 키를 누르고 있는 동안은 계속 그립니다.
    if (k.size) invalidate();
  });
  return null;
}

function Atmosphere({ density }: { density: number }) {
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    scene.background = new THREE.Color(FOG);
    scene.fog = new THREE.FogExp2(FOG, density);
  }, [scene, density]);
  useInvalidateOn(density);
  return null;
}

export default function Terrain({ values, playing, reducedMotion }: EffectProps) {
  const animate = playing && !reducedMotion;
  return (
    <ThreeStage animate={animate} camera={{ fov: 60, near: 1, far: 10000 }}>
      <Atmosphere density={Number(values.fog)} />
      <Ground seed={Number(values.seed)} heightScale={Number(values.height)} />
      <FlyControls speed={Number(values.speed)} autoFly={Boolean(values.autoFly)} animate={animate} />
    </ThreeStage>
  );
}
