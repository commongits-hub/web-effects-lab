"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { AfterimagePass } from "three/addons/postprocessing/AfterimagePass.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import type { EffectProps } from "../types";
import { ThreeStage, useInvalidateOn } from "./shared";

const SHAPES = {
  box: () => new THREE.BoxGeometry(150, 150, 150, 2, 2, 2),
  knot: () => new THREE.TorusKnotGeometry(70, 22, 160, 20),
  ico: () => new THREE.IcosahedronGeometry(100, 0),
};

/**
 * 잔상 후처리: 매 프레임 이전 결과에 damp를 곱해 현재 프레임과 겹칩니다.
 * damp가 1에 가까울수록 꼬리가 길어집니다.
 */
function Scene({ damp, enabled, speed, shape, animate }: { damp: number; enabled: boolean; speed: number; shape: keyof typeof SHAPES; animate: boolean }) {
  const { gl, scene, camera, size } = useThree();
  const mesh = useRef<THREE.Mesh>(null);
  const geometry = useMemo(() => SHAPES[shape](), [shape]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const { composer, afterimage } = useMemo(() => {
    const composer = new EffectComposer(gl);
    const afterimage = new AfterimagePass();
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(afterimage);
    composer.addPass(new OutputPass());
    return { composer, afterimage };
  }, [gl, scene, camera]);
  useEffect(() => () => composer.dispose(), [composer]);
  useEffect(() => composer.setSize(size.width, size.height), [composer, size]);

  afterimage.uniforms.damp.value = damp;
  afterimage.enabled = enabled;
  useInvalidateOn(damp, enabled, shape);

  // priority 1: R3F 기본 렌더 대신 composer가 화면을 그립니다.
  useFrame((_, dt) => {
    if (animate && mesh.current) {
      // 원본은 프레임당 0.005/0.01 rad → 60fps 기준 초당 0.3/0.6 rad
      const k = Math.min(dt, 0.1) * 60 * speed;
      mesh.current.rotation.x += 0.005 * k;
      mesh.current.rotation.y += 0.01 * k;
    }
    composer.render();
  }, 1);

  return (
    <mesh ref={mesh} geometry={geometry}>
      <meshNormalMaterial />
    </mesh>
  );
}

export default function Afterimage({ values, playing, reducedMotion }: EffectProps) {
  const animate = playing && !reducedMotion;
  return (
    <ThreeStage animate={animate} camera={{ fov: 70, near: 1, far: 1000, position: [0, 0, 400] }} scene={{ background: new THREE.Color(0x000000) }} style={{ touchAction: "pan-y" }}>
      <Scene
        damp={Number(values.damp)}
        enabled={Boolean(values.enabled)}
        speed={Number(values.speed)}
        shape={String(values.shape) as keyof typeof SHAPES}
        animate={animate}
      />
    </ThreeStage>
  );
}
