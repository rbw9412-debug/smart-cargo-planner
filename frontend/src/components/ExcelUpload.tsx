// Excel 업로드 컴포넌트
// - 템플릿 다운로드 버튼
// - 파일 드래그&드롭 또는 클릭으로 xlsx 업로드
// - 업로드 성공 시 부모에게 화물 목록 갱신 신호 전달

import { useState, useRef } from 'react'
import { getTemplateUrl, uploadExcel } from '../services/api'

interface Props {
  projectId: string
  onUploaded: () => void  // 업로드 성공 후 화물 목록 갱신 트리거
}

export default function ExcelUpload({ projectId, onUploaded }: Props) {
  const [dragging, setDragging] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  /** 파일 처리 핵심 로직: 업로드 → 결과 알림 */
  const processFile = async (file: File) => {
    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      setIsError(true)
      setMessage('xlsx 또는 xls 파일만 업로드 가능합니다.')
      return
    }
    setLoading(true)
    setMessage('')
    try {
      const result = await uploadExcel(projectId, file)
      setIsError(false)
      setMessage(`${result.length}개 화물이 추가되었습니다.`)
      onUploaded()
    } catch (e: any) {
      setIsError(true)
      setMessage(e?.response?.data?.detail || '업로드 중 오류가 발생했습니다.')
    } finally {
      setLoading(false)
    }
  }

  // 드래그 이벤트 핸들러
  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setDragging(true) }
  const handleDragLeave = () => setDragging(false)
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) processFile(file)
  }

  // 파일 선택 input 변경 핸들러
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) processFile(file)
    e.target.value = ''  // 같은 파일 재업로드를 위해 초기화
  }

  return (
    <div className="panel-section">
      <h3>Excel Upload</h3>

      {/* 템플릿 다운로드 링크 */}
      <div style={{ marginBottom: 8, display: 'flex', gap: 6 }}>
        <a
          href={getTemplateUrl()}
          download="cargo_template.xlsx"
          style={{
            fontSize: 12,
            color: '#7c6af7',
            textDecoration: 'underline',
            cursor: 'pointer',
          }}
        >
          📥 템플릿 다운로드
        </a>
      </div>

      {/* 드래그&드롭 영역 */}
      <div
        className={`dropzone ${dragging ? 'dragging' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileRef.current?.click()}
      >
        {loading ? (
          <><span className="spinner" />업로드 중...</>
        ) : (
          <>
            <div style={{ fontSize: 24, marginBottom: 4 }}>📂</div>
            <div>xlsx 파일을 드래그하거나 클릭하여 업로드</div>
          </>
        )}
      </div>

      {/* 숨겨진 파일 input */}
      <input
        ref={fileRef}
        type="file"
        accept=".xlsx,.xls"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />

      {/* 결과 메시지 */}
      {message && (
        <p style={{
          fontSize: 12,
          marginTop: 6,
          color: isError ? '#e24a4a' : '#4ade80',
        }}>
          {message}
        </p>
      )}
    </div>
  )
}
