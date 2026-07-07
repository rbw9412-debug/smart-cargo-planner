// 컨테이너 선택 패널
// - 미리 정의된 컨테이너(20ft, 40ft, 40ft HC) 카드 표시
// - 패킹 계산 버튼
// - 계산 완료 후 결과를 App으로 전달

import { useState, useEffect } from 'react'
import type { Container, Project, PackingResult } from '../types'
import { getContainers, calculate } from '../services/api'

interface Props {
  selected: Container | null
  onSelect: (c: Container) => void
  project: Project | null
  onResult: (r: PackingResult) => void  // 패킹 결과를 App으로 전달
}

export default function ContainerPanel({ selected, onSelect, project, onResult }: Props) {
  const [containers, setContainers] = useState<Container[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // 마운트 시 컨테이너 목록 로드
  useEffect(() => { load() }, [])

  const load = async () => {
    const data = await getContainers()
    setContainers(data)
  }

  /** 패킹 계산 실행 */
  const handleCalculate = async () => {
    if (!project || !selected) return
    setLoading(true)
    setError('')
    try {
      const result = await calculate({ project_id: project.id, container_id: selected.id })
      onResult(result)  // 3D 뷰어와 통계바 업데이트
    } catch (e: any) {
      // 서버 오류 메시지 표시 (화물 없음, 컨테이너 없음 등)
      setError(e?.response?.data?.detail || '계산 중 오류가 발생했습니다.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="panel-section">
      <h3>Container</h3>

      {/* 컨테이너 카드 목록 */}
      {containers.map((c) => (
        <div
          key={c.id}
          className={`container-card ${selected?.id === c.id ? 'selected' : ''}`}
          onClick={() => onSelect(c)}
        >
          <div className="container-card-name">{c.name}</div>
          <div className="container-card-meta">
            {/* 치수: W × L × H cm, 최대 하중 표시 */}
            {c.width} × {c.length} × {c.height} cm &nbsp;|&nbsp; {c.max_weight.toLocaleString()} kg
          </div>
        </div>
      ))}

      {/* 패킹 계산 버튼 (프로젝트·컨테이너 모두 선택해야 활성화) */}
      <button
        className="calculate-btn"
        onClick={handleCalculate}
        disabled={!project || !selected || loading}
        style={{ marginTop: 10 }}
      >
        {loading ? (
          <><span className="spinner" />계산 중...</>
        ) : (
          '🚀 패킹 계산'
        )}
      </button>

      {/* 오류 메시지 */}
      {error && (
        <p style={{ fontSize: 12, color: '#e24a4a', marginTop: 6 }}>{error}</p>
      )}

      {/* 프로젝트 미선택 안내 */}
      {!project && (
        <p style={{ fontSize: 11, color: '#9090b0', marginTop: 6, textAlign: 'center' }}>
          프로젝트를 먼저 선택하세요
        </p>
      )}
    </div>
  )
}
