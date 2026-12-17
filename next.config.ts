import type { NextConfig } from "next";

// GitHub Pages(https://<user>.github.io/web-effects-lab/)용 정적 내보내기.
// 로컬 `npm run dev`에서는 basePath 없이 루트(/)로 동작합니다.
const basePath = process.env.PAGES_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "export",
  trailingSlash: true,
  basePath,
  assetPrefix: basePath || undefined,
  images: { unoptimized: true },
};

export default nextConfig;
