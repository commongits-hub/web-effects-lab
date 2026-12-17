"use client";

// 효과 ID → 컴포넌트. 브라우저 API(WebGL, canvas)를 쓰므로 모두 ssr:false로 지연 로드합니다.
// 새 효과를 구현하면: 1) 컴포넌트 파일 작성  2) 여기 한 줄 추가  3) registry의 status를 "ready"로.
import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { EffectProps } from "./types";

const load = (factory: () => Promise<{ default: ComponentType<EffectProps> }>) =>
  dynamic(factory, { ssr: false, loading: () => null });

export const effectComponents: Record<string, ComponentType<EffectProps>> = {
  "motion-particles": load(() => import("./motion/FlowParticles")),
  "three-point-cloud": load(() => import("./three/PointCloud")),
  "three-portal": load(() => import("./three/Portal")),
  "three-clipping": load(() => import("./three/Clipping")),
  "three-selective-bloom": load(() => import("./three/SelectiveBloom")),
  "three-afterimage": load(() => import("./three/Afterimage")),
  "three-terrain": load(() => import("./three/Terrain")),
  "three-gpu-flocking": load(() => import("./three/GpuFlocking")),
  "shader-noise": load(() => import("./shader/ValueNoise")),
};
