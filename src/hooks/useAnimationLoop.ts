"use client";

import { useEffect, useRef } from "react";

/**
 * requestAnimationFrame 루프. `active`가 false이거나 탭이 숨겨지면 멈추고,
 * 언마운트 시 반드시 취소합니다. 콜백에는 초 단위 dt(최대 maxDt로 제한)가 들어옵니다.
 */
export function useAnimationLoop(
  callback: (dt: number, now: number) => void,
  active: boolean,
  maxDt = 0.045,
) {
  const cb = useRef(callback);
  useEffect(() => {
    cb.current = callback;
  });

  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let prev = 0;
    const tick = (now: number) => {
      const dt = prev ? Math.min((now - prev) / 1000, maxDt) : 0;
      prev = now;
      cb.current(dt, now);
      raf = requestAnimationFrame(tick);
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      prev = 0;
      if (!document.hidden) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [active, maxDt]);
}
