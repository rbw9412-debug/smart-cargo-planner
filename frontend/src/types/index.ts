// SmartCargo 공통 타입 정의
// 백엔드 스키마(schemas.py)와 1:1 대응

/** 프로젝트 */
export interface Project {
  id: string
  name: string
  created_at: string
  updated_at: string
}

/** 화물 품목 (치수: cm, 무게: kg) */
export interface Cargo {
  id: string
  project_id: string
  name: string
  width: number    // 가로 (cm)
  length: number   // 세로 (cm)
  height: number   // 높이 (cm)
  weight: number   // 무게 (kg)
  quantity: number
  rotation: boolean  // 회전 허용 여부
  priority: number   // 우선순위 (높을수록 먼저 배치)
  color: string      // HEX 색상
  created_at: string
  updated_at: string
}

/** 화물 생성/수정 폼 데이터 */
export interface CargoForm {
  name: string
  width: number
  length: number
  height: number
  weight: number
  quantity: number
  rotation: boolean
  priority: number
  color: string
}

/** 컨테이너 (치수: cm, 무게: kg) */
export interface Container {
  id: string
  name: string
  width: number     // 내부 폭
  length: number    // 내부 길이
  height: number    // 내부 높이
  max_weight: number
  created_at: string
}

/** 3D 배치된 화물 단일 항목 */
export interface PlacedItem {
  cargo_id: string
  name: string
  x: number      // 배치 위치 X (cm)
  y: number      // 배치 위치 Y (cm)
  z: number      // 배치 위치 Z (cm)
  width: number
  length: number
  height: number
  color: string
  rotated: boolean
  weight: number
}

/** 미배치 화물 항목 */
export interface UnplacedItem {
  cargo_id: string
  name: string
  reason: 'no_space' | 'weight_limit'
}

/** /calculate 응답 / /result/{project_id} 응답 */
export interface PackingResult {
  id: string
  project_id: string
  container_snapshot: Container
  placed_items: PlacedItem[]
  unplaced_items: UnplacedItem[]
  total_weight: number
  load_ratio: number  // 0.0 ~ 1.0
  cbm: number         // m³
  created_at: string
}

/** /calculate 요청 바디 */
export interface PackRequest {
  project_id: string
  container_id: string
}
