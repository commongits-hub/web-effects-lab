"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import * as CameraUtils from "three/addons/utils/CameraUtils.js";
import type { EffectProps } from "../types";
import { Orbit, ThreeStage, useEffectClock, useInvalidateOn } from "./shared";

const WALL = 100.1;
const HALF = 50.05;

/** 방 벽: [위치, 회전, 색] */
const WALLS: [[number, number, number], [number, number, number], number][] = [
  [[0, 100, 0], [Math.PI / 2, 0, 0], 0xffffff], // 천장
  [[0, 0, 0], [-Math.PI / 2, 0, 0], 0xffffff], // 바닥
  [[0, 50, 50], [0, Math.PI, 0], 0x7f7fff], // 앞
  [[0, 50, -50], [0, 0, 0], 0xff7fff], // 뒤
  [[50, 50, 0], [0, -Math.PI / 2, 0], 0x00ff00], // 오른쪽
  [[-50, 50, 0], [0, Math.PI / 2, 0], 0xff0000], // 왼쪽
];

const camLocal = new THREE.Vector3();
const bl = new THREE.Vector3();
const br = new THREE.Vector3();
const tl = new THREE.Vector3();

function Scene({ speed, resolution, animate }: { speed: number; resolution: number; animate: boolean }) {
  const { gl, scene, camera } = useThree();
  const clock = useEffectClock(animate, speed);
  const portalA = useRef<THREE.Mesh>(null);
  const portalB = useRef<THREE.Mesh>(null);
  const shapeA = useRef<THREE.Mesh>(null);
  const shapeB = useRef<THREE.Mesh>(null);

  const wallGeo = useMemo(() => new THREE.PlaneGeometry(WALL, WALL), []);
  const shapeGeo = useMemo(() => new THREE.IcosahedronGeometry(5, 0), []);
  // z<0 쪽을 잘라 반쪽 다면체가 포털 면을 통과하는 듯 보이게 합니다.
  const clipPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), []);
  const targets = useMemo(() => [new THREE.WebGLRenderTarget(resolution, resolution), new THREE.WebGLRenderTarget(resolution, resolution)] as const, [resolution]);
  const portalCam = useMemo(() => new THREE.PerspectiveCamera(45, 1, 0.1, 500), []);
  useEffect(() => () => targets.forEach((t) => t.dispose()), [targets]);
  useEffect(
    () => () => {
      wallGeo.dispose();
      shapeGeo.dispose();
    },
    [wallGeo, shapeGeo],
  );
  useEffect(() => {
    gl.localClippingEnabled = true;
  }, [gl]);
  useInvalidateOn(resolution);

  /** 보는 포털 기준 카메라 위치를 반대편 포털로 옮기고, 그 포털 모서리에 시야를 맞춰 렌더 */
  const renderPortal = (from: THREE.Mesh, to: THREE.Mesh, target: THREE.WebGLRenderTarget) => {
    from.worldToLocal(camLocal.copy(camera.position));
    camLocal.x *= -1;
    camLocal.z *= -1;
    to.localToWorld(camLocal);
    portalCam.position.copy(camLocal);
    to.localToWorld(bl.set(HALF, -HALF, 0));
    to.localToWorld(br.set(-HALF, -HALF, 0));
    to.localToWorld(tl.set(HALF, HALF, 0));
    CameraUtils.frameCorners(portalCam, bl, br, tl, false);
    target.texture.colorSpace = gl.outputColorSpace;
    gl.setRenderTarget(target);
    gl.clear();
    from.visible = false;
    gl.render(scene, portalCam);
    from.visible = true;
  };

  useFrame(() => {
    const i = clock.current * 10;
    const j = i + Math.PI * 10;
    const place = (m: THREE.Mesh | null, t: number) => {
      if (!m) return;
      m.position.set(Math.cos(t * 0.1) * 30, Math.abs(Math.cos(t * 0.2)) * 20 + 5, Math.sin(t * 0.1) * 30);
      m.rotation.y = Math.PI / 2 - t * 0.1;
      m.rotation.z = t * 0.8;
    };
    place(shapeA.current, i);
    place(shapeB.current, j);
    const a = portalA.current;
    const b = portalB.current;
    if (a && b) {
      const prev = gl.getRenderTarget();
      renderPortal(a, b, targets[0]);
      renderPortal(b, a, targets[1]);
      gl.setRenderTarget(prev);
    }
    gl.render(scene, camera);
  }, 1);

  return (
    <>
      <Orbit target={[0, 40, 0]} minDistance={10} maxDistance={400} />
      {[shapeA, shapeB].map((ref, k) => (
        <mesh key={k} ref={ref} geometry={shapeGeo}>
          <meshPhongMaterial color={0xffffff} emissive={0x333333} flatShading clippingPlanes={[clipPlane]} clipShadows />
        </mesh>
      ))}
      <mesh ref={portalA} geometry={wallGeo} position={[-30, 20, 0]} scale={0.35}>
        <meshBasicMaterial map={targets[0].texture} />
      </mesh>
      <mesh ref={portalB} geometry={wallGeo} position={[30, 20, 0]} scale={0.35}>
        <meshBasicMaterial map={targets[1].texture} />
      </mesh>
      {WALLS.map(([p, r, c], k) => (
        <mesh key={k} geometry={wallGeo} position={p} rotation={r}>
          <meshPhongMaterial color={c} />
        </mesh>
      ))}
      <pointLight color={0xe7e7e7} intensity={2.5} distance={250} decay={0} position={[0, 60, 0]} />
      <pointLight color={0x00ff00} intensity={0.5} distance={1000} decay={0} position={[550, 50, 0]} />
      <pointLight color={0xff0000} intensity={0.5} distance={1000} decay={0} position={[-550, 50, 0]} />
      <pointLight color={0xbbbbfe} intensity={0.5} distance={1000} decay={0} position={[0, 50, 550]} />
    </>
  );
}

export default function Portal({ values, playing, reducedMotion }: EffectProps) {
  const animate = playing && !reducedMotion;
  return (
    <ThreeStage animate={animate} toneMapping={THREE.ACESFilmicToneMapping} camera={{ fov: 45, near: 1, far: 5000, position: [0, 75, 160] }}>
      <Scene speed={Number(values.speed)} resolution={Number(values.resolution)} animate={animate} />
    </ThreeStage>
  );
}
