"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { effects, FAMILIES, SAMPLE_GROUPS } from "@/effects/registry";
import { FEATURED_SAMPLE_CODES } from "@/effects/samples";
import type { EffectFamily, SampleGroup } from "@/effects/types";
import styles from "./Gallery.module.css";

type GroupFilter = "featured" | SampleGroup;

export function Gallery() {
  const [family, setFamily] = useState<EffectFamily>("motion");
  const [group, setGroup] = useState<GroupFilter>("featured");
  const [readyOnly, setReadyOnly] = useState(false);

  const list = useMemo(() => {
    let l = effects.filter((e) => e.family === family);
    if (family === "sample") {
      l =
        group === "featured"
          ? FEATURED_SAMPLE_CODES.map((c) => l.find((e) => e.code === c)!).filter(Boolean)
          : l.filter((e) => e.group === group);
    }
    return readyOnly ? l.filter((e) => e.status === "ready") : l;
  }, [family, group, readyOnly]);

  const total = effects.length;
  const ready = effects.filter((e) => e.status === "ready").length;

  return (
    <>
      <div className={styles.summary}>
        구현 {ready} / 전체 {total}
        <div className={styles.progress} aria-hidden="true">
          <span style={{ width: `${(ready / total) * 100}%` }} />
        </div>
      </div>

      <div className={styles.tabs} role="group" aria-label="효과 묶음">
        {FAMILIES.map((f) => {
          const n = effects.filter((e) => e.family === f.id).length;
          return (
            <button key={f.id} type="button" aria-pressed={family === f.id} onClick={() => setFamily(f.id)}>
              {f.label} <small>{n}</small>
            </button>
          );
        })}
        <label className={styles.readyOnly}>
          <input type="checkbox" checked={readyOnly} onChange={(e) => setReadyOnly(e.target.checked)} /> 구현된 것만
        </label>
      </div>

      {family === "sample" && (
        <div className={styles.groups} role="group" aria-label="세부 분류">
          <button type="button" aria-pressed={group === "featured"} onClick={() => setGroup("featured")}>
            대표 효과
          </button>
          {SAMPLE_GROUPS.map((g) => (
            <button key={g.id} type="button" aria-pressed={group === g.id} onClick={() => setGroup(g.id)}>
              {g.label}
            </button>
          ))}
        </div>
      )}

      <ul className={styles.grid}>
        {list.map((e) => (
          <li key={e.id}>
            <Link href={`/effects/${e.id}`} className={styles.card} data-status={e.status}>
              <span className={styles.badge}>{e.status === "ready" ? "구현됨" : "예정"}</span>
              {e.code && <span className={styles.code}>{e.code}</span>}
              <strong>{e.title}</strong>
              <span className={styles.desc}>{e.description}</span>
            </Link>
          </li>
        ))}
        {!list.length && <li className={styles.empty}>조건에 맞는 효과가 없습니다.</li>}
      </ul>
    </>
  );
}
