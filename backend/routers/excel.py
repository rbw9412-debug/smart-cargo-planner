# Excel 업로드/템플릿 다운로드 라우터
# GET /excel/template: 빈 화물 입력 템플릿 xlsx 다운로드
# POST /excel/upload: 작성된 xlsx를 파싱하여 화물 데이터 일괄 등록

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from database import get_db
from models import Cargo
from schemas import CargoResponse
import openpyxl
from openpyxl import Workbook
import io
import uuid
from typing import List

router = APIRouter()

# Excel 컬럼 헤더 순서 (업로드 파일도 이 순서를 따라야 함)
HEADERS = ["Name", "Width(cm)", "Length(cm)", "Height(cm)", "Weight(kg)", "Quantity", "Rotation", "Priority", "Color"]


@router.get("/template")
async def download_template():
    """
    화물 입력 템플릿 xlsx 파일 다운로드.
    사용자가 이 파일에 화물 정보를 채워 /upload로 업로드한다.
    """
    wb = Workbook()
    ws = wb.active
    ws.title = "Cargo"

    # 헤더 행 추가
    ws.append(HEADERS)

    # 샘플 데이터 2행 추가
    ws.append(["Box A", 50, 50, 50, 10, 1, "TRUE", 1, "#4A90E2"])
    ws.append(["Box B", 30, 80, 40, 5,  2, "TRUE", 2, "#E24A4A"])

    # 열 너비 자동 조정
    for col in ws.columns:
        ws.column_dimensions[col[0].column_letter].width = 14

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=cargo_template.xlsx"},
    )


@router.post("/upload", response_model=List[CargoResponse])
async def upload_excel(
    project_id: uuid.UUID = Query(...),   # 화물을 추가할 프로젝트 ID (쿼리 파라미터)
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
):
    """
    xlsx 파일을 파싱하여 지정한 프로젝트에 화물 데이터를 일괄 등록.
    헤더 행(1행)은 건너뛰고 2행부터 읽는다.
    """
    if not file.filename.endswith((".xlsx", ".xls")):
        raise HTTPException(status_code=400, detail="Only Excel files allowed")

    contents = await file.read()
    wb = openpyxl.load_workbook(io.BytesIO(contents))
    ws = wb.active

    created = []
    for row in ws.iter_rows(min_row=2, values_only=True):
        # 첫 번째 컬럼(이름)이 비어있으면 건너뜀
        if not row[0]:
            continue

        name, width, length, height, weight = row[0], row[1], row[2], row[3], row[4]
        quantity   = int(row[5] or 1)
        # "TRUE", "1", "YES" 문자열을 True로 파싱
        rotation   = str(row[6]).upper() in ("TRUE", "1", "YES") if row[6] is not None else True
        priority   = int(row[7] or 1)
        color      = str(row[8]) if row[8] else "#4A90E2"

        cargo = Cargo(
            project_id=project_id,
            name=str(name),
            width=float(width),
            length=float(length),
            height=float(height),
            weight=float(weight),
            quantity=quantity,
            rotation=rotation,
            priority=priority,
            color=color,
        )
        db.add(cargo)
        created.append(cargo)

    await db.commit()
    # 각 객체에 DB 할당 ID를 반영하기 위해 refresh 필요
    for c in created:
        await db.refresh(c)
    return created
