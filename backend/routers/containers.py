# 컨테이너 관리 라우터
# 표준 해운 컨테이너 규격 조회 및 커스텀 컨테이너 생성을 지원한다.
# 앱 시작 시 20ft/40ft/40ft HC 기본 컨테이너가 자동 시딩된다.

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from database import get_db
from models import Container
from schemas import ContainerCreate, ContainerResponse
from typing import List
import uuid

router = APIRouter()


@router.get("", response_model=List[ContainerResponse])
async def list_containers(db: AsyncSession = Depends(get_db)):
    """컨테이너 전체 목록 조회 (생성순 정렬)"""
    result = await db.execute(select(Container).order_by(Container.created_at))
    return result.scalars().all()


@router.post("", response_model=ContainerResponse)
async def create_container(body: ContainerCreate, db: AsyncSession = Depends(get_db)):
    """커스텀 컨테이너 추가"""
    container = Container(**body.model_dump())
    db.add(container)
    await db.commit()
    await db.refresh(container)
    return container


@router.delete("/{container_id}")
async def delete_container(container_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    """컨테이너 삭제 (기본 컨테이너도 삭제 가능)"""
    result = await db.execute(select(Container).where(Container.id == container_id))
    container = result.scalar_one_or_none()
    if not container:
        raise HTTPException(status_code=404, detail="Container not found")
    await db.delete(container)
    await db.commit()
    return {"ok": True}
