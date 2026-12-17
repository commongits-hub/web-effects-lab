import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "웹 효과 실험실",
  description: "Three.js·GLSL·Canvas 실시간 효과와 112개 기법 비교 샘플을 React 컴포넌트로 모은 컬렉션",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#070b14" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
