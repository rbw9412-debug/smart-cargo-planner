# PDF 내보내기 서비스
# ReportLab을 사용하여 패킹 결과 리포트를 PDF로 생성한다.
# 포함 내용: 프로젝트 정보, 컨테이너 규격, 통계, 배치 화물 목록, 미배치 화물 목록

from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.enums import TA_CENTER, TA_LEFT
import io
from datetime import datetime


def generate_pdf(project, packing) -> bytes:
    """
    패킹 결과 PDF 생성.

    Args:
        project: Project ORM 객체 (name, created_at 등)
        packing: PackingResult ORM 객체 (container_snapshot, placed_items, ...)

    Returns:
        bytes: PDF 파일 바이트 데이터
    """
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=A4,
        rightMargin=2*cm, leftMargin=2*cm,
        topMargin=2*cm, bottomMargin=2*cm
    )

    styles = getSampleStyleSheet()
    # 커스텀 스타일 정의
    title_style = ParagraphStyle("title", parent=styles["Title"], fontSize=18, spaceAfter=6)
    section_style = ParagraphStyle("section", parent=styles["Heading2"], fontSize=12, spaceBefore=12, spaceAfter=4)
    body_style = styles["Normal"]

    elements = []

    # ── 1. 제목 ──────────────────────────────────────
    elements.append(Paragraph(f"SmartCargo Packing Report", title_style))
    elements.append(Paragraph(f"Project: <b>{project.name}</b>", body_style))
    elements.append(Paragraph(f"Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}", body_style))
    elements.append(Spacer(1, 0.5*cm))

    # ── 2. 컨테이너 규격 ──────────────────────────────
    container = packing.container_snapshot or {}
    elements.append(Paragraph("Container", section_style))
    container_data = [
        ["Name", "Width (cm)", "Length (cm)", "Height (cm)", "Max Weight (kg)"],
        [
            container.get("name", "-"),
            container.get("width", "-"),
            container.get("length", "-"),
            container.get("height", "-"),
            container.get("max_weight", "-"),
        ],
    ]
    elements.append(_make_table(container_data))
    elements.append(Spacer(1, 0.3*cm))

    # ── 3. 패킹 통계 ──────────────────────────────────
    elements.append(Paragraph("Statistics", section_style))
    load_pct = round((packing.load_ratio or 0) * 100, 1)
    stats_data = [
        ["Total Weight (kg)", "CBM (m³)", "Load Ratio", "Placed Items", "Unplaced Items"],
        [
            f"{packing.total_weight:.1f}",
            f"{packing.cbm:.3f}",
            f"{load_pct}%",
            len(packing.placed_items or []),
            len(packing.unplaced_items or []),
        ],
    ]
    elements.append(_make_table(stats_data))
    elements.append(Spacer(1, 0.3*cm))

    # ── 4. 배치된 화물 목록 ───────────────────────────
    elements.append(Paragraph("Placed Items", section_style))
    placed_rows = [["Name", "X", "Y", "Z", "W", "L", "H", "Weight (kg)", "Rotated"]]
    for item in (packing.placed_items or []):
        placed_rows.append([
            item.get("name", "-"),
            round(item.get("x", 0), 1),
            round(item.get("y", 0), 1),
            round(item.get("z", 0), 1),
            round(item.get("width", 0), 1),
            round(item.get("length", 0), 1),
            round(item.get("height", 0), 1),
            round(item.get("weight", 0), 1),
            "Yes" if item.get("rotated") else "No",
        ])
    if len(placed_rows) > 1:
        elements.append(_make_table(placed_rows))
    else:
        elements.append(Paragraph("No placed items.", body_style))
    elements.append(Spacer(1, 0.3*cm))

    # ── 5. 미배치 화물 목록 ───────────────────────────
    elements.append(Paragraph("Unplaced Items", section_style))
    unplaced_rows = [["Name", "Reason"]]
    for item in (packing.unplaced_items or []):
        unplaced_rows.append([
            item.get("name", "-"),
            item.get("reason", "-"),
        ])
    if len(unplaced_rows) > 1:
        elements.append(_make_table(unplaced_rows))
    else:
        elements.append(Paragraph("All items placed successfully.", body_style))

    doc.build(elements)
    return buf.getvalue()


def _make_table(data: list) -> Table:
    """헤더 행이 강조된 테이블 생성 헬퍼"""
    table = Table(data, repeatRows=1)
    table.setStyle(TableStyle([
        # 헤더 배경색
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1a1a2e")),
        ("TEXTCOLOR",  (0, 0), (-1, 0), colors.white),
        ("FONTNAME",   (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE",   (0, 0), (-1, 0), 9),
        # 데이터 행 스타일
        ("FONTSIZE",   (0, 1), (-1, -1), 8),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f5f5f5")]),
        # 테두리
        ("GRID",       (0, 0), (-1, -1), 0.5, colors.grey),
        ("ALIGN",      (0, 0), (-1, -1), "CENTER"),
        ("VALIGN",     (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    return table
