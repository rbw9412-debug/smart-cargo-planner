# 패킹 계산 라우터 (리디자인)
# POST /calculate: 박스 ID + 수량 배열을 받아 3D 배치 계산
# GET  /result/latest: 최신 패킹 결과 조회
# GET  /export/pdf: PDF 리포트 다운로드

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from database import get_db, DEFAULT_PROJECT_ID
from models import Cargo, Container, PackingResult, Project
from schemas import PackRequest, PackingResultResponse
from services.packing_service import pack_cargo
from services.export_service import generate_pdf
import io

router = APIRouter()


@router.post("/calculate", response_model=PackingResultResponse)
async def calculate(body: PackRequest, db: AsyncSession = Depends(get_db)):
    """
    박스 종류별 수량을 받아 선택한 컨테이너에 3D 배치 계산.
    items: [{cargo_id, quantity}] — UI에서 입력한 수량이 저장값보다 우선
    """
    # 수량이 0보다 큰 항목만 처리
    valid_items = [i for i in body.items if i.quantity > 0]
    if not valid_items:
        raise HTTPException(status_code=400, detail="수량이 0보다 큰 박스를 선택하세요.")

    # 요청된 cargo_id 목록으로 DB 조회
    cargo_ids = [item.cargo_id for item in valid_items]
    cargo_result = await db.execute(select(Cargo).where(Cargo.id.in_(cargo_ids)))
    cargo_map = {c.id: c for c in cargo_result.scalars().all()}

    # 컨테이너 조회
    container_result = await db.execute(select(Container).where(Container.id == body.container_id))
    container = container_result.scalar_one_or_none()
    if not container:
        raise HTTPException(status_code=404, detail="Container not found")

    # 알고리즘에 전달할 형태로 변환 (저장된 quantity 대신 UI 입력 quantity 사용)
    items = []
    for req in valid_items:
        c = cargo_map.get(req.cargo_id)
        if not c:
            continue
        items.append({
            "id": str(c.id),
            "name": c.name,
            "width": c.width,
            "length": c.length,
            "height": c.height,
            "weight": c.weight,
            "quantity": req.quantity,   # UI에서 입력한 수량
            "rotation": c.rotation,
            "priority": c.priority,
            "color": c.color,
        })

    if not items:
        raise HTTPException(status_code=400, detail="유효한 박스 정보가 없습니다.")

    # 3D Bin Packing 실행
    placed, unplaced, total_weight, load_ratio, cbm = pack_cargo(
        items, container.width, container.length, container.height, container.max_weight
    )

    # 컨테이너 스냅샷 (계산 당시 규격 보존)
    container_snapshot = {
        "id": str(container.id),
        "name": container.name,
        "width": container.width,
        "length": container.length,
        "height": container.height,
        "max_weight": container.max_weight,
    }

    # 결과 저장 (default 프로젝트에 귀속)
    result = PackingResult(
        project_id=DEFAULT_PROJECT_ID,
        container_snapshot=container_snapshot,
        placed_items=placed,
        unplaced_items=unplaced,
        total_weight=total_weight,
        load_ratio=load_ratio,
        cbm=cbm,
    )
    db.add(result)
    await db.commit()
    await db.refresh(result)
    return result


@router.get("/result/latest", response_model=PackingResultResponse)
async def get_latest_result(db: AsyncSession = Depends(get_db)):
    """가장 최근 패킹 결과 조회"""
    result = await db.execute(
        select(PackingResult)
        .where(PackingResult.project_id == DEFAULT_PROJECT_ID)
        .order_by(PackingResult.created_at.desc())
    )
    packing = result.scalar_one_or_none()
    if not packing:
        raise HTTPException(status_code=404, detail="No packing result found")
    return packing


@router.get("/export/pdf")
async def export_pdf(db: AsyncSession = Depends(get_db)):
    """최신 패킹 결과를 PDF로 다운로드"""
    project_result = await db.execute(select(Project).where(Project.id == DEFAULT_PROJECT_ID))
    project = project_result.scalar_one_or_none()

    packing_result = await db.execute(
        select(PackingResult)
        .where(PackingResult.project_id == DEFAULT_PROJECT_ID)
        .order_by(PackingResult.created_at.desc())
    )
    packing = packing_result.scalar_one_or_none()
    if not packing:
        raise HTTPException(status_code=404, detail="No packing result found")

    pdf_bytes = generate_pdf(project, packing)
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=smartcargo_packing.pdf"},
    )
