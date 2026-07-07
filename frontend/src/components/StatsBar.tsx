// 하단 통계바 컴포넌트
// 패킹 결과의 핵심 지표 4가지를 한눈에 보여준다:
//   CBM, 총 중량, 적재율(%), 빈 공간(m³)

import type { PackingResult } from '../types'

interface Props {
  result: PackingResult | null
}

export default function StatsBar({ result }: Props) {
  if (!result) {
    // 패킹 결과 없으면 빈 상태 표시
    return (
      <div className="stats-bar">
        {['CBM', 'Weight', 'Load Ratio', 'Empty Space'].map((label) => (
          <div key={label} className="stat-item">
            <span className="stat-label">{label}</span>
            <span className="stat-value" style={{ color: '#3a3a5a' }}>—</span>
          </div>
        ))}
      </div>
    )
  }

  const { cbm, total_weight, load_ratio, container_snapshot: c } = result

  // 컨테이너 전체 부피 (m³)
  const containerCbm = (c.width * c.length * c.height) / 1_000_000
  // 빈 공간 = 전체 부피 - 적재 부피 (m³)
  const emptySpace = Math.max(0, containerCbm - cbm)
  // 적재율 퍼센트 (소수점 1자리)
  const loadPct = (load_ratio * 100).toFixed(1)

  /** 적재율에 따른 색상 (낮으면 경고, 높으면 강조) */
  const ratioColor = load_ratio > 0.7 ? '#4ade80' : load_ratio > 0.4 ? '#fbbf24' : '#7c6af7'

  return (
    <div className="stats-bar">
      {/* CBM: 적재된 화물의 총 부피 */}
      <div className="stat-item">
        <span className="stat-label">CBM</span>
        <span className="stat-value">{cbm.toFixed(3)} m³</span>
      </div>

      <div className="stat-divider" />

      {/* 총 적재 중량 */}
      <div className="stat-item">
        <span className="stat-label">Weight</span>
        <span className="stat-value">{total_weight.toFixed(1)} kg</span>
      </div>

      <div className="stat-divider" />

      {/* 적재율: 적재 부피 / 컨테이너 부피 */}
      <div className="stat-item">
        <span className="stat-label">Load Ratio</span>
        <span className="stat-value" style={{ color: ratioColor }}>{loadPct}%</span>
      </div>

      <div className="stat-divider" />

      {/* 빈 공간 */}
      <div className="stat-item">
        <span className="stat-label">Empty Space</span>
        <span className="stat-value">{emptySpace.toFixed(3)} m³</span>
      </div>

      {/* 미배치 화물 요약 (있을 경우에만 표시) */}
      {result.unplaced_items.length > 0 && (
        <>
          <div className="stat-divider" />
          <div className="stat-item">
            <span className="stat-label">Unplaced</span>
            <span className="stat-value" style={{ color: '#e24a4a' }}>
              {result.unplaced_items.length}
            </span>
          </div>
        </>
      )}
    </div>
  )
}
