// Vite 빌드 설정
// 개발 서버 프록시: /api/* 요청을 FastAPI 백엔드(8000)로 전달
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // 프론트엔드에서 '/api/...' 로 요청하면 백엔드로 프록시
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
})
