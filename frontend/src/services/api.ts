// API 서비스 레이어
// axios 인스턴스를 공유하고, 백엔드 엔드포인트별 함수를 제공한다.
// vite.config.ts 프록시: /api/* → http://localhost:8000/*

import axios from 'axios'
import type { Cargo, CargoForm, Container, PackingResult } from '../types'

const api = axios.create({ baseURL: '/api' })

// ─────────────────────────────────────────
// 박스 종류 (Cargo) API
// ─────────────────────────────────────────

/** 전체 박스 종류 목록 조회 */
export const getBoxTypes = () =>
  api.get<Cargo[]>('/cargo').then((r) => r.data)

/** 새 박스 종류 추가 (project_id는 백엔드에서 default로 설정) */
export const createBoxType = (form: CargoForm) =>
  api.post<Cargo>('/cargo', { ...form, project_id: '00000000-0000-0000-0000-000000000001' }).then((r) => r.data)

/** 박스 종류 수정 */
export const updateBoxType = (id: string, form: CargoForm) =>
  api.put<Cargo>(`/cargo/${id}`, form).then((r) => r.data)

/** 박스 종류 삭제 */
export const deleteBoxType = (id: string) =>
  api.delete(`/cargo/${id}`).then((r) => r.data)

// ─────────────────────────────────────────
// 컨테이너 API
// ─────────────────────────────────────────

/** 컨테이너 목록 조회 */
export const getContainers = () =>
  api.get<Container[]>('/containers').then((r) => r.data)

// ─────────────────────────────────────────
// 패킹 계산 API
// ─────────────────────────────────────────

/** 박스별 수량을 직접 지정하여 패킹 계산 */
export const calculate = (req: {
  container_id: string
  items: { cargo_id: string; quantity: number }[]
}) => api.post<PackingResult>('/calculate', req).then((r) => r.data)

/** PDF 다운로드 URL */
export const getPdfUrl = () => `/api/export/pdf`

// ─────────────────────────────────────────
// Excel API
// ─────────────────────────────────────────

/** 템플릿 다운로드 URL */
export const getTemplateUrl = () => `/api/excel/template`

/** xlsx 업로드로 박스 종류 일괄 등록 */
export const uploadExcel = (file: File) => {
  const form = new FormData()
  form.append('file', file)
  // project_id는 default 프로젝트 ID 고정
  return api
    .post<Cargo[]>(`/excel/upload?project_id=00000000-0000-0000-0000-000000000001`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    .then((r) => r.data)
}
