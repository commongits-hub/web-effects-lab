"use client";

import { useEffect, useState, type RefObject } from "react";

export interface CanvasSize {
  width: number;
  height: number;
  dpr: number;
}

/**
 * 부모 요소 크기를 ResizeObserver로 따라가며 canvas의 버퍼 크기를 맞춥니다.
 * maxDpr로 고해상도 화면의 픽셀 수를 제한합니다.
 */
export function useCanvasSize(ref: RefObject<HTMLCanvasElement | null>, maxDpr = 2): CanvasSize {
  const [size, setSize] = useState<CanvasSize>({ width: 0, height: 0, dpr: 1 });

  useEffect(() => {
    const canvas = ref.current;
    const box = canvas?.parentElement;
    if (!canvas || !box) return;
    const ro = new ResizeObserver(() => {
      const r = box.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
      setSize({ width: r.width, height: r.height, dpr });
    });
    ro.observe(box);
    return () => ro.disconnect();
  }, [ref, maxDpr]);

  return size;
}
