# 화물(박스 종류) CRUD 라우터
# 박스 종류는 항상 DEFAULT_PROJECT_ID에 속한다.
# project_id 파라미터 없이도 동작하도록 수정 — 항상 default 프로젝트 사용

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from database import get_db, DEFAULT_PROJECT_ID
from models import Cargo
from schemas import CargoCreate, CargoUpdate, CargoResponse
from typing import List
import uuid

router = APIRouter()


@router.get("", response_model=List[CargoResponse])
async def list_cargo(db: AsyncSession = Depends(get_db)):
    """박스 종류 전체 목록 조회 (우선순위 내림차순)"""
    result = await db.execute(
        select(Cargo)
        .where(Cargo.project_id == DEFAULT_PROJECT_ID)
        .order_by(Cargo.priority.desc(), Cargo.created_at)
    )
    return result.scalars().all()


@router.post("", response_model=CargoResponse)
async def create_cargo(body: CargoCreate, db: AsyncSession = Depends(get_db)):
    """새 박스 종류 추가 (project_id는 항상 default로 덮어씀)"""
    data = body.model_dump()
    data["project_id"] = DEFAULT_PROJECT_ID  # 사용자 입력값 무시하고 강제 설정
    cargo = Cargo(**data)
    db.add(cargo)
    await db.commit()
    await db.refresh(cargo)
    return cargo


@router.put("/{cargo_id}", response_model=CargoResponse)
async def update_cargo(cargo_id: uuid.UUID, body: CargoUpdate, db: AsyncSession = Depends(get_db)):
    """박스 종류 정보 수정"""
    result = await db.execute(select(Cargo).where(Cargo.id == cargo_id))
    cargo = result.scalar_one_or_none()
    if not cargo:
        raise HTTPException(status_code=404, detail="Cargo not found")
    for k, v in body.model_dump().items():
        setattr(cargo, k, v)
    await db.commit()
    await db.refresh(cargo)
    return cargo


@router.delete("/{cargo_id}")
async def delete_cargo(cargo_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    """박스 종류 삭제"""
    result = await db.execute(select(Cargo).where(Cargo.id == cargo_id))
    cargo = result.scalar_one_or_none()
    if not cargo:
        raise HTTPException(status_code=404, detail="Cargo not found")
    await db.delete(cargo)
    await db.commit()
    return {"ok": True}
