"use client";

import { ShaderCanvas, hexToVec3 } from "@/components/ShaderCanvas";
import type { EffectProps } from "../types";

// 값 노이즈: 정수 격자점마다 해시 난수를 두고, 칸 안에서는 네 모서리 값을 보간합니다.
// 결과를 제곱해 어두운 쪽으로 대비를 줍니다(원본과 같은 톤). 옥타브를 늘리면 fBm이 됩니다.
const FRAGMENT = `
uniform float u_scale;
uniform float u_speed;
uniform float u_smooth;
uniform float u_octaves;
uniform vec3 u_low;
uniform vec3 u_high;

float hash(vec2 cell) {
  return fract(sin(dot(cell, vec2(12.9898, 4.1414))) * 43758.5453);
}

float valueNoise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  // 부드러운 보간(기본값, 원본과 동일)은 smoothstep 곡선으로 칸 경계의 꺾임을 없앱니다. 끄면 선형 보간.
  vec2 w = mix(f, f * f * (3.0 - 2.0 * f), u_smooth);
  float a = hash(cell);
  float b = hash(cell + vec2(1.0, 0.0));
  float c = hash(cell + vec2(0.0, 1.0));
  float d = hash(cell + vec2(1.0, 1.0));
  float v = mix(mix(a, b, w.x), mix(c, d, w.x), w.y);
  return v * v;
}

void main() {
  vec2 p = v_uv * u_scale + vec2(u_time * u_speed, u_time * u_speed * 0.37);
  float sum = 0.0;
  float amp = 1.0;
  float norm = 0.0;
  for (int i = 0; i < 6; i++) {
    if (float(i) >= u_octaves) break;
    sum += valueNoise(p) * amp;
    norm += amp;
    p = p * 2.03 + 17.0;
    amp *= 0.5;
  }
  float n = sum / norm;
  gl_FragColor = vec4(mix(u_low, u_high, n), 1.0);
}
`;

export default function ValueNoise({ values, playing, reducedMotion }: EffectProps) {
  const speed = Number(values.speed);
  return (
    <ShaderCanvas
      fragment={FRAGMENT}
      // 흐름 속도가 0이면 정지 화면이므로 매 프레임 그릴 필요가 없습니다.
      playing={playing && !reducedMotion && speed > 0}
      uniforms={{
        u_scale: Number(values.scale),
        u_speed: speed,
        u_smooth: Boolean(values.smooth),
        u_octaves: Number(values.octaves),
        u_low: hexToVec3(String(values.low)),
        u_high: hexToVec3(String(values.high)),
      }}
    />
  );
}
