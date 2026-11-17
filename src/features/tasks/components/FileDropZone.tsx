import { UploadCloud } from 'lucide-react'
import { useRef, useState } from 'react'
import { draftFromFile, dragHasFiles } from '../chatFiles'
import type { DraftFile } from '../useComposerDraft'

/**
 * Vùng kéo thả dùng chung cho hộp Tải tệp, form Giao việc, form Gửi đơn: viền đứt, bấm để mở hộp chọn tệp thật,
 * nhiều tệp, báo lỗi giới hạn ngay trong vùng. `error` do form cha truyền vào (vd "Tối đa 10 tệp").
 */
export function FileDropZone({ onFiles, error, label = 'Kéo thả tệp vào đây hoặc Chọn tệp', legacyAttr = true }: { onFiles: (files: DraftFile[]) => void; error?: string | null; label?: string; legacyAttr?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  return (
    <div>
      <div
        data-file-dropzone
        role="button"
        tabIndex={0}
        onClick={() => input.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            input.current?.click()
          }
        }}
        onDragOver={(e) => {
          if (dragHasFiles(e)) {
            e.preventDefault()
            setOver(true)
          }
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          if (!dragHasFiles(e)) return
          e.preventDefault()
          e.stopPropagation()
          setOver(false)
          const files = Array.from(e.dataTransfer.files)
          if (files.length) onFiles(files.map((f) => draftFromFile(f)))
        }}
        className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed px-3 py-4 text-sm ${over ? 'border-indigo-500 bg-indigo-50 text-indigo-800' : 'border-slate-300 text-slate-600 hover:bg-slate-50'}`}
      >
        <UploadCloud size={18} /> {label}
      </div>
      <input
        ref={input}
        type="file"
        multiple
        {...(legacyAttr ? { 'data-file-input': '' } : { 'data-dz-input': '' })}
        aria-label="Chọn tệp từ máy"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          if (files.length) onFiles(files.map((f) => draftFromFile(f)))
          e.target.value = ''
        }}
      />
      {error && <p role="alert" className="mt-1 text-xs font-medium text-amber-800">{error}</p>}
    </div>
  )
}
