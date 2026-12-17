/** 효과가 속한 큰 묶음. 원본 컬렉션의 탭 구조를 따릅니다. */
export type EffectFamily = "motion" | "three" | "shader" | "sample";

/** "효과 비교 112개" 탭의 세부 분류 */
export type SampleGroup =
  | "spatial"
  | "gpu"
  | "surface"
  | "graphics"
  | "motion"
  | "interaction"
  | "data"
  | "analysis"
  | "generative";

export type EffectStatus = "ready" | "planned";

/** 데모 페이지의 컨트롤 패널이 자동으로 그려 주는 조절 항목 */
export type ControlDef =
  | { type: "range"; key: string; label: string; min: number; max: number; step: number; default: number }
  | { type: "color"; key: string; label: string; default: string }
  | { type: "toggle"; key: string; label: string; default: boolean }
  | { type: "select"; key: string; label: string; options: { value: string; label: string }[]; default: string };

export type ControlValue = number | string | boolean;
export type ControlValues = Record<string, ControlValue>;

export interface EffectMeta {
  /** URL에 쓰는 고유 ID (예: "shader-noise") */
  id: string;
  family: EffectFamily;
  group?: SampleGroup;
  /** 카탈로그 기법 번호 (S01, U25, D45 …) */
  code?: string;
  title: string;
  description: string;
  /** 상호작용 안내 문구 */
  hint?: string;
  status: EffectStatus;
  controls: ControlDef[];
  /** 원본 출처 (참고·라이선스 표기용) */
  source?: { label: string; url: string; license?: string };
}

/** 모든 효과 컴포넌트가 받는 공통 props */
export interface EffectProps {
  values: ControlValues;
  /** false면 애니메이션을 멈추고 현재 프레임만 유지 */
  playing: boolean;
  /** 사용자가 OS에서 모션 감소를 켰는지 */
  reducedMotion: boolean;
}

export function defaultValues(controls: ControlDef[]): ControlValues {
  return Object.fromEntries(controls.map((c) => [c.key, c.default]));
}
