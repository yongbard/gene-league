/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'src',
  base: './', // 레포 이름이 정해지기 전이라 상대 경로로 둔다
  server: { host: true, port: 5173 },
  // 그림은 JS 안에 넣지 않음: LPC 부품·카드 조각이 첫 화면 JS 를 키움 (계획 4).
  // 화면 틀·질감(2KB 아래 PNG 25개)만 CSS 에 넣음: 화면을 처음 열 때 틀이 늦게 뜨지 않게 (계획 25)
  build: { outDir: '../dist', emptyOutDir: true, assetsInlineLimit: (file, content) => /assets[\\/]ui[\\/]/.test(file) && content.length < 2048 },
  test: {
    environment: 'node',
    include: ['**/*.test.ts'],
    maxWorkers: 10, // 로컬 PC 코어의 절반까지만 쓴다
  },
});
