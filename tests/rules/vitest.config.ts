import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/rules/**/*.test.ts"],
    // كل التستات بتشارك نفس الـ Emulator، فلازم يشتغلوا ورا بعض
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
