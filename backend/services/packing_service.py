# 3D Bin Packing — Gravity-Based Extreme Points + Smart Rotation 알고리즘
#
# ─── 핵심 개념 ───────────────────────────────────────────────────────
#
#  1. 중력 시뮬레이션 (Gravity)
#     각 (x, y) 후보 위치에서, 그 XY 발자국을 가진 박스들의 최고 상단값을
#     z로 사용 → 박스가 자연스럽게 내려앉음.
#
#  2. Extreme Point 후보 생성
#     배치된 각 박스의 x시작·x끝·y시작·y끝 모두를 후보로 사용
#     (기존: 끝 경계만 → 개선: 시작+끝 경계 → 더 촘촘한 탐색)
#
#  3. Smart Rotation (핵심 개선)
#     기존 알고리즘은 z+h 최소화가 1순위 → 항상 눕힌 방향(h 최소)만 선택.
#     실제로는 위 공간이 비좁을 때 세워야 빈공간 없이 채울 수 있음.
#
#     "빡빡한 적합(Tight Fit)" 판정:
#       (컨테이너 높이 - 현재 z) < 1.5 × 이 방향의 h
#       → 남은 공간이 박스 1.5개 미만 → 세우는 게 낫다고 판정
#
#     우선순위:
#       - Tight Fit 방향 있으면: 낭비 최소(waste = remaining - h) → 세우기
#       - 없으면: h 최소(가장 납작) → 안정적인 층 쌓기
#
#     결과: 아래 층은 눕혀서 안정 기초, 위 빈공간은 세워서 꽉 채움
#           실제 작업자의 "4단 눕히고 마지막 층 세우기" 패턴이 자연히 나옴.
#
#  4. 지지면 비율(Support Ratio)
#     박스 바닥면의 50% 이상이 지지되어야 배치 가능 (현실적 제약)
#
# 좌표계: x=가로(width), y=깊이(length), z=높이(height)  단위: cm
#
# 배치 정렬: priority 내림차순 → 부피 내림차순
# 점수 함수: (z+h, y+l, x+w, -sup)

from typing import List, Dict, Any, Tuple, Optional


def _get_rotations(w: float, l: float, h: float) -> List[Tuple[float, float, float]]:
    """6가지 회전 경우의 수를 중복 없이 반환."""
    return list({
        (w, l, h), (w, h, l),
        (l, w, h), (l, h, w),
        (h, w, l), (h, l, w),
    })


def _resting_z(x: float, y: float, w: float, l: float, placed: List[Dict]) -> float:
    """
    (x, y) 위치에 (w × l) 발자국 박스를 놓을 때 중력으로 내려앉는 z 계산.
    XY 발자국이 겹치는 박스들의 상단 최댓값 반환. 없으면 0 (바닥).
    """
    z = 0.0
    for p in placed:
        if (p["x"] < x + w and p["x"] + p["width"]  > x and
                p["y"] < y + l and p["y"] + p["length"] > y):
            z = max(z, p["z"] + p["height"])
    return z


def _support_ratio(x: float, y: float, w: float, l: float, z: float,
                   placed: List[Dict]) -> float:
    """
    z 높이의 바닥면 지지 비율(0.0~1.0).
    z == 0 이면 컨테이너 바닥이 100% 지지.
    z > 0 이면 아래 박스 상단과 맞닿는 면적 비율.
    """
    if z == 0.0:
        return 1.0
    supported = 0.0
    for p in placed:
        if abs(p["z"] + p["height"] - z) < 0.5:
            ox = min(x + w, p["x"] + p["width"])  - max(x, p["x"])
            oy = min(y + l, p["y"] + p["length"]) - max(y, p["y"])
            if ox > 0 and oy > 0:
                supported += ox * oy
    return supported / (w * l)


def _candidate_positions(
    placed: List[Dict],
    container_w: float,
    container_l: float,
) -> Tuple[List[float], List[float]]:
    """
    Extreme Point 기반 XY 후보 위치 생성.
    각 박스의 x시작, x끝, y시작, y끝을 모두 후보로 포함.
    """
    xs: set = {0.0}
    ys: set = {0.0}
    for p in placed:
        if 0 < p["x"] < container_w:
            xs.add(p["x"])
        if p["x"] + p["width"] < container_w:
            xs.add(p["x"] + p["width"])
        if 0 < p["y"] < container_l:
            ys.add(p["y"])
        if p["y"] + p["length"] < container_l:
            ys.add(p["y"] + p["length"])
    return sorted(xs), sorted(ys)


# 최소 지지 비율 (50% 미만 → 스킵)
_MIN_SUPPORT = 0.50

# Tight Fit 계수: 남은 높이가 박스 h의 이 배수 미만이면 세우기 우선
_TIGHT_FIT_RATIO = 1.5


def _contact_area(
    x: float, y: float, z: float,
    w: float, l: float, h: float,
    container_w: float, container_l: float, container_h: float,
    placed: List[Dict],
) -> float:
    """
    박스 6면 중 다른 박스 또는 컨테이너 벽과 맞닿는 면적 합계.
    값이 클수록 빈틈 없이 박힌 위치 → 높은 점수 부여.

    점수 계산에 -contact_area 를 넣어 공간 낭비를 최소화.
    """
    eps = 0.5
    area = 0.0

    def yz_ok(p: Dict) -> bool:
        return (p["y"] < y + l - eps and p["y"] + p["length"] > y + eps and
                p["z"] < z + h - eps and p["z"] + p["height"] > z + eps)

    def xz_ok(p: Dict) -> bool:
        return (p["x"] < x + w - eps and p["x"] + p["width"] > x + eps and
                p["z"] < z + h - eps and p["z"] + p["height"] > z + eps)

    def xy_ok(p: Dict) -> bool:
        return (p["x"] < x + w - eps and p["x"] + p["width"] > x + eps and
                p["y"] < y + l - eps and p["y"] + p["length"] > y + eps)

    # 좌면 (면적 = l × h)
    if x < eps or any(abs(p["x"] + p["width"] - x) < eps and yz_ok(p) for p in placed):
        area += l * h
    # 우면
    if x + w > container_w - eps or any(abs(p["x"] - (x + w)) < eps and yz_ok(p) for p in placed):
        area += l * h
    # 전면 (y=0 쪽)
    if y < eps or any(abs(p["y"] + p["length"] - y) < eps and xz_ok(p) for p in placed):
        area += w * h
    # 후면
    if y + l > container_l - eps or any(abs(p["y"] - (y + l)) < eps and xz_ok(p) for p in placed):
        area += w * h
    # 상면
    if z + h > container_h - eps or any(abs(p["z"] - (z + h)) < eps and xy_ok(p) for p in placed):
        area += w * l

    return area


def _best_rotation(
    valid_rots: List[Tuple[float, float, float, float, float]],
    container_h: float,
) -> Tuple[float, float, float, float, float]:
    """
    한 위치에서 유효한 회전들 중 최적 방향 선택.

    Args:
        valid_rots: [(z, w, l, h, sup), ...]
        container_h: 컨테이너 내부 높이

    Returns:
        (z, w, l, h, sup) 최적 회전

    Logic:
        - 같은 바닥 높이(z)의 후보 중에서:
          1. "Tight Fit" 방향 있으면 → 낭비 최소(세우기)
          2. 없으면 → h 최소(눕히기, 안정적 층 쌓기)
    """
    min_z = min(r[0] for r in valid_rots)
    # 같은 바닥 높이 (0.5cm 오차 허용)
    at_floor = [r for r in valid_rots if r[0] <= min_z + 0.5]

    # Tight Fit: 남은 공간 < h × TIGHT_FIT_RATIO → 세우는 게 효율적
    tight = [
        r for r in at_floor
        if (container_h - r[0]) < _TIGHT_FIT_RATIO * r[3]
    ]

    if tight:
        # 낭비 최소(remaining - h 최소) → 가장 꽉 차는 방향
        return min(tight, key=lambda r: ((container_h - r[0] - r[3]), -r[4]))
    else:
        # 표준: h 최소(눕히기) → 안정적 층 기초
        return min(at_floor, key=lambda r: (r[3], -r[4]))


def pack_cargo(
    cargo_items: List[Dict[str, Any]],
    container_w: float,
    container_l: float,
    container_h: float,
    max_weight: float,
) -> Tuple[List, List, float, float, float]:
    """
    Gravity-Based Extreme Points + Smart Rotation 3D Bin Packing.

    실제 작업자 패턴 재현:
      - 아래 층: 박스를 눕혀서 안정적인 기초 형성
      - 위 빈공간: 남은 높이에 맞게 세워서 낭비 없이 채우기

    Args:
        cargo_items: 박스 목록 (id, name, width, length, height, weight,
                     quantity, rotation, priority, color)
        container_w/l/h: 컨테이너 내부 치수 (cm)
        max_weight: 최대 적재 중량 (kg)

    Returns:
        (placed, unplaced, total_weight, load_ratio, cbm)
    """

    # 1. quantity 펼치기
    expanded: List[Dict] = []
    for item in cargo_items:
        for _ in range(item["quantity"]):
            expanded.append(dict(item))

    # 2. priority 내림차순 → 부피 내림차순
    expanded.sort(key=lambda x: (
        -x["priority"],
        -(x["width"] * x["length"] * x["height"])
    ))

    placed:  List[Dict] = []
    unplaced: List[Dict] = []
    total_weight = 0.0

    for item in expanded:

        # 중량 초과 즉시 미배치
        if total_weight + item["weight"] > max_weight:
            unplaced.append({
                "cargo_id": item["id"],
                "name":     item["name"],
                "reason":   "weight_limit",
            })
            continue

        rotations = (
            _get_rotations(item["width"], item["length"], item["height"])
            if item["rotation"]
            else [(item["width"], item["length"], item["height"])]
        )

        xs, ys = _candidate_positions(placed, container_w, container_l)

        best_score: Optional[Tuple] = None
        best_pos:   Optional[Tuple] = None
        best_rot:   Optional[Tuple] = None

        for y in ys:
            for x in xs:
                # 이 (x, y)에서 유효한 모든 회전 수집
                valid_rots: List[Tuple[float, float, float, float, float]] = []

                for w, l, h in rotations:
                    if x + w > container_w or y + l > container_l:
                        continue
                    z = _resting_z(x, y, w, l, placed)
                    if z + h > container_h:
                        continue
                    sup = _support_ratio(x, y, w, l, z, placed)
                    if sup < _MIN_SUPPORT:
                        continue
                    valid_rots.append((z, w, l, h, sup))

                if not valid_rots:
                    continue

                # Smart Rotation: 상황에 맞는 최적 방향 선택
                z_r, w_r, l_r, h_r, sup_r = _best_rotation(valid_rots, container_h)

                # 접촉 면적: 다른 박스/벽과 맞닿는 면적 → 클수록 빈틈 없이 채워진 위치
                contact = _contact_area(
                    x, y, z_r, w_r, l_r, h_r,
                    container_w, container_l, container_h,
                    placed,
                )

                # 전역 위치 점수:
                #   1순위: z+h 최소 (낮게 쌓기)
                #   2순위: -contact 최소 = 접촉면 최대 (빈틈 먼저 채우기)
                #   3순위: y+l 최소 (앞줄 먼저)
                #   4순위: x+w 최소 (왼쪽 먼저)
                #   5순위: -sup 최소 (지지율 높은 곳)
                score = (z_r + h_r, -contact, y + l_r, x + w_r, -sup_r)

                if best_score is None or score < best_score:
                    best_score = score
                    best_pos   = (x, y, z_r)
                    best_rot   = (w_r, l_r, h_r)

        if best_pos is not None:
            x, y, z         = best_pos
            w, l, h         = best_rot  # type: ignore[misc]
            orig_w, orig_l, orig_h = item["width"], item["length"], item["height"]

            placed.append({
                "cargo_id": item["id"],
                "name":     item["name"],
                "x": x, "y": y, "z": z,
                "width": w, "length": l, "height": h,
                "color":    item["color"],
                "rotated": not (
                    (w == orig_w and l == orig_l and h == orig_h) or
                    (w == orig_l and l == orig_w and h == orig_h)
                ),
                "weight": item["weight"],
            })
            total_weight += item["weight"]
        else:
            unplaced.append({
                "cargo_id": item["id"],
                "name":     item["name"],
                "reason":   "no_space",
            })

    # 통계 계산
    container_vol = container_w * container_l * container_h
    placed_vol    = sum(p["width"] * p["length"] * p["height"] for p in placed)
    load_ratio    = placed_vol / container_vol if container_vol > 0 else 0.0
    cbm           = placed_vol / 1_000_000.0

    return placed, unplaced, total_weight, load_ratio, cbm
