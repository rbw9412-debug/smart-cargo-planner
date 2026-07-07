// 프로젝트 패널 컴포넌트
// - 프로젝트 목록 표시 및 선택
// - 새 프로젝트 생성
// - 프로젝트 이름 수정 / 삭제

import { useState, useEffect } from 'react'
import type { Project } from '../types'
import { getProjects, createProject, updateProject, deleteProject } from '../services/api'

interface Props {
  selected: Project | null
  onSelect: (p: Project | null) => void
}

export default function ProjectPanel({ selected, onSelect }: Props) {
  const [projects, setProjects] = useState<Project[]>([])
  const [newName, setNewName] = useState('')       // 신규 프로젝트 이름 입력값
  const [editId, setEditId] = useState<string | null>(null)  // 편집 중인 프로젝트 ID
  const [editName, setEditName] = useState('')     // 편집 이름 입력값
  const [loading, setLoading] = useState(false)

  // 컴포넌트 마운트 시 프로젝트 목록 로드
  useEffect(() => { load() }, [])

  const load = async () => {
    const data = await getProjects()
    setProjects(data)
  }

  /** 새 프로젝트 생성 후 목록 갱신 */
  const handleCreate = async () => {
    const name = newName.trim()
    if (!name) return
    setLoading(true)
    try {
      const p = await createProject(name)
      setNewName('')
      await load()
      onSelect(p)  // 생성 즉시 선택
    } finally {
      setLoading(false)
    }
  }

  /** 이름 편집 저장 */
  const handleEdit = async (id: string) => {
    const name = editName.trim()
    if (!name) return
    await updateProject(id, name)
    setEditId(null)
    await load()
    // 편집한 프로젝트가 현재 선택된 프로젝트면 상태도 갱신
    if (selected?.id === id) {
      onSelect({ ...selected, name })
    }
  }

  /** 프로젝트 삭제 (연관 화물·결과 함께 삭제) */
  const handleDelete = async (id: string) => {
    if (!confirm('프로젝트를 삭제하면 화물과 패킹 결과도 함께 삭제됩니다. 계속할까요?')) return
    await deleteProject(id)
    if (selected?.id === id) onSelect(null)
    await load()
  }

  return (
    <div className="panel-section">
      <h3>Project</h3>

      {/* 신규 프로젝트 입력 */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
        <input
          type="text"
          placeholder="프로젝트 이름"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
          style={{ flex: 1 }}
        />
        <button className="btn-primary" onClick={handleCreate} disabled={loading}>
          {loading ? <span className="spinner" /> : '+'}
        </button>
      </div>

      {/* 프로젝트 목록 */}
      {projects.length === 0 && (
        <p style={{ fontSize: 12, color: '#9090b0', textAlign: 'center', padding: '8px 0' }}>
          프로젝트가 없습니다.
        </p>
      )}

      {projects.map((p) => (
        <div
          key={p.id}
          className={`project-item ${selected?.id === p.id ? 'active' : ''}`}
          onClick={() => onSelect(p)}
        >
          {/* 이름 편집 모드 */}
          {editId === p.id ? (
            <input
              type="text"
              value={editName}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => setEditName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleEdit(p.id)
                if (e.key === 'Escape') setEditId(null)
              }}
              autoFocus
              style={{ flex: 1, fontSize: 13, padding: '2px 6px' }}
            />
          ) : (
            <span className="project-item-name">{p.name}</span>
          )}

          {/* 액션 버튼 */}
          <button
            className="btn-icon"
            title="이름 수정"
            onClick={(e) => {
              e.stopPropagation()
              setEditId(p.id)
              setEditName(p.name)
            }}
          >
            ✏️
          </button>
          <button
            className="btn-danger"
            title="삭제"
            onClick={(e) => {
              e.stopPropagation()
              handleDelete(p.id)
            }}
          >
            🗑
          </button>
        </div>
      ))}
    </div>
  )
}
