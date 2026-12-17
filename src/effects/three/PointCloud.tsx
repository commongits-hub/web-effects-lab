"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { EffectProps } from "../types";

const SIDE = 1000;

/** 한 변 SIDE인 정육면체 안의 무작위 점. 색은 각 축 위치를 0–1로 옮긴 RGB. */
function useCloudGeometry(count: number) {
  const geometry = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * SIDE;
      const y = (Math.random() - 0.5) * SIDE;
      const z = (Math.random() - 0.5) * SIDE;
      pos.set([x, y, z], i * 3);
      c.setRGB(x / SIDE + 0.5, y / SIDE + 0.5, z / SIDE + 0.5, THREE.SRGBColorSpace);
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeBoundingSphere();
    return g;
  }, [count]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}

function Cloud({ count, size, speed }: { count: number; size: number; speed: number }) {
  const ref = useRef<THREE.Points>(null);
  const geometry = useCloudGeometry(count);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.1) * speed;
    if (!ref.current) return;
    ref.current.rotation.x = t.current * 0.25;
    ref.current.rotation.y = t.current * 0.5;
  });
  return (
    <points ref={ref} geometry={geometry}>
      <pointsMaterial size={size} vertexColors />
    </points>
  );
}

function SceneSettings({ background, fog }: { background: string; fog: boolean }) {
  const { scene, invalidate } = useThree();
  useEffect(() => {
    const color = new THREE.Color(background);
    scene.background = color;
    scene.fog = fog ? new THREE.Fog(color, 2000, 3500) : null;
    invalidate();
  }, [scene, background, fog, invalidate]);
  return null;
}

export default function PointCloud({ values, playing, reducedMotion }: EffectProps) {
  const animate = playing && !reducedMotion;
  return (
    <Canvas
      // 멈춤 상태에서는 'demand'로 바꿔 값이 바뀔 때만 다시 그립니다.
      frameloop={animate ? "always" : "demand"}
      dpr={[1, 2]}
      camera={{ fov: 27, near: 5, far: 3500, position: [0, 0, 2750] }}
      gl={{ antialias: true }}
      style={{ touchAction: "pan-y" }}
    >
      <SceneSettings background={String(values.background)} fog={Boolean(values.fog)} />
      <Cloud count={Number(values.count)} size={Number(values.size)} speed={animate ? Number(values.speed) : 0} />
    </Canvas>
  );
}
