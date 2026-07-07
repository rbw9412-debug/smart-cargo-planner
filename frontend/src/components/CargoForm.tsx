// 화물 입력 폼 컴포넌트
// - 화물의 모든 속성(이름, 치수, 무게, 수량, 회전, 우선순위, 색상)을 입력
// - 제출 시 POST /cargo 호출, 성공 후 부모에게 갱신 신호 전달

import { useState } from 'react'
import type { CargoForm as CargoFormType } from '../types'
import { createCargo } from '../services/api'

interface Props {
  projectId: string
  onSaved: () => void  // 화물 저장 완료 시 목록 새로고침 트리거
}

// 폼 초기값
const INITIAL: CargoFormType = {
  name: '',
  width: 0,
  length: 0,
  height: 0,
  weight: 0,
  quantity: 1,
  rotation: true,
  priority: 1,
  color: '#4A90E2',
}

export default function CargoForm({ projectId, onSaved }: Props) {
  const [form, setForm] = useState<CargoFormType>(INITIAL)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  /** 필드 값 변경 핸들러 (name으로 필드 식별) */
  const set = (key: keyof CargoFormType, value: string | number | boolean) =>
    setForm((f) => ({ ...f, [key]: value }))

  const handleSubmit = async () => {
    if (!form.name.trim()) { setError('이름을 입력하세요.'); return }
    if (form.width <= 0 || form.length <= 0 || form.height <= 0) { setError('치수는 0보다 커야 합니다.'); return }
    if (form.weight <= 0) { setError('무게는 0보다 커야 합니다.'); return }
    setError('')
    setLoading(true)
    try {
      await createCargo(projectId, form)
      setForm(INITIAL)  // 폼 초기화
      onSaved()
    } catch {
      setError('저장 중 오류가 발생했습니다.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="panel-section">
      <h3>Cargo Form</h3>

      <div className="form-grid">
        {/* 화물 이름 */}
        <div className="form-group form-full">
          <label>이름</label>
          <input
            type="text"
            placeholder="예: 냉장고"
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
          />
        </div>

        {/* 치수 입력 (가로/세로/높이) */}
        <div className="form-group">
          <label>가로 (cm)</label>
          <input type="number" min={0} value={form.width || ''} onChange={(e) => set('width', +e.target.value)} />
        </div>
        <div className="form-group">
          <label>세로 (cm)</label>
          <input type="number" min={0} value={form.length || ''} onChange={(e) => set('length', +e.target.value)} />
        </div>
        <div className="form-group">
          <label>높이 (cm)</label>
          <input type="number" min={0} value={form.height || ''} onChange={(e) => set('height', +e.target.value)} />
        </div>
        <div className="form-group">
          <label>무게 (kg)</label>
          <input type="number" min={0} value={form.weight || ''} onChange={(e) => set('weight', +e.target.value)} />
        </div>

        {/* 수량 */}
        <div className="form-group">
          <label>수량</label>
          <input type="number" min={1} value={form.quantity} onChange={(e) => set('quantity', +e.target.value)} />
        </div>

        {/* 우선순위: 1(낮음) ~ 5(높음) */}
        <div className="form-group">
          <label>우선순위 (1~5)</label>
          <input
            type="number"
            min={1} max={5}
            value={form.priority}
            onChange={(e) => set('priority', Math.min(5, Math.max(1, +e.target.value)))}
          />
        </div>

        {/* 색상 선택 */}
        <div className="form-group">
          <label>색상</label>
          <input type="color" value={form.color} onChange={(e) => set('color', e.target.value)} />
        </div>

        {/* 회전 허용 체크박스 */}
        <div className="form-group" style={{ justifyContent: 'flex-end', paddingBottom: 4 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={form.rotation}
              onChange={(e) => set('rotation', e.target.checked)}
              style={{ width: 'auto' }}
            />
            회전 허용
          </label>
        </div>
      </div>

      {/* 오류 메시지 */}
      {error && <p style={{ fontSize: 12, color: '#e24a4a', margin: '6px 0' }}>{error}</p>}

      {/* 제출 버튼 */}
      <button
        className="btn-primary"
        onClick={handleSubmit}
        disabled={loading}
        style={{ width: '100%', marginTop: 8 }}
      >
        {loading ? <><span className="spinner" />추가 중</> : '+ 화물 추가'}
      </button>
    </div>
  )
}
