// 컨테이너 선택 컴포넌트
// 20ft, 40ft, 40ft HC 버튼을 클릭하여 컨테이너를 선택한다.
// 선택된 컨테이너는 강조 표시되며, 패킹 계산 시 사용된다.

import type { Container } from '../types'

interface Props {
  containers: Container[]
  selected: Container | null
  onSelect: (c: Container) => void
}

export default function ContainerSelector({ containers, selected, onSelect }: Props) {
  return (
    <div className="panel-section">
      <h3>Container</h3>

      {/* 컨테이너 버튼 목록 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {containers.map((c) => (
          <button
            key={c.id}
            className={`container-btn ${selected?.id === c.id ? 'active' : ''}`}
            onClick={() => onSelect(c)}
          >
            {/* 컨테이너 이름 */}
            <span className="container-btn-name">{c.name}</span>

            {/* 치수·최대 하중 요약 */}
            <span className="container-btn-meta">
              {c.width}×{c.length}×{c.height} cm &nbsp;|&nbsp; {c.max_weight.toLocaleString()} kg
            </span>
          </button>
        ))}
      </div>

      {/* 선택 안내 */}
      {!selected && (
        <p style={{ fontSize: 11, color: '#9090b0', marginTop: 8, textAlign: 'center' }}>
          컨테이너를 선택하세요
        </p>
      )}
    </div>
  )
}
