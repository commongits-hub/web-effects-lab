"use client";

import { Canvas, useFrame, useThree, type CanvasProps } from "@react-three/fiber";
import { useEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

interface StageProps extends Omit<CanvasProps, "children" | "frameloop"> {
  /** false면 frameloop="demand": 값·카메라가 바뀔 때만 다시 그립니다. */
  animate: boolean;
  /** 기본은 three 기본값과 같은 NoToneMapping. 원본이 톤 매핑을 쓰면 지정합니다. */
  toneMapping?: THREE.ToneMapping;
  children: ReactNode;
}

/**
 * Three.js 효과 공용 캔버스. R3F 기본값(ACES 톤 매핑)을 원본 예제와 같은 설정으로 되돌리고,
 * 재생 상태에 따라 렌더 루프를 켜고 끕니다.
 */
export function ThreeStage({ animate, toneMapping = THREE.NoToneMapping, children, gl, style, ...rest }: StageProps) {
  return (
    <Canvas
      frameloop={animate ? "always" : "demand"}
      dpr={[1, 2]}
      gl={{ antialias: true, ...(gl as object) }}
      onCreated={({ gl: r }) => {
        r.toneMapping = toneMapping;
      }}
      style={{ touchAction: "none", ...style }}
      {...rest}
    >
      {children}
    </Canvas>
  );
}

/**
 * 재생 중에만 흐르는 초 단위 시계. 멈추면 그 시점에서 정지하고, 다시 재생하면 이어서 흐릅니다.
 */
export function useEffectClock(animate: boolean, speed = 1) {
  const t = useRef(0);
  useFrame((_, dt) => {
    if (animate) t.current += Math.min(dt, 0.1) * speed;
  }, -1);
  return t;
}

/** three의 OrbitControls를 R3F 카메라·캔버스에 붙이고 언마운트 시 해제합니다. */
export function Orbit({
  target = [0, 0, 0],
  minDistance,
  maxDistance,
  maxPolarAngle,
}: {
  target?: [number, number, number];
  minDistance?: number;
  maxDistance?: number;
  maxPolarAngle?: number;
}) {
  const { camera, gl, invalidate } = useThree();
  const [tx, ty, tz] = target;
  useEffect(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.target.set(tx, ty, tz);
    if (minDistance !== undefined) c.minDistance = minDistance;
    if (maxDistance !== undefined) c.maxDistance = maxDistance;
    if (maxPolarAngle !== undefined) c.maxPolarAngle = maxPolarAngle;
    c.update();
    const onChange = () => invalidate();
    c.addEventListener("change", onChange);
    return () => {
      c.removeEventListener("change", onChange);
      c.dispose();
    };
  }, [camera, gl, invalidate, tx, ty, tz, minDistance, maxDistance, maxPolarAngle]);
  return null;
}

/** 값이 바뀌면 멈춤 상태에서도 한 프레임 다시 그리게 합니다. */
export function useInvalidateOn(...deps: unknown[]) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
