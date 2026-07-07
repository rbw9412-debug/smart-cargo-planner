# FastAPI 백엔드 Dockerfile
# uvicorn으로 서버 구동 (포트 8000, 개발 모드에서 --reload 사용)

FROM python:3.12-slim

WORKDIR /app

# 의존성 먼저 복사하여 Docker 레이어 캐시 활용
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 소스 코드 복사
COPY . .

# uvicorn 서버 실행 (0.0.0.0으로 컨테이너 외부 접근 허용)
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]
