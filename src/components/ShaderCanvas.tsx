"use client";

import { useEffect, useRef, useState } from "react";

export type UniformValue = number | boolean | [number, number] | [number, number, number] | [number, number, number, number];

export interface ShaderCanvasProps {
  /** GLSL ES 1.0 프래그먼트 셰이더. u_time, u_resolution, u_pointer는 자동으로 선언·전달됩니다. */
  fragment: string;
  uniforms?: Record<string, UniformValue>;
  playing: boolean;
  /** 내부 렌더링 픽셀 수 상한 (큰 화면에서 GPU 부담 제한) */
  pixelLimit?: number;
  className?: string;
}

const VERTEX = `attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const PRELUDE = `precision highp float;
uniform float u_time;
uniform vec2 u_resolution;
uniform vec2 u_pointer;
varying vec2 v_uv;
`;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error(log ?? "shader compile failed");
  }
  return sh;
}

/**
 * 화면 전체 사각형 하나에 프래그먼트 셰이더를 돌리는 공용 캔버스.
 * 언마운트 시 rAF·ResizeObserver·GL 리소스를 모두 해제합니다.
 */
export function ShaderCanvas({ fragment, uniforms = {}, playing, pixelLimit = 600_000, className }: ShaderCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const uniformsRef = useRef(uniforms);
  const playingRef = useRef(playing);
  const redrawRef = useRef<() => void>(() => {});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    uniformsRef.current = uniforms;
    redrawRef.current();
  });
  useEffect(() => {
    playingRef.current = playing;
    redrawRef.current();
  }, [playing]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: false });
    if (!gl) {
      setError("이 브라우저에서 WebGL을 사용할 수 없습니다.");
      return;
    }
    let program: WebGLProgram;
    let vs: WebGLShader, fs: WebGLShader;
    try {
      vs = compile(gl, gl.VERTEX_SHADER, VERTEX);
      fs = compile(gl, gl.FRAGMENT_SHADER, PRELUDE + fragment);
      program = gl.createProgram()!;
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link failed");
      setError(null);
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
      return;
    }

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, "a_pos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(program);

    const locations = new Map<string, WebGLUniformLocation | null>();
    const uloc = (name: string) => {
      if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
      return locations.get(name)!;
    };

    const pointer: [number, number] = [0.5, 0.5];
    let time = 0;
    let prev = 0;
    let raf = 0;

    const draw = () => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(uloc("u_time"), time);
      gl.uniform2f(uloc("u_resolution"), canvas.width, canvas.height);
      gl.uniform2f(uloc("u_pointer"), pointer[0], pointer[1]);
      for (const [name, v] of Object.entries(uniformsRef.current)) {
        const l = uloc(name);
        if (!l) continue;
        if (typeof v === "boolean") gl.uniform1f(l, v ? 1 : 0);
        else if (typeof v === "number") gl.uniform1f(l, v);
        else if (v.length === 2) gl.uniform2fv(l, v);
        else if (v.length === 3) gl.uniform3fv(l, v);
        else gl.uniform4fv(l, v);
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    const tick = (now: number) => {
      raf = 0;
      time += prev ? Math.min((now - prev) / 1000, 0.1) : 0;
      prev = now;
      draw();
      if (playingRef.current && !document.hidden) raf = requestAnimationFrame(tick);
    };
    const request = () => {
      if (!raf) {
        prev = 0;
        raf = requestAnimationFrame(tick);
      }
    };
    redrawRef.current = request;

    const resize = () => {
      const box = canvas.getBoundingClientRect();
      let dpr = Math.min(window.devicePixelRatio || 1, 2);
      const px = box.width * box.height * dpr * dpr;
      if (px > pixelLimit) dpr *= Math.sqrt(pixelLimit / px);
      canvas.width = Math.max(1, Math.round(box.width * dpr));
      canvas.height = Math.max(1, Math.round(box.height * dpr));
      request();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const onPointer = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      pointer[0] = (e.clientX - r.left) / r.width;
      pointer[1] = 1 - (e.clientY - r.top) / r.height;
      if (!playingRef.current) request();
    };
    const onVisibility = () => !document.hidden && request();
    canvas.addEventListener("pointermove", onPointer);
    canvas.addEventListener("pointerdown", onPointer);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      redrawRef.current = () => {};
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointermove", onPointer);
      canvas.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("visibilitychange", onVisibility);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [fragment, pixelLimit]);

  return (
    <>
      <canvas ref={canvasRef} className={className} style={{ display: "block", width: "100%", height: "100%" }} />
      {error && (
        <pre role="alert" style={{ position: "absolute", inset: 12, margin: 0, color: "#ffb4a8", whiteSpace: "pre-wrap", font: "12px ui-monospace, monospace" }}>
          {error}
        </pre>
      )}
    </>
  );
}

/** "#rrggbb" → [r, g, b] (0–1) */
export function hexToVec3(hex: string): [number, number, number] {
  const n = parseInt(hex.replace("#", ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
