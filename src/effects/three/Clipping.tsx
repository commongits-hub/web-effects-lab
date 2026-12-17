"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { EffectProps } from "../types";
import { Orbit, ThreeStage, useEffectClock, useInvalidateOn } from "./shared";

// 정사면체 꼭짓점과 면(세 점씩). 면마다 평면 하나 → 국소 클리핑 볼륨.
const TETRA_VERTS = [
  new THREE.Vector3(1, 0, Math.SQRT1_2),
  new THREE.Vector3(-1, 0, Math.SQRT1_2),
  new THREE.Vector3(0, 1, -Math.SQRT1_2),
  new THREE.Vector3(0, -1, -Math.SQRT1_2),
];
const TETRA_FACES = [0, 1, 2, 0, 2, 3, 0, 3, 1, 1, 3, 2];
const TETRA_PLANES = Array.from({ length: 4 }, (_, f) =>
  new THREE.Plane().setFromCoplanarPoints(TETRA_VERTS[TETRA_FACES[f * 3]], TETRA_VERTS[TETRA_FACES[f * 3 + 1]], TETRA_VERTS[TETRA_FACES[f * 3 + 2]]),
);

/** 수직 평면 n개를 기둥 모양(반지름 r)으로 두른 전역 클리핑 볼륨 */
function prism(n: number, r: number) {
  return Array.from({ length: n }, (_, k) => {
    const a = (k * Math.PI * 2) / n;
    return new THREE.Plane(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), r);
  });
}
const GLOBAL_PLANES = prism(5, 2.5);

/** 평면 위의 한 점을 원점, 평면 법선을 z축으로 하는 변환 행렬 (평면 시각화용) */
function planeBasis(plane: THREE.Plane) {
  const n = plane.normal;
  const v = Math.abs(n.x) > Math.abs(n.z) ? new THREE.Vector3(-n.y, n.x, 0) : new THREE.Vector3(0, -n.z, n.y);
  v.normalize();
  const u = new THREE.Vector3().crossVectors(v, n);
  const p = plane.coplanarPoint(new THREE.Vector3());
  return new THREE.Matrix4().set(u.x, v.x, n.x, p.x, u.y, v.y, n.y, p.y, u.z, v.z, n.z, p.z, 0, 0, 0, 1);
}
const TETRA_BASES = TETRA_PLANES.map(planeBasis);

function copyTransformed(dst: THREE.Plane[], src: THREE.Plane[], m: THREE.Matrix4) {
  src.forEach((p, i) => dst[i].copy(p).applyMatrix4(m));
}

const tmp = new THREE.Matrix4();
const tmp2 = new THREE.Matrix4();

interface Flags {
  local: boolean;
  shadows: boolean;
  visualize: boolean;
  global: boolean;
  speed: number;
  animate: boolean;
}

function Scene({ local, shadows, visualize, global, speed, animate }: Flags) {
  const { gl } = useThree();
  const clock = useEffectClock(animate, speed);
  const cubes = useRef<THREE.Group>(null);
  const helpers = useRef<THREE.Group>(null);

  const localPlanes = useMemo(() => TETRA_PLANES.map(() => new THREE.Plane()), []);
  const globalPlanes = useMemo(() => GLOBAL_PLANES.map(() => new THREE.Plane()), []);
  const cubeGeo = useMemo(() => new THREE.BoxGeometry(0.18, 0.18, 0.18), []);
  const planeGeo = useMemo(() => new THREE.PlaneGeometry(3, 3, 1, 1), []);
  const cubeMat = useMemo(
    () => new THREE.MeshPhongMaterial({ color: 0xee0a10, shininess: 100, side: THREE.DoubleSide, clippingPlanes: localPlanes, clipShadows: true }),
    [localPlanes],
  );
  // 각 시각화 평면은 자기 자신을 뺀 나머지 평면으로만 잘려 사면체 면처럼 보입니다.
  const helperMats = useMemo(
    () =>
      TETRA_PLANES.map(
        (_, k) =>
          new THREE.MeshBasicMaterial({
            color: new THREE.Color().setHSL(k / TETRA_PLANES.length, 0.5, 0.5),
            side: THREE.DoubleSide,
            opacity: 0.2,
            transparent: true,
            clippingPlanes: localPlanes.filter((_, j) => j !== k),
          }),
      ),
    [localPlanes],
  );
  const positions = useMemo(() => {
    const out: [number, number, number][] = [];
    for (let z = -2; z <= 2; z++) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) out.push([x / 5, y / 5, z / 5]);
    return out;
  }, []);
  useEffect(
    () => () => {
      cubeGeo.dispose();
      planeGeo.dispose();
      cubeMat.dispose();
      helperMats.forEach((m) => m.dispose());
    },
    [cubeGeo, planeGeo, cubeMat, helperMats],
  );

  cubeMat.clipShadows = shadows;
  useEffect(() => {
    gl.localClippingEnabled = local;
    gl.clippingPlanes = global ? globalPlanes : [];
    return () => {
      gl.clippingPlanes = [];
    };
  }, [gl, local, global, globalPlanes]);
  useInvalidateOn(local, shadows, visualize, global);

  useFrame(() => {
    const t = clock.current;
    const g = cubes.current;
    if (!g) return;
    g.position.y = 1;
    g.rotation.x = t * 0.5;
    g.rotation.y = t * 0.2;
    g.updateMatrix();
    // 사면체 볼륨은 큐브 묶음과 같이 돌고, 크기가 숨 쉬듯 커졌다 작아집니다.
    const s = Math.cos(t * 0.5) * 0.5 + 0.7;
    tmp.copy(g.matrix).multiply(tmp2.makeScale(s, s, s));
    copyTransformed(localPlanes, TETRA_PLANES, tmp);
    helpers.current?.children.forEach((h, k) => h.matrix.multiplyMatrices(tmp, TETRA_BASES[k]));
    copyTransformed(globalPlanes, GLOBAL_PLANES, tmp2.makeRotationY(t * 0.1));
  }, -0.5);

  return (
    <>
      <Orbit target={[0, 1, 0]} minDistance={1} maxDistance={8} />
      <ambientLight color={0xffffff} />
      <spotLight
        color={0xffffff}
        intensity={60}
        angle={Math.PI / 5}
        penumbra={0.2}
        position={[2, 3, 3]}
        castShadow
        shadow-camera-near={3}
        shadow-camera-far={10}
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight
        color={0xffffff}
        intensity={1.5}
        position={[0, 2, 0]}
        castShadow
        shadow-camera-near={1}
        shadow-camera-far={10}
        shadow-camera-left={-1}
        shadow-camera-right={1}
        shadow-camera-top={1}
        shadow-camera-bottom={-1}
        shadow-mapSize={[1024, 1024]}
      />
      <group ref={cubes}>
        {positions.map((p, k) => (
          <mesh key={k} geometry={cubeGeo} material={cubeMat} position={p} castShadow />
        ))}
      </group>
      <group ref={helpers} visible={visualize && local}>
        {helperMats.map((m, k) => (
          <mesh key={k} geometry={planeGeo} material={m} matrixAutoUpdate={false} />
        ))}
      </group>
      <mesh rotation-x={-Math.PI / 2} scale={3} receiveShadow geometry={planeGeo}>
        <meshPhongMaterial color={0xa0adaf} shininess={10} />
      </mesh>
    </>
  );
}

export default function Clipping({ values, playing, reducedMotion }: EffectProps) {
  const animate = playing && !reducedMotion;
  return (
    <ThreeStage animate={animate} shadows="percentage" camera={{ fov: 36, near: 0.25, far: 16, position: [0, 1.5, 3] }} scene={{ background: new THREE.Color(0x000000) }}>
      <Scene
        local={Boolean(values.local)}
        shadows={Boolean(values.shadows)}
        visualize={Boolean(values.visualize)}
        global={Boolean(values.global)}
        speed={Number(values.speed)}
        animate={animate}
      />
    </ThreeStage>
  );
}
