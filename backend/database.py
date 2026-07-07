# SmartCargo 데이터베이스 연결 설정
# 앱 시작 시:
#   1. 테이블 자동 생성
#   2. 기본 컨테이너(20ft, 40ft, 40ft HC) 시딩
#   3. 단일 "default" 프로젝트 생성 (프로젝트 개념을 UI에서 숨김)

from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
import os
import uuid
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql+asyncpg://postgres:postgres@localhost:5432/smartcargo")

# 박스 종류·패킹 결과를 저장하는 내부 전용 프로젝트 ID
# UI에는 노출하지 않음 — 프론트엔드와 동일한 값 사용
DEFAULT_PROJECT_ID = uuid.UUID("00000000-0000-0000-0000-000000000001")

engine = create_async_engine(DATABASE_URL, echo=False)
AsyncSessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


class Base(DeclarativeBase):
    """모든 SQLAlchemy 모델의 공통 베이스"""
    pass


async def get_db():
    """FastAPI 의존성 주입용 세션 생성기"""
    async with AsyncSessionLocal() as session:
        yield session


async def init_db():
    """
    앱 시작 시 실행되는 초기화 함수:
      1. 전체 테이블 생성 (없는 경우만)
      2. 기본 컨테이너 시딩
      3. default 프로젝트 생성
    """
    from models import Base, Container, Project
    from sqlalchemy import select

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with AsyncSessionLocal() as session:
        # ── 기본 컨테이너 시딩 ─────────────────────────
        result = await session.execute(select(Container))
        if not result.scalars().first():
            defaults = [
                Container(name="20ft",    width=234.0, length=589.8,  height=239.0, max_weight=28200.0),
                Container(name="40ft",    width=234.0, length=1203.2, height=239.0, max_weight=26700.0),
                Container(name="40ft HC", width=234.0, length=1203.2, height=270.0, max_weight=26450.0),
            ]
            session.add_all(defaults)

        # ── default 프로젝트 생성 (없을 때만) ─────────
        proj_result = await session.execute(select(Project).where(Project.id == DEFAULT_PROJECT_ID))
        if not proj_result.scalar_one_or_none():
            session.add(Project(id=DEFAULT_PROJECT_ID, name="default"))

        await session.commit()
