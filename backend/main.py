# SmartCargo FastAPI 진입점
# CORS 설정, 라우터 등록, 앱 시작 시 DB 초기화를 처리한다.

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from database import init_db
from routers import projects, cargo, packing, excel, containers


@asynccontextmanager
async def lifespan(app: FastAPI):
    """앱 시작 시 DB 테이블 생성 및 기본 컨테이너 시딩 실행"""
    await init_db()
    yield


app = FastAPI(title="SmartCargo API", lifespan=lifespan)

# 프론트엔드 개발 서버(5173)와 프로덕션(3000)에서의 요청 허용
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 라우터 등록 (prefix + tag로 Swagger 그룹화)
app.include_router(projects.router,   prefix="/projects",    tags=["projects"])
app.include_router(cargo.router,      prefix="/cargo",       tags=["cargo"])
app.include_router(containers.router, prefix="/containers",  tags=["containers"])
app.include_router(packing.router,    tags=["packing"])      # /calculate, /result, /export/pdf
app.include_router(excel.router,      prefix="/excel",       tags=["excel"])


@app.get("/")
async def root():
    """헬스체크 엔드포인트"""
    return {"message": "SmartCargo API"}
