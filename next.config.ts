import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  // pg เปิด native binding ตอนรันไทม์ ซึ่ง bundler ตามไม่ได้ — ให้ require จาก node_modules ตรง ๆ
  serverExternalPackages: ["pg"],
  // ไฟล์ .sql ไม่มีใคร import จึงไม่ถูก trace เข้า build output ต้องสั่งให้ติดไปด้วยเอง
  outputFileTracingIncludes: {
    "/**/*": ["./src/server/database/migrations/**"],
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
