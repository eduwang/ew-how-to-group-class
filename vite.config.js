import { defineConfig } from 'vite';
import { resolve } from 'path';

// https://vitejs.dev/config/
export default defineConfig({
  // 빌드 설정
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    // 소스맵 생성 (프로덕션에서는 false로 설정 가능)
    sourcemap: false,
    // 청크 크기 경고 임계값 (KB)
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        admin: resolve(__dirname, 'admin.html'),
        viewer: resolve(__dirname, 'viewer.html'),
        studentManagement: resolve(__dirname, 'studentManagement.html'),
      },
      output: {
        // 청크 파일명 형식
        chunkFileNames: 'assets/js/[name]-[hash].js',
        entryFileNames: 'assets/js/[name]-[hash].js',
        assetFileNames: 'assets/[ext]/[name]-[hash].[ext]',
      },
    },
  },
  // 개발 서버 설정
  server: {
    port: 3000,
    open: true,
  },
  // 경로 별칭 (선택사항)
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  // 환경 변수 접두사
  envPrefix: 'VITE_',
});




