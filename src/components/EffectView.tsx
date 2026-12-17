"use client";

import { useState } from "react";
import { effectComponents } from "@/effects/loaders";
import { effectsById } from "@/effects/registry";
import { defaultValues, type ControlValues } from "@/effects/types";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { ControlsPanel } from "./ControlsPanel";
import styles from "./EffectView.module.css";

/** 효과 하나를 무대 + 재생/초기화 + 컨트롤 패널로 보여주는 공용 뷰 */
export function EffectView({ id }: { id: string }) {
  const meta = effectsById.get(id)!;
  const Effect = effectComponents[id];
  const reducedMotion = usePrefersReducedMotion();
  const [values, setValues] = useState<ControlValues>(() => defaultValues(meta.controls));
  // 모션 감소 사용자는 정지 상태로 시작하고, 원하면 직접 재생할 수 있습니다.
  const [userPlaying, setUserPlaying] = useState<boolean | null>(null);
  const playing = userPlaying ?? !reducedMotion;
  const [resetKey, setResetKey] = useState(0);

  return (
    <div className={styles.view}>
      <div className={styles.stage}>
        {Effect ? (
          <Effect key={resetKey} values={values} playing={playing} reducedMotion={reducedMotion && userPlaying !== true} />
        ) : (
          <div className={styles.planned}>
            <strong>구현 예정</strong>
            <span>{meta.description}</span>
          </div>
        )}
      </div>

      {Effect && (
        <div className={styles.toolbar}>
          <button type="button" onClick={() => setUserPlaying(!playing)} aria-pressed={!playing}>
            {playing ? "일시 정지" : "재생"}
          </button>
          <button type="button" onClick={() => setResetKey((k) => k + 1)}>
            다시 시작
          </button>
          <button type="button" onClick={() => setValues(defaultValues(meta.controls))}>
            값 초기화
          </button>
          {reducedMotion && <span className={styles.note}>동작 줄이기 설정이 켜져 있어 정지 상태로 시작합니다.</span>}
        </div>
      )}

      {meta.hint && <p className={styles.hint}>{meta.hint}</p>}

      <ControlsPanel controls={meta.controls} values={values} onChange={(k, v) => setValues((prev) => ({ ...prev, [k]: v }))} />
    </div>
  );
}
