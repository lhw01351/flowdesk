import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

/**
 * FlowDesk React 빌드 설정
 * - 개발(npm run dev): http://localhost:5173/app/ 에서 화면을 띄우고, API·기존 HTML은 Spring(8080)으로 프록시
 * - 빌드(npm run build): 결과물을 Spring 정적 폴더(static/app)에 넣어 WAR 하나로 배포
 */

// Spring 서버 주소 (개발 중 프록시 대상). 로컬 spring-boot:run 기본값
const SPRING_URL = 'http://localhost:8080';

export default defineConfig(({ command }) => {
  // 화면이 올라갈 경로. Tomcat 배포는 context path(/flowdesk) 아래, 개발 서버는 /app/
  // 로컬 spring-boot:run(context path 없음)용 빌드는 npm run build:local (--base=/app/)
  const base = command === 'build' ? '/flowdesk/app/' : '/app/';

  return {
    base,
    plugins: [react()],
    resolve: {
      alias: {
        // import '@/api/client' 처럼 src 기준 절대경로로 쓰기 위함
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        // 기존 화면의 CSS(theme.css 등)를 복사하지 않고 그대로 가져다 쓰기 위함
        '@legacy': fileURLToPath(new URL('../src/main/resources/static', import.meta.url))
      }
    },
    server: {
      port: 5173,
      proxy: {
        // 같은 주소(5173)로 요청해야 세션 쿠키(JSESSIONID)가 그대로 붙는다
        '/api': SPRING_URL,
        '/ws-chat': { target: SPRING_URL, ws: true },
        // 아직 React로 옮기지 않은 기존 화면(*.html)과 그 css/js
        '^/[^/]+\\.html$': SPRING_URL,
        '/css': SPRING_URL,
        '/js': SPRING_URL
      }
    },
    build: {
      outDir: '../src/main/resources/static/app',
      emptyOutDir: true,
      rollupOptions: {
        output: {
          // 자주 안 바뀌는 라이브러리는 따로 묶어서 브라우저 캐시를 오래 쓰게 한다
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            chart: ['chart.js'],
            stomp: ['@stomp/stompjs']
          }
        }
      }
    }
  };
});
