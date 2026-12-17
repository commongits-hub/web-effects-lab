"use client";

import { useCallback, useEffect, useRef } from "react";
import { useAnimationLoop } from "@/hooks/useAnimationLoop";
import { useCanvasSize } from "@/hooks/useCanvasSize";
import type { EffectProps } from "../types";
import styles from "./FlowParticles.module.css";

interface Particle {
  x: number; // 0–1 정규화 좌표
  y: number;
  vx: number;
  vy: number;
  tone: 0 | 1 | 2;
}
interface Ripple {
  x: number;
  y: number;
  born: number;
}

/** 재현 가능한 배치를 위한 32비트 LCG */
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function seed(count: number): Particle[] {
  const rnd = lcg(17221743);
  return Array.from({ length: count }, (_, i) => {
    const a = rnd() * Math.PI * 2;
    const r = 0.07 + Math.sqrt(rnd()) * 0.38;
    const v = 0.068 + rnd() * 0.1;
    // 원 궤도 접선 방향으로 초기 속도를 줘서 처음부터 회전하도록 합니다.
    return { x: 0.5 + Math.cos(a) * r, y: 0.51 + Math.sin(a) * r * 0.88, vx: -Math.sin(a) * v, vy: Math.cos(a) * v, tone: (i % 3) as 0 | 1 | 2 };
  });
}

const PUSH_RADIUS = 0.26;
const DRAG_EMIT_MS = 105;

export default function FlowParticles({ values, playing, reducedMotion }: EffectProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const size = useCanvasSize(canvasRef, 1.55);
  const count = Math.round(Number(values.count));
  const parts = useRef<Particle[]>([]);
  const ripples = useRef<Ripple[]>([]);
  const clock = useRef(0);
  const cursor = useRef({ x: 0.5, y: 0.5, active: false, dragging: false, lastEmit: 0 });
  const vals = useRef(values);
  vals.current = values;

  useEffect(() => {
    parts.current = seed(count);
    ripples.current = [];
    clock.current = 0;
  }, [count]);

  const step = useCallback((dt: number) => {
    const c = cursor.current;
    const t = clock.current;
    // 포인터가 없으면 끌개가 천천히 8자 궤도를 돕니다.
    const ox = c.active ? c.x : 0.5 + Math.sin(t * 0.93) * 0.12;
    const oy = c.active ? c.y : 0.5 + Math.cos(t * 0.75) * 0.1;
    const force = Number(vals.current.force) * (c.dragging ? 1.75 : 1);
    const pull = 0.39 + force * 0.52;
    for (const p of parts.current) {
      const dx = ox - p.x;
      const dy = oy - p.y;
      const swirl = (0.049 * force) / (0.048 + dx * dx + dy * dy);
      p.vx += (dx * pull - dy * swirl - p.vx * 0.38) * dt;
      p.vy += (dy * pull + dx * swirl - p.vy * 0.38) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < 0.014 || p.x > 0.986) { p.vx *= -0.8; p.x = Math.min(0.986, Math.max(0.014, p.x)); }
      if (p.y < 0.014 || p.y > 0.986) { p.vy *= -0.8; p.y = Math.min(0.986, Math.max(0.014, p.y)); }
    }
    clock.current += dt;
    ripples.current = ripples.current.filter((r) => clock.current - r.born < 0.8);
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { width: w, height: h, dpr } = size;
    if (!w || !h) return;
    const v = vals.current;
    const palette = [String(v.colorA), String(v.colorB), String(v.colorC)];
    const tail = Number(v.trail);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = "round";
    // 색별로 한 번에 stroke해서 draw call을 3번으로 줄입니다.
    palette.forEach((color, tone) => {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = tone === 2 ? 1.25 : 1.1;
      for (const p of parts.current) {
        if (p.tone !== tone) continue;
        ctx.moveTo((p.x - p.vx * tail) * w, (p.y - p.vy * tail) * h);
        ctx.lineTo(p.x * w, p.y * h);
      }
      ctx.stroke();
    });
    ctx.lineWidth = 2;
    for (const r of ripples.current) {
      const age = clock.current - r.born;
      ctx.beginPath();
      ctx.arc(r.x * w, r.y * h, 3 + age * 94, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,192,137,${Math.max(0, 0.85 - age * 1.15)})`;
      ctx.stroke();
    }
    const c = cursor.current;
    if (c.active) {
      ctx.beginPath();
      ctx.arc(c.x * w, c.y * h, 6, 0, Math.PI * 2);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = palette[2];
      ctx.stroke();
    }
  }, [size]);

  const animating = playing && !reducedMotion;
  useAnimationLoop((dt) => {
    step(dt);
    draw();
  }, animating);

  // 멈춘 상태에서도 크기·값 변경은 바로 보이게 합니다.
  useEffect(() => {
    if (!animating) draw();
  }, [animating, draw, values]);

  /** 포인터 주변 입자를 바깥으로 밀어내고 파문 링을 남깁니다. */
  const emit = (pressure: number) => {
    const c = cursor.current;
    ripples.current.push({ x: c.x, y: c.y, born: clock.current });
    if (ripples.current.length > 12) ripples.current.shift();
    const force = Number(vals.current.force);
    for (const p of parts.current) {
      const dx = p.x - c.x;
      const dy = p.y - c.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.001 || d > PUSH_RADIUS) continue;
      const k = ((1 - d / PUSH_RADIUS) * 0.57 * force * pressure) / d;
      p.vx += dx * k;
      p.vy += dy * k;
    }
    if (!animating) {
      step(0.025);
      draw();
    }
  };

  const locate = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    const c = cursor.current;
    c.x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    c.y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    c.active = true;
  };

  return (
    <div
      className={styles.stage}
      tabIndex={0}
      role="application"
      aria-label="입자 흐름 시뮬레이션"
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.focus({ preventScroll: true });
        locate(e);
        cursor.current.dragging = true;
        cursor.current.lastEmit = e.timeStamp;
        emit(1);
      }}
      onPointerMove={(e) => {
        if (!e.isPrimary) return;
        locate(e);
        const c = cursor.current;
        if (c.dragging && e.timeStamp - c.lastEmit > DRAG_EMIT_MS) {
          c.lastEmit = e.timeStamp;
          emit(0.48);
        } else if (!animating) draw();
      }}
      onLostPointerCapture={() => (cursor.current.dragging = false)}
      onPointerLeave={(e) => {
        // 터치는 손을 떼면 바로 leave가 오므로 커서 표시도 없앱니다.
        if (!cursor.current.dragging || e.pointerType === "touch") cursor.current.active = false;
        if (!animating) draw();
      }}
      onKeyDown={(e) => {
        const move: Record<string, [number, number]> = { ArrowLeft: [-0.035, 0], ArrowRight: [0.035, 0], ArrowUp: [0, -0.04], ArrowDown: [0, 0.04] };
        const m = move[e.key];
        if (!m && e.key !== " ") return;
        e.preventDefault();
        const c = cursor.current;
        c.active = true;
        if (m) {
          c.x = Math.min(1, Math.max(0, c.x + m[0]));
          c.y = Math.min(1, Math.max(0, c.y + m[1]));
          if (!animating) draw();
        } else emit(1);
      }}
      onBlur={() => {
        if (!cursor.current.dragging) cursor.current.active = false;
      }}
    >
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
