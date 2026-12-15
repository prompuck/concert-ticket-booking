import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/server/**/*.test.ts"],
    // ทุกเทสต์แตะฐานข้อมูลเดียวกัน ถ้าปล่อยให้ไฟล์รันขนานกันจะแย่งที่นั่งว่างชุดเดียวกัน
    fileParallelism: false,
    testTimeout: 30_000,
  },
});
