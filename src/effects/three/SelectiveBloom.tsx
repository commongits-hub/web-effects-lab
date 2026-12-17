"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import type { EffectProps } from "../types";
import { Orbit, ThreeStage, useInvalidateOn } from "./shared";

const BLOOM_LAYER = 1;
const bloomLayer = new THREE.Layers();
bloomLayer.set(BLOOM_LAYER);
const BLACK = new THREE.MeshBasicMaterial({ color: "black" });

interface Ball {
  position: THREE.Vector3;
  scale: number;
  color: THREE.Color;
}

/** 원점에서 반지름 2–6 사이 구면 껍질에 흩어진 구체들 */
function makeBalls(count: number): { balls: Ball[]; glow: boolean[] } {
  const balls: Ball[] = [];
  const glow: boolean[] = [];
  for (let i = 0; i < count; i++) {
    const p = new THREE.Vector3(Math.random() * 10 - 5, Math.random() * 10 - 5, Math.random() * 10 - 5);
    p.normalize().multiplyScalar(Math.random() * 4 + 2);
    balls.push({ position: p, scale: Math.random() * Math.random() + 0.5, color: new THREE.Color().setHSL(Math.random(), 0.7, Math.random() * 0.2 + 0.05) });
    glow.push(Math.random() < 0.25);
  }
  return { balls, glow };
}

// 기본 장면 + 블룸 텍스처를 더해 최종 화면을 만듭니다.
const MIX = {
  uniforms: { baseTexture: { value: null }, bloomTexture: { value: null } },
  vertexShader: `varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D baseTexture;
uniform sampler2D bloomTexture;
varying vec2 vUv;
void main() { gl_FragColor = texture2D(baseTexture, vUv) + texture2D(bloomTexture, vUv); }`,
};

function Scene({ count, threshold, strength, radius, exposure }: { count: number; threshold: number; strength: number; radius: number; exposure: number }) {
  const { gl, scene, camera, size } = useThree();
  const { balls, glow: initialGlow } = useMemo(() => makeBalls(count), [count]);
  const [glow, setGlow] = useState(initialGlow);
  useEffect(() => setGlow(initialGlow), [initialGlow]);
  const geometry = useMemo(() => new THREE.IcosahedronGeometry(1, 15), []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const { bloomComposer, finalComposer, bloomPass } = useMemo(() => {
    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), 1.5, 0.4, 0.85);
    const bloomComposer = new EffectComposer(gl);
    bloomComposer.renderToScreen = false;
    bloomComposer.addPass(renderPass);
    bloomComposer.addPass(bloomPass);
    const mix = new ShaderPass(new THREE.ShaderMaterial({ ...MIX, uniforms: { baseTexture: { value: null }, bloomTexture: { value: bloomComposer.renderTarget2.texture } } }), "baseTexture");
    mix.needsSwap = true;
    const finalComposer = new EffectComposer(gl);
    finalComposer.addPass(renderPass);
    finalComposer.addPass(mix);
    finalComposer.addPass(new OutputPass());
    return { bloomComposer, finalComposer, bloomPass };
  }, [gl, scene, camera]);
  useEffect(
    () => () => {
      bloomComposer.dispose();
      finalComposer.dispose();
      bloomPass.dispose();
    },
    [bloomComposer, finalComposer, bloomPass],
  );
  useEffect(() => {
    bloomComposer.setSize(size.width, size.height);
    finalComposer.setSize(size.width, size.height);
  }, [bloomComposer, finalComposer, size]);

  bloomPass.threshold = threshold;
  bloomPass.strength = strength;
  bloomPass.radius = radius;
  gl.toneMappingExposure = Math.pow(exposure, 4);
  useInvalidateOn(threshold, strength, radius, exposure, glow);

  useFrame(() => {
    // 1) 발광하지 않는 물체를 검게 바꿔 블룸만 따로 렌더  2) 원래 재질로 되돌려 합성
    const saved = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !bloomLayer.test(m.layers)) {
        saved.set(m, m.material);
        m.material = BLACK;
      }
    });
    bloomComposer.render();
    saved.forEach((mat, m) => (m.material = mat));
    finalComposer.render();
  }, 1);

  return (
    <>
      <Orbit minDistance={1} maxDistance={100} maxPolarAngle={Math.PI * 0.5} />
      {balls.map((b, i) => (
        <mesh
          key={i}
          geometry={geometry}
          position={b.position}
          scale={b.scale}
          ref={(m) => {
            if (!m) return;
            if (glow[i]) m.layers.enable(BLOOM_LAYER);
            else m.layers.disable(BLOOM_LAYER);
          }}
          onClick={(e) => {
            // 시점 드래그 끝의 클릭은 무시하고, 맨 앞 구체 하나만 토글합니다.
            if (e.delta > 4) return;
            e.stopPropagation();
            setGlow((g) => g.map((v, j) => (j === i ? !v : v)));
          }}
        >
          <meshBasicMaterial color={b.color} />
        </mesh>
      ))}
    </>
  );
}

export default function SelectiveBloom({ values }: EffectProps) {
  // 원본처럼 정적인 장면이라 값·시점·클릭이 바뀔 때만 다시 그립니다.
  return (
    <ThreeStage animate={false} toneMapping={THREE.ReinhardToneMapping} camera={{ fov: 40, near: 1, far: 200, position: [0, 0, 20] }}>
      <Scene
        count={Number(values.count)}
        threshold={Number(values.threshold)}
        strength={Number(values.strength)}
        radius={Number(values.radius)}
        exposure={Number(values.exposure)}
      />
    </ThreeStage>
  );
}
