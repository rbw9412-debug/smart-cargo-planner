// 3D 패킹 뷰어 — 실제 해운 컨테이너 디자인 + 360도 회전
//
// 박스 클릭 → 선택 → InfoPanel에서 ← / → 로 회전 방향 변경
// 회전 시 컨테이너 초과 or 다른 박스와 충돌 여부 실시간 표시
//
// 좌표계: 패킹 x→ThreeJS X, 패킹 z(높이)→ThreeJS Y, 패킹 y(깊이)→ThreeJS Z

import { useRef, useState, useMemo, useCallback, useEffect, type CSSProperties } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, Html } from '@react-three/drei'
import * as THREE from 'three'
import type { PackingResult, PlacedItem } from '../types'

const WT = 4
const CLR_WALL  = '#2D6022'
const CLR_RIB   = '#1F4A17'
const CLR_FLOOR = '#7A6040'
const CLR_STEEL = '#4A4A4A'
const CLR_ROOF  = '#2D6022'

// ─── 헬퍼: 박스 회전 경우의 수 ────────────────────────────────
type Dims = [number, number, number]  // [width, length, height]

function getRotations(w: number, l: number, h: number): Dims[] {
  const seen = new Set<string>()
  const result: Dims[] = []
  for (const r of [[w,l,h],[w,h,l],[l,w,h],[l,h,w],[h,w,l],[h,l,w]] as Dims[]) {
    const key = r.join(',')
    if (!seen.has(key)) { seen.add(key); result.push(r) }
  }
  return result
}

// ─── 헬퍼: 회전 후 컨테이너+충돌 검사 ────────────────────────
function checkFits(
  x: number, y: number, z: number,
  w: number, l: number, h: number,
  cw: number, cl: number, ch: number,
  items: PlacedItem[],
  skipIdx: number,
  overrides: Map<number, Dims>,
): boolean {
  if (x + w > cw + 0.1 || y + l > cl + 0.1 || z + h > ch + 0.1) return false
  for (let i = 0; i < items.length; i++) {
    if (i === skipIdx) continue
    const o = items[i]
    const [ow, ol, oh] = overrides.get(i) ?? [o.width, o.length, o.height]
    if (x < o.x + ow - 0.1 && x + w > o.x + 0.1 &&
        y < o.y + ol - 0.1 && y + l > o.y + 0.1 &&
        z < o.z + oh - 0.1 && z + h > o.z + 0.1) return false
  }
  return true
}

// ─────────────────────────────────────────
// 컨테이너 본체
// ─────────────────────────────────────────
function ContainerBody({ w, l, h }: { w: number; l: number; h: number }) {
  const ribCount   = Math.max(3, Math.floor(l / 120))
  const ribSpacing = l / (ribCount + 1)

  return (
    <group>
      <mesh position={[w/2, -WT/2, l/2]} receiveShadow>
        <boxGeometry args={[w, WT, l]} />
        <meshStandardMaterial color={CLR_FLOOR} roughness={0.95} metalness={0} />
      </mesh>
      <mesh position={[-WT/2, h/2, l/2]}>
        <boxGeometry args={[WT, h, l]} />
        <meshStandardMaterial color={CLR_WALL} roughness={0.75} metalness={0.25} />
      </mesh>
      <mesh position={[w+WT/2, h/2, l/2]}>
        <boxGeometry args={[WT, h, l]} />
        <meshStandardMaterial color={CLR_WALL} roughness={0.75} metalness={0.25} />
      </mesh>
      <mesh position={[w/2, h/2, l+WT/2]}>
        <boxGeometry args={[w+WT*2, h+WT, WT]} />
        <meshStandardMaterial color={CLR_WALL} roughness={0.75} metalness={0.25} />
      </mesh>
      <mesh position={[w/2, h+WT/2, l/2]}>
        <boxGeometry args={[w+WT*2, WT, l+WT*2]} />
        <meshStandardMaterial color={CLR_ROOF} roughness={0.7} transparent opacity={0.18} />
      </mesh>
      {/* 도어 프레임 */}
      <mesh position={[w/2, h+WT/2, -WT/2]}>
        <boxGeometry args={[w+WT*2, WT, WT]} />
        <meshStandardMaterial color={CLR_STEEL} roughness={0.5} metalness={0.7} />
      </mesh>
      <mesh position={[-WT/2, h/2, -WT/2]}>
        <boxGeometry args={[WT, h+WT, WT]} />
        <meshStandardMaterial color={CLR_STEEL} roughness={0.5} metalness={0.7} />
      </mesh>
      <mesh position={[w+WT/2, h/2, -WT/2]}>
        <boxGeometry args={[WT, h+WT, WT]} />
        <meshStandardMaterial color={CLR_STEEL} roughness={0.5} metalness={0.7} />
      </mesh>
      {/* 리브 */}
      {Array.from({ length: ribCount }, (_, i) => {
        const rz = (i + 1) * ribSpacing
        return (
          <group key={i}>
            <mesh position={[-WT, h/2, rz]}>
              <boxGeometry args={[2.5, h, 7]} />
              <meshStandardMaterial color={CLR_RIB} roughness={0.8} metalness={0.3} />
            </mesh>
            <mesh position={[w+WT, h/2, rz]}>
              <boxGeometry args={[2.5, h, 7]} />
              <meshStandardMaterial color={CLR_RIB} roughness={0.8} metalness={0.3} />
            </mesh>
          </group>
        )
      })}
      {([[0,0],[0,l],[w,0],[w,l]] as [number,number][]).map(([cx,cz], i) => (
        <mesh key={i} position={[cx, h+WT, cz]}>
          <boxGeometry args={[WT+4, WT+4, WT+4]} />
          <meshStandardMaterial color={CLR_STEEL} roughness={0.4} metalness={0.8} />
        </mesh>
      ))}
    </group>
  )
}

// ─────────────────────────────────────────
// 화물 박스
// ─────────────────────────────────────────
interface CargoBoxProps {
  item: PlacedItem
  idx: number
  effDims: Dims          // 실제 렌더링할 치수 (회전 오버라이드 반영)
  selected: boolean
  invalid: boolean       // 회전 후 충돌/초과 여부
  onSelect: (idx: number) => void
}

function CargoBox({ item, idx, effDims, selected, invalid, onSelect }: CargoBoxProps) {
  const [hovered, setHovered] = useState(false)
  const [w, l, h] = effDims
  const { x, y, z, color, name } = item

  const cx = x + w / 2
  const cy = z + h / 2
  const cz = y + l / 2

  const col       = useMemo(() => new THREE.Color(color), [color])
  const faceColor = useMemo(() => {
    if (invalid) return new THREE.Color('#5a1a1a')
    return col.clone().multiplyScalar(0.78)
  }, [col, invalid])
  const edgeColor = useMemo(() => {
    if (invalid) return new THREE.Color('#ff4444')
    return col.clone().multiplyScalar(1.1)
  }, [col, invalid])

  const boxGeo  = useMemo(() => new THREE.BoxGeometry(w * 0.97, h * 0.97, l * 0.97), [w, h, l])
  const edgeGeo = useMemo(() => new THREE.EdgesGeometry(boxGeo), [boxGeo])

  const emissive = useMemo(() => {
    if (invalid && selected) return new THREE.Color('#ff0000').multiplyScalar(0.4)
    if (selected) return col.clone().multiplyScalar(0.35)
    if (hovered)  return col.clone().multiplyScalar(0.22)
    return new THREE.Color(0, 0, 0)
  }, [selected, hovered, col, invalid])

  return (
    <group position={[cx, cy, cz]}>
      <mesh
        castShadow receiveShadow
        geometry={boxGeo}
        onClick={(e) => { e.stopPropagation(); onSelect(idx) }}
        onPointerOver={(e) => { e.stopPropagation(); setHovered(true) }}
        onPointerOut={() => setHovered(false)}
      >
        <meshStandardMaterial
          color={faceColor}
          emissive={emissive}
          roughness={0.6}
          metalness={0.08}
        />
      </mesh>
      <lineSegments geometry={edgeGeo}>
        <lineBasicMaterial color={edgeColor} />
      </lineSegments>
      {(hovered || selected) && (
        <Html position={[0, h/2 + 6, 0]} center distanceFactor={400} style={{ pointerEvents: 'none' }}>
          <div style={{
            background: 'rgba(10,10,32,0.92)',
            border: `1px solid ${invalid ? '#ff4444' : (selected ? '#7c6af7' : color)}`,
            borderRadius: 6, padding: '4px 10px',
            fontSize: 12, color: invalid ? '#ff8888' : (selected ? '#c8c0ff' : '#e0e0ff'),
            whiteSpace: 'nowrap', fontWeight: selected ? 600 : 400,
          }}>
            {name}
            {invalid && <span style={{ marginLeft: 6 }}>⚠ 충돌</span>}
          </div>
        </Html>
      )}
    </group>
  )
}

// ─────────────────────────────────────────
// 선택 박스 정보 + 회전 컨트롤 패널
// ─────────────────────────────────────────
interface InfoPanelProps {
  item: PlacedItem
  effDims: Dims
  rotIdx: number
  rotTotal: number
  isValid: boolean
  onRotatePrev: () => void
  onRotateNext: () => void
  onClose: () => void
}

function InfoPanel({ item, effDims, rotIdx, rotTotal, isValid, onRotatePrev, onRotateNext, onClose }: InfoPanelProps) {
  const [w, l, h] = effDims

  const btnStyle = (disabled?: boolean): CSSProperties => ({
    background: disabled ? 'rgba(30,30,60,0.4)' : 'rgba(60,60,120,0.6)',
    border: `1px solid ${disabled ? '#2a2a4a' : '#5a5aaa'}`,
    color: disabled ? '#3a3a6a' : '#c0c0f0',
    borderRadius: 6, padding: '5px 12px',
    fontSize: 13, cursor: disabled ? 'not-allowed' : 'pointer',
    transition: 'all 0.15s',
  })

  return (
    <div style={{
      position: 'absolute', top: 14, left: 14,
      background: 'rgba(10,10,32,0.93)',
      border: `1px solid ${isValid ? item.color : '#e24a4a'}`,
      borderRadius: 10, padding: '12px 16px',
      color: '#e0e0ff', fontSize: 13,
      backdropFilter: 'blur(6px)',
      minWidth: 220,
      boxShadow: `0 0 20px ${isValid ? item.color : '#e24a4a'}33`,
    }}>
      {/* 제목 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <div style={{ width: 14, height: 14, borderRadius: 3, background: item.color, flexShrink: 0 }} />
        <span style={{ fontWeight: 700, fontSize: 14, flex: 1 }}>{item.name}</span>
        <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#8080b0', cursor: 'pointer', fontSize: 16, padding: 0 }}>×</button>
      </div>

      {/* 정보 */}
      {([
        ['위치', `(${item.x}, ${item.y}, ${item.z}) cm`],
        ['크기', `${w} × ${l} × ${h} cm`],
        ['무게', `${item.weight} kg`],
      ] as [string, string][]).map(([label, value]) => (
        <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, lineHeight: 1.9 }}>
          <span style={{ color: '#6060a0', fontSize: 11 }}>{label}</span>
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>{value}</span>
        </div>
      ))}

      {/* 구분선 */}
      <div style={{ borderTop: '1px solid #1a1a3a', margin: '10px 0' }} />

      {/* 회전 컨트롤 */}
      <div style={{ fontSize: 11, color: '#6060a0', marginBottom: 6 }}>
        회전 방향 &nbsp;
        <span style={{ color: '#9090c0' }}>{rotIdx + 1} / {rotTotal}</span>
        {!isValid && (
          <span style={{ marginLeft: 8, color: '#e24a4a', fontWeight: 600 }}>⚠ 공간 초과</span>
        )}
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button
          onClick={onRotatePrev}
          disabled={rotTotal <= 1}
          style={btnStyle(rotTotal <= 1)}
        >
          ← 이전
        </button>
        <button
          onClick={onRotateNext}
          disabled={rotTotal <= 1}
          style={btnStyle(rotTotal <= 1)}
        >
          다음 →
        </button>
      </div>
      {rotTotal === 1 && (
        <div style={{ marginTop: 6, fontSize: 11, color: '#4a4a7a' }}>정육면체 — 회전 불필요</div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────
// 빈 상태
// ─────────────────────────────────────────
function EmptyState() {
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#2a2a5a', pointerEvents: 'none' }}>
      <div style={{ fontSize: 80, opacity: 0.5 }}>🚢</div>
      <div style={{ fontSize: 17, marginTop: 16, color: '#3a3a6a', fontWeight: 600 }}>컨테이너 배치 결과</div>
      <div style={{ fontSize: 13, marginTop: 8, color: '#2a2a5a' }}>박스 수량을 입력하고 패킹 계산을 실행하세요</div>
    </div>
  )
}

// ─────────────────────────────────────────
// 메인 뷰어
// ─────────────────────────────────────────
export default function Viewer3D({ result }: { result: PackingResult | null }) {
  const controlsRef = useRef<any>(null)

  // 선택된 박스 인덱스
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null)
  // 회전 오버라이드: Map<idx, [w, l, h]>
  const [rotOverrides, setRotOverrides] = useState<Map<number, Dims>>(new Map())
  // 각 박스의 현재 회전 인덱스
  const [rotIdxMap, setRotIdxMap] = useState<Map<number, number>>(new Map())

  // 결과가 바뀌면 선택 상태와 오버라이드 전부 초기화
  useEffect(() => {
    setSelectedIdx(null)
    setRotOverrides(new Map())
    setRotIdxMap(new Map())
  }, [result?.id])

  // effectiveDims: override 있으면 그걸, 없으면 item 치수
  const getEffDims = useCallback((item: PlacedItem, idx: number): Dims => {
    return rotOverrides.get(idx) ?? [item.width, item.length, item.height]
  }, [rotOverrides])

  // 회전 버튼 핸들러
  const cycleRotation = useCallback((dir: 1 | -1) => {
    if (selectedIdx === null || !result) return
    const item = result.placed_items[selectedIdx]
    // 항상 원본 item 치수로 rotation list 생성 → 인덱스가 일관되게 유지됨
    const rots = getRotations(item.width, item.length, item.height)
    const curRotIdx = rotIdxMap.get(selectedIdx) ?? 0

    const nextRotIdx = ((curRotIdx + dir) + rots.length) % rots.length
    const [nw, nl, nh] = rots[nextRotIdx]

    setRotOverrides(prev => new Map(prev).set(selectedIdx, [nw, nl, nh]))
    setRotIdxMap(prev => new Map(prev).set(selectedIdx, nextRotIdx))
  }, [selectedIdx, result, rotIdxMap])

  const handleSelect = useCallback((idx: number) => {
    setSelectedIdx(prev => prev === idx ? null : idx)
  }, [])

  const handleDeselect = useCallback(() => setSelectedIdx(null), [])

  const resetCamera = useCallback(() => {
    controlsRef.current?.reset()
    setSelectedIdx(null)
  }, [])

  if (!result) {
    return (
      <div style={{ position: 'relative', width: '100%', height: '100%', background: '#05050f' }}>
        <EmptyState />
      </div>
    )
  }

  const { container_snapshot: c, placed_items, unplaced_items } = result
  const diagonal = Math.sqrt(c.width ** 2 + c.length ** 2 + c.height ** 2)

  const camX =  c.width  * 1.3
  const camY =  c.height * 1.6
  const camZ = -c.length * 0.7
  const targetX = c.width  / 2
  const targetY = c.height / 3
  const targetZ = c.length / 2

  // 선택된 박스 정보
  const selItem = selectedIdx !== null ? placed_items[selectedIdx] : null
  const selEffDims = selItem ? getEffDims(selItem, selectedIdx!) : null
  const selRots = selItem ? getRotations(selItem.width, selItem.length, selItem.height) : []
  const selRotIdx = selectedIdx !== null ? (rotIdxMap.get(selectedIdx) ?? 0) : 0
  const selIsValid = selItem && selEffDims
    ? checkFits(
        selItem.x, selItem.y, selItem.z,
        selEffDims[0], selEffDims[1], selEffDims[2],
        c.width, c.length, c.height,
        placed_items, selectedIdx!, rotOverrides,
      )
    : true

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: '#05050f' }}>
      <Canvas
        shadows
        camera={{ position: [camX, camY, camZ], fov: 45, near: 1, far: diagonal * 15 }}
        gl={{ antialias: true }}
        onPointerMissed={() => setSelectedIdx(null)}
      >
        <color attach="background" args={['#05050f']} />
        <fog attach="fog" color="#05050f" near={diagonal * 5} far={diagonal * 14} />

        <ambientLight intensity={0.45} />
        <hemisphereLight args={['#8ab4f8', '#5a3a1a', 0.35]} />
        <directionalLight
          position={[c.width*2, c.height*3, -c.length*0.5]}
          intensity={1.4} castShadow
          shadow-mapSize-width={2048} shadow-mapSize-height={2048}
          shadow-camera-near={1} shadow-camera-far={diagonal*5}
          shadow-camera-left={-diagonal} shadow-camera-right={diagonal}
          shadow-camera-top={diagonal} shadow-camera-bottom={-diagonal}
        />
        <pointLight
          position={[c.width/2, c.height*0.7, c.length/2]}
          intensity={0.5} color="#fff5cc"
          distance={diagonal*1.5} decay={1}
        />

        <OrbitControls
          ref={controlsRef}
          target={[targetX, targetY, targetZ]}
          enableDamping dampingFactor={0.06}
          rotateSpeed={0.8} zoomSpeed={1.2} panSpeed={0.8}
          minDistance={Math.max(c.width, c.height) * 0.3}
          maxDistance={diagonal * 4}
          minPolarAngle={0} maxPolarAngle={Math.PI}
        />

        <gridHelper
          args={[Math.max(c.width, c.length) * 2.5, 20, '#1a1a3a', '#101028']}
          position={[c.width/2, -WT-0.5, c.length/2]}
        />

        <ContainerBody w={c.width} l={c.length} h={c.height} />

        {placed_items.map((item, i) => {
          const effDims = getEffDims(item, i)
          const isSelected = selectedIdx === i
          const isInvalid = isSelected && !selIsValid
          return (
            <CargoBox
              key={`${item.cargo_id}-${i}`}
              item={item}
              idx={i}
              effDims={effDims}
              selected={isSelected}
              invalid={!!isInvalid}
              onSelect={handleSelect}
            />
          )
        })}
      </Canvas>

      {/* 선택 박스 정보 + 회전 패널 */}
      {selItem && selEffDims && (
        <InfoPanel
          item={selItem}
          effDims={selEffDims}
          rotIdx={selRotIdx}
          rotTotal={selRots.length}
          isValid={!!selIsValid}
          onRotatePrev={() => cycleRotation(-1)}
          onRotateNext={() => cycleRotation(1)}
          onClose={handleDeselect}
        />
      )}

      {/* 배치 완료 / 미배치 알림 */}
      {!selItem && unplaced_items.length === 0 && placed_items.length > 0 && (
        <div style={{
          position: 'absolute', top: 14, left: 14,
          background: 'rgba(74,222,128,0.1)', border: '1px solid #4ade80',
          borderRadius: 8, padding: '8px 16px', fontSize: 13, color: '#4ade80',
          pointerEvents: 'none', backdropFilter: 'blur(4px)', fontWeight: 500,
        }}>
          ✓ {placed_items.length}개 전부 배치 완료
        </div>
      )}
      {!selItem && unplaced_items.length > 0 && (
        <div style={{
          position: 'absolute', top: 14, left: 14,
          background: 'rgba(226,74,74,0.12)', border: '1px solid #e24a4a',
          borderRadius: 8, padding: '8px 16px', fontSize: 13, color: '#e24a4a',
          pointerEvents: 'none', backdropFilter: 'blur(4px)', fontWeight: 500,
        }}>
          ⚠ 배치 완료: {placed_items.length}개 &nbsp;|&nbsp; 미배치: {unplaced_items.length}개
          <br />
          <span style={{ fontSize: 11, opacity: 0.8 }}>
            {unplaced_items[0]?.reason === 'weight_limit' ? '중량 한도 초과' : '공간 부족'}
          </span>
        </div>
      )}

      {/* 카메라 리셋 */}
      <button
        onClick={resetCamera}
        style={{
          position: 'absolute', top: 14, right: 14,
          background: 'rgba(10,10,32,0.85)', border: '1px solid #3a3a6a',
          color: '#c0c0e0', borderRadius: 7, padding: '7px 14px',
          fontSize: 12, cursor: 'pointer', backdropFilter: 'blur(4px)',
          transition: 'border-color 0.2s',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.borderColor = '#7c6af7')}
        onMouseLeave={(e) => (e.currentTarget.style.borderColor = '#3a3a6a')}
      >
        🔄 카메라 리셋
      </button>

      {/* 조작 가이드 */}
      <div style={{
        position: 'absolute', bottom: 14, right: 14,
        background: 'rgba(10,10,32,0.75)', border: '1px solid #1a1a3a',
        borderRadius: 7, padding: '6px 12px', fontSize: 11, color: '#6060a0',
        lineHeight: 1.7, pointerEvents: 'none', backdropFilter: 'blur(4px)',
      }}>
        🖱 드래그: 회전 &nbsp;|&nbsp; 스크롤: 줌 &nbsp;|&nbsp; 우클릭: 이동 &nbsp;|&nbsp; 클릭: 박스 선택 후 회전
      </div>

      {/* 컨테이너 정보 */}
      <div style={{
        position: 'absolute', bottom: 14, left: 14,
        background: 'rgba(10,10,32,0.75)', border: '1px solid #1a1a3a',
        borderRadius: 7, padding: '6px 12px', fontSize: 11, color: '#6060a0',
        lineHeight: 1.7, pointerEvents: 'none', backdropFilter: 'blur(4px)',
      }}>
        <span style={{ color: '#7c6af7', fontWeight: 600 }}>{c.name}</span>
        &nbsp; {c.width}×{c.length}×{c.height} cm
      </div>
    </div>
  )
}
