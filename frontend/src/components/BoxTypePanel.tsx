// 박스 종류 관리 + 수량 입력 패널
// - 저장된 박스 종류 목록 표시 (색상, 치수, 무게)
// - 각 박스마다 수량 입력 (이번 계산에 사용할 수량)
// - 박스 추가 / 수정 / 삭제
// - Excel 업로드

import { useState, useEffect } from 'react'
import type { Cargo, CargoForm } from '../types'
import { getBoxTypes, createBoxType, updateBoxType, deleteBoxType, getTemplateUrl, uploadExcel } from '../services/api'

// 빈 폼 초기값
const EMPTY_FORM: CargoForm = {
  name: '', width: 0, length: 0, height: 0,
  weight: 0, quantity: 1, rotation: true, priority: 1, color: '#4A90E2',
}

interface Props {
  /** 현재 수량 상태 (cargo_id → 수량) */
  quantities: Record<string, number>
  /** 수량 변경 시 App으로 전달 */
  onQuantitiesChange: (q: Record<string, number>) => void
}

export default function BoxTypePanel({ quantities, onQuantitiesChange }: Props) {
  const [boxes, setBoxes] = useState<Cargo[]>([])
  const [loading, setLoading] = useState(false)

  // 추가 폼 표시 여부
  const [showAddForm, setShowAddForm] = useState(false)
  // 편집 중인 박스 ID (null이면 편집 모드 아님)
  const [editingId, setEditingId] = useState<string | null>(null)
  // 추가/편집 폼 데이터
  const [form, setForm] = useState<CargoForm>(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  // 마운트 시 박스 종류 로드
  useEffect(() => { loadBoxes() }, [])

  const loadBoxes = async () => {
    setLoading(true)
    try {
      const data = await getBoxTypes()
      setBoxes(data)
      // 새로 로드한 박스들에 대해 quantities 초기화 (이미 있는 건 유지)
      onQuantitiesChange(
        data.reduce((acc, b) => ({
          ...acc,
          [b.id]: quantities[b.id] ?? b.quantity,
        }), {} as Record<string, number>)
      )
    } finally {
      setLoading(false)
    }
  }

  /** 폼 필드 단일 업데이트 헬퍼 */
  const setField = (key: keyof CargoForm, val: string | number | boolean) =>
    setForm((f) => ({ ...f, [key]: val }))

  /** 추가 폼 열기 */
  const openAdd = () => {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setFormError('')
    setShowAddForm(true)
  }

  /** 편집 폼 열기 */
  const openEdit = (box: Cargo) => {
    setShowAddForm(false)
    setEditingId(box.id)
    setForm({
      name: box.name, width: box.width, length: box.length, height: box.height,
      weight: box.weight, quantity: box.quantity, rotation: box.rotation,
      priority: box.priority, color: box.color,
    })
    setFormError('')
  }

  /** 폼 유효성 검사 */
  const validate = () => {
    if (!form.name.trim()) return '이름을 입력하세요.'
    if (form.width <= 0 || form.length <= 0 || form.height <= 0) return '치수는 0보다 커야 합니다.'
    if (form.weight <= 0) return '무게는 0보다 커야 합니다.'
    return ''
  }

  /** 추가 저장 */
  const handleAdd = async () => {
    const err = validate()
    if (err) { setFormError(err); return }
    setSaving(true)
    try {
      const created = await createBoxType(form)
      setShowAddForm(false)
      setForm(EMPTY_FORM)
      await loadBoxes()
      // 새 박스의 수량도 초기화
      onQuantitiesChange({ ...quantities, [created.id]: created.quantity })
    } catch { setFormError('저장 중 오류가 발생했습니다.') }
    finally { setSaving(false) }
  }

  /** 수정 저장 */
  const handleEdit = async () => {
    const err = validate()
    if (err) { setFormError(err); return }
    setSaving(true)
    try {
      await updateBoxType(editingId!, form)
      setEditingId(null)
      await loadBoxes()
    } catch { setFormError('저장 중 오류가 발생했습니다.') }
    finally { setSaving(false) }
  }

  /** 삭제 */
  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`"${name}" 박스를 삭제할까요?`)) return
    await deleteBoxType(id)
    // 삭제된 박스의 수량 제거
    const next = { ...quantities }
    delete next[id]
    onQuantitiesChange(next)
    await loadBoxes()
  }

  /** 수량 입력 변경 */
  const handleQtyChange = (id: string, val: string) => {
    const qty = Math.max(0, parseInt(val) || 0)
    onQuantitiesChange({ ...quantities, [id]: qty })
  }

  // ── Excel 업로드 ─────────────────────────────────
  const handleExcelUpload = async (file: File) => {
    try {
      await uploadExcel(file)
      await loadBoxes()
    } catch (e: any) {
      alert(e?.response?.data?.detail || '업로드 실패')
    }
  }

  return (
    <div className="panel-section" style={{ flex: 1 }}>
      {/* 헤더 */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <h3 style={{ margin: 0 }}>
          Box Types
          {boxes.length > 0 && (
            <span style={{ marginLeft: 8, fontSize: 11, color: '#9090b0', textTransform: 'none', letterSpacing: 0 }}>
              {boxes.length}종
            </span>
          )}
        </h3>
        <div style={{ display: 'flex', gap: 6 }}>
          {/* Excel 템플릿 다운로드 */}
          <a href={getTemplateUrl()} download style={{ fontSize: 12, color: '#7c6af7' }} title="템플릿 다운로드">
            📥
          </a>
          {/* Excel 업로드 */}
          <label style={{ fontSize: 12, color: '#7c6af7', cursor: 'pointer' }} title="Excel 업로드">
            📤
            <input
              type="file" accept=".xlsx,.xls" style={{ display: 'none' }}
              onChange={(e) => e.target.files?.[0] && handleExcelUpload(e.target.files[0])}
            />
          </label>
          {/* 박스 추가 버튼 */}
          <button className="btn-primary" onClick={openAdd} style={{ padding: '4px 10px', fontSize: 12 }}>
            + 추가
          </button>
        </div>
      </div>

      {/* 추가 폼 */}
      {showAddForm && (
        <BoxForm
          form={form}
          error={formError}
          saving={saving}
          onField={setField}
          onSave={handleAdd}
          onCancel={() => setShowAddForm(false)}
          title="박스 추가"
        />
      )}

      {/* 로딩 */}
      {loading && <p style={{ fontSize: 12, color: '#9090b0' }}>로딩 중...</p>}

      {/* 빈 상태 */}
      {!loading && boxes.length === 0 && (
        <div style={{ textAlign: 'center', padding: '16px 0', color: '#4a4a7a' }}>
          <div style={{ fontSize: 32 }}>📦</div>
          <p style={{ fontSize: 12, marginTop: 6 }}>박스 종류를 추가하거나 Excel을 업로드하세요</p>
        </div>
      )}

      {/* 박스 목록 */}
      {boxes.map((box) => (
        <div key={box.id}>
          {/* 편집 모드 */}
          {editingId === box.id ? (
            <BoxForm
              form={form}
              error={formError}
              saving={saving}
              onField={setField}
              onSave={handleEdit}
              onCancel={() => setEditingId(null)}
              title={`수정: ${box.name}`}
            />
          ) : (
            /* 일반 보기 모드 */
            <div className="box-type-item">
              {/* 색상 도트 */}
              <div className="cargo-color-dot" style={{ background: box.color }} />

              {/* 박스 정보 */}
              <div className="cargo-info">
                <div className="cargo-name">{box.name}</div>
                <div className="cargo-meta">
                  {box.width}×{box.length}×{box.height}cm &nbsp; {box.weight}kg
                  {box.priority > 1 && (
                    <span className="badge badge-warning" style={{ marginLeft: 4 }}>P{box.priority}</span>
                  )}
                </div>
              </div>

              {/* 수량 입력 */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <label style={{ fontSize: 11, color: '#9090b0' }}>수량</label>
                <input
                  type="number"
                  min={0}
                  value={quantities[box.id] ?? box.quantity}
                  onChange={(e) => handleQtyChange(box.id, e.target.value)}
                  style={{ width: 52, padding: '4px 6px', fontSize: 13, textAlign: 'center' }}
                />
              </div>

              {/* 편집·삭제 버튼 */}
              <div style={{ display: 'flex', gap: 2 }}>
                <button className="btn-icon" title="수정" onClick={() => openEdit(box)}>✏️</button>
                <button className="btn-danger" title="삭제" onClick={() => handleDelete(box.id, box.name)}>🗑</button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

// ── 인라인 박스 추가/수정 폼 ─────────────────────────────

interface BoxFormProps {
  form: CargoForm
  error: string
  saving: boolean
  title: string
  onField: (key: keyof CargoForm, val: string | number | boolean) => void
  onSave: () => void
  onCancel: () => void
}

function BoxForm({ form, error, saving, title, onField, onSave, onCancel }: BoxFormProps) {
  return (
    <div className="box-form">
      <div style={{ fontSize: 12, fontWeight: 600, color: '#7c6af7', marginBottom: 8 }}>{title}</div>

      {/* 이름 */}
      <input
        type="text" placeholder="박스 이름" value={form.name}
        onChange={(e) => onField('name', e.target.value)}
        style={{ marginBottom: 6 }}
      />

      {/* 치수 3개 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6, marginBottom: 6 }}>
        {(['width', 'length', 'height'] as const).map((key, i) => (
          <div key={key} className="form-group">
            <label>{['가로', '세로', '높이'][i]}(cm)</label>
            <input type="number" min={0} value={form[key] || ''}
              onChange={(e) => onField(key, +e.target.value)} />
          </div>
        ))}
      </div>

      {/* 무게, 우선순위, 색상 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6, marginBottom: 6 }}>
        <div className="form-group">
          <label>무게(kg)</label>
          <input type="number" min={0} value={form.weight || ''}
            onChange={(e) => onField('weight', +e.target.value)} />
        </div>
        <div className="form-group">
          <label>우선순위</label>
          <input type="number" min={1} max={5} value={form.priority}
            onChange={(e) => onField('priority', +e.target.value)} />
        </div>
        <div className="form-group">
          <label>색상</label>
          <input type="color" value={form.color}
            onChange={(e) => onField('color', e.target.value)} />
        </div>
      </div>

      {/* 회전 허용 */}
      <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, marginBottom: 8, cursor: 'pointer' }}>
        <input type="checkbox" checked={form.rotation} style={{ width: 'auto' }}
          onChange={(e) => onField('rotation', e.target.checked)} />
        회전 허용
      </label>

      {/* 오류 메시지 */}
      {error && <p style={{ fontSize: 11, color: '#e24a4a', marginBottom: 6 }}>{error}</p>}

      {/* 버튼 */}
      <div style={{ display: 'flex', gap: 6 }}>
        <button className="btn-primary" onClick={onSave} disabled={saving} style={{ flex: 1 }}>
          {saving ? '저장 중...' : '저장'}
        </button>
        <button className="btn-secondary" onClick={onCancel}>취소</button>
      </div>
    </div>
  )
}
