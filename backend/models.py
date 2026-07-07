# SmartCargo 데이터베이스 모델 정의
# SQLAlchemy ORM을 사용하여 PostgreSQL 테이블 구조를 정의한다.

from sqlalchemy import Column, String, Float, Boolean, Integer, DateTime, ForeignKey, JSON
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from database import Base
import uuid
from datetime import datetime


class Project(Base):
    """
    프로젝트 테이블: 화물 패킹 작업의 최상위 단위.
    하나의 프로젝트에 여러 cargo 항목과 packing_results가 속한다.
    """
    __tablename__ = "projects"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String, nullable=False)                              # 프로젝트 이름
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # cascade: 프로젝트 삭제 시 연관된 cargo, packing_results 자동 삭제
    cargo = relationship("Cargo", back_populates="project", cascade="all, delete-orphan")
    packing_results = relationship("PackingResult", back_populates="project", cascade="all, delete-orphan")


class Cargo(Base):
    """
    화물 테이블: 하나의 화물 품목 정의.
    quantity 필드로 동일 품목의 복수 개를 표현한다.
    치수 단위: cm, 무게 단위: kg
    """
    __tablename__ = "cargo"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False)
    name = Column(String, nullable=False)                              # 화물 품목명
    width = Column(Float, nullable=False)                             # 가로 (cm)
    length = Column(Float, nullable=False)                            # 세로 (cm)
    height = Column(Float, nullable=False)                            # 높이 (cm)
    weight = Column(Float, nullable=False)                            # 무게 (kg)
    quantity = Column(Integer, default=1)                             # 수량
    rotation = Column(Boolean, default=True)                          # 회전 허용 여부
    priority = Column(Integer, default=1)                             # 우선순위 (높을수록 먼저 적재)
    color = Column(String, default="#4A90E2")                         # 3D 뷰어 표시 색상 (HEX)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    project = relationship("Project", back_populates="cargo")


class Container(Base):
    """
    컨테이너 테이블: 화물을 담을 컨테이너 규격.
    앱 시작 시 표준 해운 컨테이너(20ft, 40ft, 40ft HC) 데이터가 자동 시딩된다.
    치수 단위: cm, 무게 단위: kg
    """
    __tablename__ = "containers"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String, nullable=False)           # 컨테이너 이름 (예: "20ft")
    width = Column(Float, nullable=False)           # 내부 폭 (cm)
    length = Column(Float, nullable=False)          # 내부 길이 (cm)
    height = Column(Float, nullable=False)          # 내부 높이 (cm)
    max_weight = Column(Float, nullable=False)      # 최대 적재 중량 (kg)
    created_at = Column(DateTime, default=datetime.utcnow)


class PackingResult(Base):
    """
    패킹 결과 테이블: /calculate 호출 시 생성되는 3D 배치 결과.
    placed_items: 배치 성공한 화물 목록 (위치·회전 정보 포함)
    unplaced_items: 공간 또는 중량 초과로 배치 실패한 화물 목록
    load_ratio: 컨테이너 부피 대비 적재 부피 비율 (0~1)
    cbm: 적재된 화물의 총 부피 (m³)
    """
    __tablename__ = "packing_results"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False)
    container_snapshot = Column(JSON)   # 패킹 시점의 컨테이너 정보 스냅샷
    placed_items = Column(JSON)         # 배치된 화물 목록 (x, y, z, w, l, h, color 등)
    unplaced_items = Column(JSON)       # 미배치 화물 목록 (이유 포함)
    total_weight = Column(Float)        # 총 적재 중량 (kg)
    load_ratio = Column(Float)          # 적재율 (0.0 ~ 1.0)
    cbm = Column(Float)                 # 적재 부피 (m³)
    created_at = Column(DateTime, default=datetime.utcnow)

    project = relationship("Project", back_populates="packing_results")
