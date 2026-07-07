# React 프론트엔드 Dockerfile
# 2단계 빌드: Node로 빌드 → Nginx로 정적 파일 서빙

# ── 1단계: 빌드 ──────────────────────────────────────
FROM node:20-alpine AS build

WORKDIR /app

# 의존성 먼저 설치 (캐시 효율화)
COPY package.json .
RUN npm install

# 소스 복사 후 프로덕션 빌드
COPY . .
RUN npm run build

# ── 2단계: Nginx 서빙 ────────────────────────────────
FROM nginx:alpine

# Vite 빌드 결과물(dist/)을 Nginx 기본 경로에 복사
COPY --from=build /app/dist /usr/share/nginx/html

# SPA 라우팅: 모든 경로를 index.html로 fallback
RUN printf 'server {\n  listen 80;\n  root /usr/share/nginx/html;\n  index index.html;\n  location / { try_files $uri $uri/ /index.html; }\n}\n' > /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
