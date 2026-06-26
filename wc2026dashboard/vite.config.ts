import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages: 프로젝트 페이지는 /<repo>/ 하위 경로로 서빙된다.
// 배포 시 BASE_PATH 환경변수로 주입(워크플로에서 설정). 로컬은 '/'.
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
