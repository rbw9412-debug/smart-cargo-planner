# SmartCargo Pydantic 스키마
# 백엔드 요청/응답 직렬화 및 유효성 검사

from pydantic import BaseModel
from uuid import UUID
from datetime import datetime
from typing import List, Any


# ─────────────────────────────────────────
# Project (내부용 — UI에 노출하지 않음)
# ─────────────────────────────────────────

class ProjectBase(BaseModel):
    name: str

class ProjectCreate(ProjectBase):
    pass

class ProjectUpdate(ProjectBase):
    pass

class ProjectResponse(ProjectBase):
    id: UUID
    created_at: datetime
    updated_at: datetime
    model_config = {"from_attributes": True}


# ─────────────────────────────────────────
# Cargo (박스 종류)
# ─────────────────────────────────────────

class CargoBase(BaseModel):
    name: str
    width: float       # 가로 (cm)
    length: float      # 세로 (cm)
    height: float      # 높이 (cm)
    weight: float      # 무게 (kg)
    quantity: int = 1  # 기본 수량 (UI에서 계산 시 오버라이드 가능)
    rotation: bool = True
    priority: int = 1
    color: str = "#4A90E2"

class CargoCreate(CargoBase):
    project_id: UUID

class CargoUpdate(CargoBase):
    pass

class CargoResponse(CargoBase):
    id: UUID
    project_id: UUID
    created_at: datetime
    updated_at: datetime
    model_config = {"from_attributes": True}


# ─────────────────────────────────────────
# Container
# ─────────────────────────────────────────

class ContainerBase(BaseModel):
    name: str
    width: float
    length: float
    height: float
    max_weight: float

class ContainerCreate(ContainerBase):
    pass

class ContainerResponse(ContainerBase):
    id: UUID
    created_at: datetime
    model_config = {"from_attributes": True}


# ─────────────────────────────────────────
# Packing — 새 방식: items 배열로 수량 직접 지정
# ─────────────────────────────────────────

class PackItemRequest(BaseModel):
    """계산 요청의 단일 박스 항목: 저장된 cargo_id + UI에서 입력한 수량"""
    cargo_id: UUID
    quantity: int   # 이번 계산에 사용할 수량 (저장된 값 무시)

class PackRequest(BaseModel):
    """POST /calculate 요청 바디"""
    container_id: UUID
    items: List[PackItemRequest]  # 각 박스 종류별 수량 지정

class PackingResultResponse(BaseModel):
    """패킹 결과 응답"""
    id: UUID
    project_id: UUID
    container_snapshot: Any
    placed_items: List[Any]
    unplaced_items: List[Any]
    total_weight: float
    load_ratio: float   # 0.0 ~ 1.0
    cbm: float          # m³
    created_at: datetime
    model_config = {"from_attributes": True}
