// 화물 목록 컴포넌트
// - 선택된 프로젝트의 화물 목록 표시
// - 화물 삭제
// - refreshKey가 변경될 때마다 목록 재로드 (부모의 갱신 신호)

import { useState, useEffect } from 'react'
import type { Cargo } from '../types'
import { getCargo, deleteCargo } from '../services/api'

interface Props {
  projectId: string
  refreshKey: number    // 이 값이 바뀔 때마다 목록을 다시 fetch
  onChanged: () => void // 삭제 후 부모에게 갱신 신호
}

export default function CargoList({ projectId, refreshKey, onChanged }: Props) {
  const [items, setItems] = useState<Cargo[]>([])
  const [loading, setLoading] = useState(false)

  // projectId 또는 refreshKey가 바뀔 때 목록 재로드
  useEffect(() => {
    load()
  }, [projectId, refreshKey])

  const load = async () => {
    setLoading(true)
    try {
      const data = await getCargo(projectId)
      setItems(data)
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`"${name}" 화물을 삭제할까요?`)) return
    await deleteCargo(id)
    onChanged()
  }

  /** 부피 계산 (cm³ → m³ 표시) */
  const cbm = (c: Cargo) => ((c.width * c.length * c.height) / 1_000_000).toFixed(3)

  return (
    <div className="panel-section">
      <h3>
        Cargo List
        {/* 총 화물 수량 표시 (개별 아이템 수, quantity 합산) */}
        <span style={{ marginLeft: 8, fontSize: 11, color: '#9090b0', textTransform: 'none', letterSpacing: 0 }}>
          {items.reduce((s, c) => s + c.quantity, 0)}개
        </span>
      </h3>

      {loading && <p style={{ fontSize: 12, color: '#9090b0' }}>로딩 중...</p>}

      {!loading && items.length === 0 && (
        <p style={{ fontSize: 12, color: '#9090b0', textAlign: 'center', padding: '8px 0' }}>
          화물이 없습니다. 폼으로 추가하거나 Excel을 업로드하세요.
        </p>
      )}

      {items.map((c) => (
        <div key={c.id} className="cargo-item">
          {/* 색상 도트 */}
          <div className="cargo-color-dot" style={{ background: c.color }} />

          {/* 화물 정보 */}
          <div className="cargo-info">
            <div className="cargo-name">
              {c.name}
              {c.quantity > 1 && (
                <span style={{ marginLeft: 6, fontSize: 11, color: '#7c6af7' }}>×{c.quantity}</span>
              )}
            </div>
            <div className="cargo-meta">
              {/* 치수 × 무게 × CBM 요약 표시 */}
              {c.width}×{c.length}×{c.height}cm &nbsp;{c.weight}kg &nbsp;
              <span title="단품 부피(m³)">{cbm(c)}m³</span>
              {/* 우선순위 배지 */}
              {c.priority > 1 && (
                <span className="badge badge-warning" style={{ marginLeft: 4 }}>P{c.priority}</span>
              )}
              {/* 회전 불가 표시 */}
              {!c.rotation && (
                <span className="badge badge-error" style={{ marginLeft: 4 }}>고정</span>
              )}
            </div>
          </div>

          {/* 삭제 버튼 */}
          <div className="cargo-actions">
            <button
              className="btn-danger"
              title="삭제"
              onClick={() => handleDelete(c.id, c.name)}
            >
              🗑
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
