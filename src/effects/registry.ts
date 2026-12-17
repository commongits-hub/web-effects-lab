// 전체 효과 목록(메타데이터만). 서버·클라이언트 양쪽에서 import할 수 있도록 컴포넌트는 넣지 않습니다.
// 실제 컴포넌트 연결은 loaders.ts에서 합니다.
import type { ControlDef, EffectFamily, EffectMeta, SampleGroup } from "./types";
import { sampleEffects } from "./samples";

const GH = "https://github.com";

const motionEffects: EffectMeta[] = [
  {
    id: "motion-particles",
    family: "motion",
    title: "입자 흐름",
    description: "수백 개의 입자가 소용돌이 끌개 주위를 돕니다. 누르거나 드래그하면 흐름이 휘어집니다.",
    hint: "누르기·드래그로 입자를 밀어냅니다. 방향키로 위치를 옮기고 스페이스바로 밀 수 있습니다.",
    status: "ready",
    controls: [
      { type: "range", key: "force", label: "힘", min: 0.25, max: 2, step: 0.05, default: 1 },
      { type: "range", key: "count", label: "입자 수", min: 100, max: 2000, step: 10, default: 570 },
      { type: "range", key: "trail", label: "꼬리 길이", min: 0.02, max: 0.2, step: 0.005, default: 0.065 },
      { type: "color", key: "colorA", label: "색 A", default: "#72f8df" },
      { type: "color", key: "colorB", label: "색 B", default: "#ca9efa" },
      { type: "color", key: "colorC", label: "색 C", default: "#ffc389" },
    ],
  },
  {
    id: "motion-water",
    family: "motion",
    title: "수면 파동",
    description: "아이소메트릭 격자 수면에 누른 지점에서 파동이 퍼집니다. Three.js 버텍스 셰이더, 미지원 시 Canvas 2D.",
    status: "planned",
    controls: [],
  },
];

const threeSrc = (example: string) => ({
  label: `three.js r160 · ${example}`,
  url: `${GH}/mrdoob/three.js/blob/r160/examples/${example}.html`,
  license: "MIT",
});

const speed = (def = 1): ControlDef => ({ type: "range", key: "speed", label: "속도", min: 0, max: 3, step: 0.05, default: def });

const threeEffects: EffectMeta[] = [
  {
    id: "three-portal",
    family: "three",
    title: "3D 포털과 렌더 타깃",
    description: "두 포털이 서로의 반대편 시점을 렌더 타깃으로 비춥니다. 반쪽 다면체가 포털 면을 통과하듯 움직입니다.",
    hint: "드래그로 시점 회전, 휠·핀치로 확대합니다.",
    status: "ready",
    controls: [
      speed(),
      { type: "select", key: "resolution", label: "포털 해상도", options: [{ value: "128", label: "128" }, { value: "256", label: "256 (원본)" }, { value: "512", label: "512" }, { value: "1024", label: "1024" }], default: "256" },
    ],
    source: threeSrc("webgl_portal"),
  },
  {
    id: "three-clipping",
    family: "three",
    title: "입체 단면과 클리핑",
    description: "회전하는 큐브 묶음을 숨 쉬듯 커졌다 작아지는 사면체 볼륨(국소)과 오각기둥 볼륨(전역)으로 자릅니다.",
    hint: "드래그로 시점 회전. 평면 표시를 켜면 국소 클리핑 사면체가 보입니다.",
    status: "ready",
    controls: [
      { type: "toggle", key: "local", label: "국소 클리핑", default: true },
      { type: "toggle", key: "shadows", label: "그림자도 자르기", default: true },
      { type: "toggle", key: "visualize", label: "평면 표시", default: false },
      { type: "toggle", key: "global", label: "전역 클리핑", default: false },
      speed(),
    ],
    source: threeSrc("webgl_clipping_advanced"),
  },
  {
    id: "three-selective-bloom",
    family: "three",
    title: "선택 블룸",
    description: "발광 레이어에 있는 구체만 블룸을 받습니다. 구체를 누르면 발광을 켜고 끕니다.",
    hint: "구체를 누르면 발광 토글, 드래그로 시점 회전합니다. '다시 시작'은 배치를 새로 뽑습니다.",
    status: "ready",
    controls: [
      { type: "range", key: "threshold", label: "임계값", min: 0, max: 1, step: 0.01, default: 0 },
      { type: "range", key: "strength", label: "강도", min: 0, max: 3, step: 0.01, default: 1 },
      { type: "range", key: "radius", label: "반경", min: 0, max: 1, step: 0.01, default: 0.5 },
      { type: "range", key: "exposure", label: "노출", min: 0.1, max: 2, step: 0.01, default: 1 },
      { type: "range", key: "count", label: "구체 수", min: 10, max: 150, step: 1, default: 50 },
    ],
    source: threeSrc("webgl_postprocessing_unreal_bloom_selective"),
  },
  {
    id: "three-afterimage",
    family: "three",
    title: "움직임 잔상 후처리",
    description: "이전 프레임에 감쇠를 곱해 현재 프레임과 겹칩니다. 감쇠가 1에 가까울수록 잔상이 길어집니다.",
    status: "ready",
    controls: [
      { type: "range", key: "damp", label: "감쇠", min: 0, max: 1, step: 0.001, default: 0.96 },
      { type: "toggle", key: "enabled", label: "잔상 켜기", default: true },
      speed(),
      { type: "select", key: "shape", label: "형태", options: [{ value: "box", label: "정육면체 (원본)" }, { value: "knot", label: "토러스 매듭" }, { value: "ico", label: "정이십면체" }], default: "box" },
    ],
    source: threeSrc("webgl_postprocessing_afterimage"),
  },
  {
    id: "three-terrain",
    family: "three",
    title: "절차 지형과 거리 안개",
    description: "Perlin 노이즈 4옥타브로 높이맵을 만들고, 경사면 음영을 텍스처로 구워 안개 낀 지형 위를 납니다.",
    hint: "드래그로 시선 회전, WASD·방향키로 이동, R/F로 상승·하강. 자동 비행을 켜면 앞으로 날아갑니다.",
    status: "ready",
    controls: [
      { type: "toggle", key: "autoFly", label: "자동 비행", default: false },
      { type: "range", key: "speed", label: "비행 속도", min: 20, max: 600, step: 10, default: 150 },
      { type: "range", key: "fog", label: "안개 농도", min: 0, max: 0.006, step: 0.0001, default: 0.0025 },
      { type: "range", key: "height", label: "높이 배율", min: 2, max: 20, step: 0.5, default: 10 },
      { type: "range", key: "seed", label: "시드", min: 0, max: 50, step: 1, default: 0 },
    ],
    source: threeSrc("webgl_geometry_terrain"),
  },
  {
    id: "three-gpu-flocking",
    family: "three",
    title: "GPU 새 떼 시뮬레이션",
    description: "GPU 계산 텍스처에 새들의 위치·속도를 담고, 분리·정렬·응집 규칙으로 무리 비행을 계산합니다.",
    hint: "포인터(터치 드래그)가 포식자입니다. 새들이 피해 달아납니다.",
    status: "ready",
    controls: [
      { type: "range", key: "separation", label: "분리 거리", min: 0, max: 100, step: 1, default: 20 },
      { type: "range", key: "alignment", label: "정렬 거리", min: 0, max: 100, step: 0.5, default: 20 },
      { type: "range", key: "cohesion", label: "응집 거리", min: 0, max: 100, step: 0.5, default: 20 },
      { type: "select", key: "width", label: "마릿수", options: [{ value: "16", label: "256" }, { value: "32", label: "1,024 (원본)" }, { value: "48", label: "2,304" }], default: "32" },
      { type: "color", key: "tint", label: "색조", default: "#ffffff" },
    ],
    source: threeSrc("webgl_gpgpu_birds"),
  },
  {
    id: "three-point-cloud",
    family: "three",
    title: "정점 색상 포인트 클라우드",
    description: "정육면체 안에 흩뿌린 수십만 개의 정점을 위치에 따른 색으로 GPU에서 점으로 그립니다.",
    status: "ready",
    controls: [
      { type: "range", key: "count", label: "점 개수", min: 10000, max: 500000, step: 10000, default: 500000 },
      { type: "range", key: "size", label: "점 크기", min: 1, max: 30, step: 1, default: 15 },
      { type: "range", key: "speed", label: "회전 속도", min: 0, max: 3, step: 0.05, default: 1 },
      { type: "toggle", key: "fog", label: "거리 안개", default: true },
      { type: "color", key: "background", label: "배경", default: "#050505" },
    ],
    source: {
      label: "three.js r160 · webgl_buffergeometry_points",
      url: `${GH}/mrdoob/three.js/blob/r160/examples/webgl_buffergeometry_points.html`,
      license: "MIT",
    },
  },
];

const shaderRows: [string, string, string, string][] = [
  ["sine-warp", "사인파 텍스처 왜곡", "가로 위치가 파동 수를, 세로 위치가 왜곡 폭을 바꿉니다.", "Adam Ferriss · p5jsShaderExamples"],
  ["gradient", "시간에 반응하는 RGB 그라데이션", "픽셀 좌표가 적색과 녹색을, 시간이 청색을 결정합니다.", "merl · shader-doodle"],
  ["sdf-blend", "2D SDF 블렌딩", "원과 회전한 사각형의 거리장을 부드럽게 합칩니다.", "Bojan Endrovski · RayMarching"],
  ["temple", "무한 신전 레이마칭", "기둥과 천장을 거리장으로 반복 생성하고 카메라가 전진합니다.", "Bojan Endrovski · RayMarching"],
  ["ripples", "핑퐁 버퍼 물결", "두 프레임버퍼를 번갈아 읽고 쓰며 파동을 전달합니다.", "Patricio González Vivo · glslCanvas"],
  ["glass", "유리 조각 레이마칭", "거리장 유리 조각에 굴절과 내부 흡수를 적용합니다.", "Mustafa Morbel · raymarching-sdf-glass-sculpture"],
];

const shaderEffects: EffectMeta[] = [
  {
    id: "shader-noise",
    family: "shader",
    title: "값 노이즈",
    description: "격자점마다 난수를 두고 그 사이를 보간해 연속적인 명암을 만듭니다.",
    status: "ready",
    controls: [
      { type: "range", key: "scale", label: "격자 배율", min: 1, max: 60, step: 0.5, default: 10 },
      { type: "range", key: "speed", label: "흐름 속도", min: 0, max: 2, step: 0.05, default: 0 },
      { type: "toggle", key: "smooth", label: "부드러운 보간", default: true },
      { type: "range", key: "octaves", label: "옥타브(fBm)", min: 1, max: 6, step: 1, default: 1 },
      { type: "color", key: "low", label: "어두운 색", default: "#000000" },
      { type: "color", key: "high", label: "밝은 색", default: "#ffffff" },
    ],
    source: {
      label: "Adam Ferriss · p5jsShaderExamples 2-5 noise",
      url: `${GH}/aferriss/p5jsShaderExamples/blob/8034c3771f5d0cd16916a0977593a5b2bf14c308/2_texture-coordinates/2-5_noise/texcoord.frag`,
      license: "MIT",
    },
  },
  ...shaderRows.map(([slug, title, description, author]) => ({
    id: `shader-${slug}`,
    family: "shader" as const,
    title,
    description,
    status: "planned" as const,
    controls: [],
    source: { label: author, url: GH, license: "MIT" },
  })),
];

export const effects: EffectMeta[] = [...motionEffects, ...threeEffects, ...shaderEffects, ...sampleEffects];

export const effectsById = new Map(effects.map((e) => [e.id, e]));

export const FAMILIES: { id: EffectFamily; label: string }[] = [
  { id: "motion", label: "실시간 랩" },
  { id: "three", label: "Three.js" },
  { id: "shader", label: "GLSL 셰이더" },
  { id: "sample", label: "효과 비교" },
];

export const SAMPLE_GROUPS: { id: SampleGroup; label: string }[] = [
  { id: "spatial", label: "3D·공간" },
  { id: "gpu", label: "3D·셰이더" },
  { id: "surface", label: "배치·질감" },
  { id: "graphics", label: "CSS·SVG" },
  { id: "motion", label: "UI 모션" },
  { id: "interaction", label: "스크롤·입력" },
  { id: "data", label: "데이터·미디어" },
  { id: "analysis", label: "차트·지도" },
  { id: "generative", label: "생성·시뮬레이션" },
];
