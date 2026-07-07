// SmartCargo 메인 컴포넌트 (리디자인)
// 흐름: 컨테이너 선택 → 박스 수량 입력 → 패킹 계산 → 3D 시각화
// 프로젝트 개념 없음 — 박스 종류는 전역으로 관리

import { useState, useEffect } from 'react'
import type { Container, PackingResult } from './types'
import { getContainers, calculate } from './services/api'
import ContainerSelector from './components/ContainerSelector'
import BoxTypePanel from './components/BoxTypePanel'
import Viewer3D from './components/Viewer3D'
import StatsBar from './components/StatsBar'

export default function App() {
  const [containers, setContainers] = useState<Container[]>([])
  const [selectedContainer, setSelectedContainer] = useState<Container | null>(null)

  // 박스별 수량: { cargo_id → quantity }
  const [quantities, setQuantities] = useState<Record<string, number>>({})

  const [packingResult, setPackingResult] = useState<PackingResult | null>(null)
  const [calculating, setCalculating] = useState(false)
  const [error, setError] = useState('')

  // 앱 시작 시 컨테이너 목록 로드 → 20ft 기본 선택
  useEffect(() => {
    getContainers().then((cs) => {
      setContainers(cs)
      if (cs.length > 0) setSelectedContainer(cs[0])
    })
  }, [])

  /** 패킹 계산 실행 */
  const handleCalculate = async () => {
    if (!selectedContainer) { setError('컨테이너를 선택하세요.'); return }

    // 수량 > 0인 박스만 계산 대상에 포함
    const items = Object.entries(quantities)
      .filter(([, qty]) => qty > 0)
      .map(([cargo_id, quantity]) => ({ cargo_id, quantity }))

    if (items.length === 0) { setError('수량을 1개 이상 입력하세요.'); return }

    setCalculating(true)
    setError('')
    try {
      const result = await calculate({ container_id: selectedContainer.id, items })
      setPackingResult(result)
    } catch (e: any) {
      setError(e?.response?.data?.detail || '계산 중 오류가 발생했습니다.')
    } finally {
      setCalculating(false)
    }
  }

  return (
    <div className="app">
      {/* ── 헤더 ── */}
      <header className="app-header">
        <h1>📦 SmartCargo</h1>
        {packingResult && (
          <span style={{ fontSize: 12, color: '#9090b0', marginLeft: 'auto' }}>
            배치 완료: {packingResult.placed_items.length}개 /{' '}
            {packingResult.placed_items.length + packingResult.unplaced_items.length}개
          </span>
        )}
      </header>

      {/* ── 본문 ── */}
      <div className="app-body">
        {/* 좌측 패널 */}
        <aside className="left-panel">
          {/* 1. 컨테이너 선택 */}
          <ContainerSelector
            containers={containers}
            selected={selectedContainer}
            onSelect={setSelectedContainer}
          />

          {/* 2. 박스 종류 목록 + 수량 입력 */}
          <BoxTypePanel
            quantities={quantities}
            onQuantitiesChange={setQuantities}
          />

          {/* 3. 계산 버튼 */}
          <div className="panel-section">
            {error && (
              <p style={{ fontSize: 12, color: '#e24a4a', marginBottom: 8 }}>{error}</p>
            )}
            <button
              className="calculate-btn"
              onClick={handleCalculate}
              disabled={!selectedContainer || calculating}
            >
              {calculating
                ? <><span className="spinner" />계산 중...</>
                : '🚀 패킹 계산'
              }
            </button>

            {/* PDF 다운로드 (패킹 결과가 있을 때만 표시) */}
            {packingResult && (
              <a
                href="/api/export/pdf"
                download
                style={{
                  display: 'block', textAlign: 'center', marginTop: 8,
                  fontSize: 12, color: '#7c6af7', textDecoration: 'underline',
                }}
              >
                📄 PDF 리포트 다운로드
              </a>
            )}
          </div>
        </aside>

        {/* 중앙 3D 뷰어 */}
        <main className="center-panel">
          <Viewer3D result={packingResult} />
        </main>
      </div>

      {/* 하단 통계바 */}
      <StatsBar result={packingResult} />
    </div>
  )
}
