"use client";

import type { ControlDef, ControlValue, ControlValues } from "@/effects/types";
import styles from "./ControlsPanel.module.css";

interface Props {
  controls: ControlDef[];
  values: ControlValues;
  onChange: (key: string, value: ControlValue) => void;
}

/** registry에 적힌 controls 정의만으로 조절 UI를 자동 생성합니다. */
export function ControlsPanel({ controls, values, onChange }: Props) {
  if (!controls.length) return null;
  return (
    <div className={styles.panel}>
      {controls.map((c) => {
        const id = `ctl-${c.key}`;
        const v = values[c.key];
        switch (c.type) {
          case "range":
            return (
              <label key={c.key} htmlFor={id} className={styles.row}>
                <span className={styles.label}>{c.label}</span>
                <input id={id} type="range" min={c.min} max={c.max} step={c.step} value={Number(v)} onChange={(e) => onChange(c.key, Number(e.target.value))} />
                <output className={styles.value}>{formatNumber(Number(v), c.step)}</output>
              </label>
            );
          case "color":
            return (
              <label key={c.key} htmlFor={id} className={styles.row}>
                <span className={styles.label}>{c.label}</span>
                <input id={id} type="color" value={String(v)} onChange={(e) => onChange(c.key, e.target.value)} />
                <output className={styles.value}>{String(v)}</output>
              </label>
            );
          case "toggle":
            return (
              <label key={c.key} htmlFor={id} className={styles.row}>
                <span className={styles.label}>{c.label}</span>
                <input id={id} type="checkbox" checked={Boolean(v)} onChange={(e) => onChange(c.key, e.target.checked)} />
              </label>
            );
          case "select":
            return (
              <label key={c.key} htmlFor={id} className={styles.row}>
                <span className={styles.label}>{c.label}</span>
                <select id={id} value={String(v)} onChange={(e) => onChange(c.key, e.target.value)}>
                  {c.options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            );
        }
      })}
    </div>
  );
}

function formatNumber(n: number, step: number) {
  const digits = step >= 1 ? 0 : Math.min(3, String(step).split(".")[1]?.length ?? 2);
  return n.toLocaleString("ko-KR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
