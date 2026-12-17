# 웹 효과 실험실 (web-effects-lab)

`문서/ChatGPT/111/research/web-visual-techniques`의 웹 효과 모음을 **Next.js (App Router) + React + TypeScript + CSS Modules**로 다시 만드는 독립 프로젝트입니다. 원본 코드는 복사하지 않고 동작을 읽은 뒤 컴포넌트로 다시 구현합니다.

## 실행

```powershell
npm install
npm run dev        # http://localhost:3000
npm run typecheck
```

## 현재 상태

| 묶음 | 전체 | 구현 | 비고 |
|---|---|---|---|
| 실시간 랩 (`motion`) | 2 | 1 | 입자 흐름 ✅ · 수면 파동 예정 |
| Three.js (`three`) | 7 | 7 | 전부 구현 ✅ |
| GLSL 셰이더 (`shader`) | 7 | 1 | 값 노이즈 ✅ · 사인파 왜곡·그라데이션·SDF·신전·물결·유리 예정 |
| 효과 비교 (`sample`) | 112 | 0 | 카탈로그 S/U/D 번호와 9개 세부 분류만 등록 |

목록에 있는 128개 모두 갤러리에 카드로 나오고, 아직 만들지 않은 효과는 "구현 예정" 화면이 열립니다.

## 구현된 효과와 사용법

모든 효과 컴포넌트는 같은 props를 받습니다.

```ts
interface EffectProps {
  values: Record<string, number | string | boolean>; // registry의 controls 값
  playing: boolean;       // false면 현재 프레임에서 정지
  reducedMotion: boolean; // OS '동작 줄이기' 설정
}
```

### 입자 흐름: `effects/motion/FlowParticles.tsx`
Canvas 2D 입자가 8자 궤도로 움직이는 끌개 주위를 소용돌이칩니다. 누르거나 드래그하면 주변 입자가 밀려나고 파문 링이 남습니다. 키보드는 방향키와 스페이스바로 조작합니다.
- `force` 힘 (0.25–2), `count` 입자 수, `trail` 꼬리 길이, `colorA/B/C` 3색 팔레트
- 무대에서만 `touch-action: none`을 적용하고 pointer capture를 써서 터치 드래그가 스크롤로 새지 않습니다.

### 정점 색상 포인트 클라우드: `effects/three/PointCloud.tsx`
React Three Fiber로 정육면체 안에 최대 50만 개의 점을 뿌리고, 위치(x, y, z)를 RGB로 칠해 회전시킵니다.
- `count` 점 개수, `size` 점 크기, `speed` 회전 속도, `fog` 거리 안개, `background` 배경색
- 멈추면 `frameloop="demand"`로 바뀌어 GPU를 쓰지 않습니다. geometry는 개수가 바뀌거나 언마운트될 때 dispose합니다.

### Three.js 공통: `effects/three/shared.tsx`
- `ThreeStage`: R3F 캔버스. 원본처럼 톤 매핑을 기본 NoToneMapping으로 두고, 멈추면 `frameloop="demand"`로 바꿉니다.
- `Orbit`: three의 OrbitControls를 붙이고 언마운트할 때 해제합니다. `useEffectClock`은 재생 중에만 흐르는 시계입니다.
- 후처리 효과(잔상·블룸)는 `useFrame(..., 1)`에서 EffectComposer가 화면을 그리고, composer·render target·geometry는 언마운트할 때 모두 dispose합니다.

### 3D 포털: `effects/three/Portal.tsx`
방 안의 두 포털이 서로 반대편 시점을 render target(256²)에 그려 비춥니다. 카메라는 `CameraUtils.frameCorners`로 포털 모서리에 맞춥니다. z<0을 잘라낸 반쪽 다면체 두 개가 포털 사이를 오갑니다.
- `speed` 속도, `resolution` 포털 해상도 (128–1024)

### 입체 단면과 클리핑: `effects/three/Clipping.tsx`
5×5×5 큐브 묶음을 두 볼륨으로 자릅니다. 하나는 큐브와 함께 돌며 커졌다 작아지는 정사면체(국소 클리핑)이고, 다른 하나는 천천히 도는 오각기둥(전역 클리핑)입니다. 그림자도 잘린 모양을 따릅니다.
- `local` 국소, `shadows` 그림자 자르기, `visualize` 사면체 평면 표시, `global` 전역, `speed`

### 선택 블룸: `effects/three/SelectiveBloom.tsx`
발광 레이어(1)에 있는 구체만 블룸을 받습니다. 블룸 패스를 렌더할 때는 나머지 물체를 검게 바꾸고, 이어서 원래 장면과 합성합니다. 구체를 누르면 발광이 켜지고 꺼지며, 드래그한 끝의 클릭은 무시합니다. 원본처럼 정적인 장면이라 값·시점·클릭이 바뀔 때만 다시 그립니다.
- `threshold`, `strength`, `radius`, `exposure`(Reinhard, 노출^4), `count` 구체 수

### 움직임 잔상: `effects/three/Afterimage.tsx`
AfterimagePass가 이전 프레임에 `damp`를 곱해 현재 프레임과 겹칩니다.
- `damp` 감쇠 (기본 0.96), `enabled`, `speed`, `shape` (정육면체·토러스 매듭·정이십면체)

### 절차 지형: `effects/three/Terrain.tsx`
ImprovedNoise 4옥타브로 256² 높이맵을 만들고, 경사면 음영과 낟알을 4배 텍스처로 굽습니다. 그 위로 FogExp2 안개가 깔립니다. 같은 시드면 원본과 같은 지형이 나옵니다.
- 조작: 원본은 마우스 위치를 계속 따라가는 FirstPersonControls라서 액자 안에 넣거나 터치로 쓰기 어렵습니다. 그래서 **드래그로 시선 회전, WASD·방향키로 이동, R/F로 상승·하강**하도록 바꿨습니다.
- `autoFly` 자동 비행, `speed` 비행 속도, `fog` 안개 농도, `height` 높이 배율, `seed` 시드

### GPU 새 떼: `effects/three/GpuFlocking.tsx`
GPUComputationRenderer로 위치·속도 텍스처를 갱신합니다. 이웃과의 거리 구간에 따라 분리 → 정렬 → 응집 힘을 주고, 포인터(포식자)를 피하게 합니다. 무리 전체는 원점 쪽으로 약하게 끌립니다. 새는 삼각형 3개로 그리고, 날개 끝이 위상에 맞춰 퍼덕입니다.
- `separation`, `alignment`, `cohesion` 거리, `width` 마릿수 (256 / 1,024 / 2,304), `tint` 색조

### 값 노이즈: `effects/shader/ValueNoise.tsx`
격자점의 해시 난수를 smoothstep으로 보간하고 제곱해 명암을 만듭니다(원본과 같은 톤).
- `scale` 격자 배율, `speed` 흐름 속도(0이면 정지 화면이라 렌더 루프를 돌리지 않음), `smooth` 보간 곡선, `octaves` fBm 옥타브, `low/high` 두 색

## 구조

```
src/
  app/
    page.tsx                 갤러리 (묶음 탭 · 세부 분류 · 구현된 것만 보기)
    effects/[id]/page.tsx    효과 상세 (정적 생성)
  effects/
    types.ts                 EffectMeta · ControlDef · EffectProps
    registry.ts              실시간 랩 · Three.js · GLSL 메타데이터 (컴포넌트 없음, 서버에서도 import 가능)
    samples.ts               효과 비교 112개 목록
    loaders.ts               id → 컴포넌트 (next/dynamic, ssr:false)
    motion/ three/ shader/   효과 구현 (three/shared.tsx = Three.js 공용 캔버스·시계·OrbitControls)
  components/
    EffectView.tsx           무대 + 재생/다시 시작/값 초기화 + 컨트롤 패널
    ControlsPanel.tsx        controls 정의만으로 range/color/toggle/select UI 자동 생성
    ShaderCanvas.tsx         GLSL 공용 러너 (u_time · u_resolution · u_pointer 자동 전달)
    Gallery.tsx
  hooks/
    useAnimationLoop.ts      rAF 루프 (탭 숨김 시 정지, 언마운트 시 취소, dt 상한)
    useCanvasSize.ts         ResizeObserver + DPR 상한
    usePrefersReducedMotion.ts
```

## 새 효과 추가하는 법

1. `src/effects/<묶음>/MyEffect.tsx`를 만들고 `EffectProps`를 받는 default export를 작성합니다.
   GLSL이면 `<ShaderCanvas fragment={...} uniforms={...} playing={...} />`만 쓰면 됩니다.
2. `loaders.ts`에 `"my-id": load(() => import("./<묶음>/MyEffect"))`를 추가합니다.
3. `registry.ts`(효과 비교 샘플이면 `samples.ts`)에서 해당 항목의 `status`를 `"ready"`로 바꾸고 `controls`를 적습니다.

## 공통 규칙

- **정리**: rAF, ResizeObserver, 이벤트 리스너, WebGL 프로그램·버퍼·geometry를 언마운트할 때 모두 해제합니다.
- **모션 감소**: OS 설정이 켜져 있으면 정지 상태로 시작하고, 사용자가 재생을 누르면 움직입니다.
- **터치**: hover에 의존하지 않고, 드래그가 필요한 무대에만 `touch-action: none`을 적용합니다.
- **출처**: 상세 페이지에 원본 예제 링크와 라이선스(MIT)를 표시합니다.

## 배포 (GitHub Pages)

`main`에 push하면 `.github/workflows/pages.yml`이 정적 내보내기(`output: "export"`)로 빌드해 GitHub Pages에 올립니다. 저장소 이름이 `basePath`로 쓰여 `https://<계정>.github.io/<저장소>/`에서 열립니다. 서버 기능(API·route handler)은 쓰지 않아 정적 호스팅만으로 모든 효과가 동작합니다.
