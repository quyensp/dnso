import { ChevronLeft, ChevronRight, Download, FileText, Image as ImageIcon, Maximize2, Minimize2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { isTopmostModal } from '../../../shared/ui/topmost'
import { createPortal } from 'react-dom'
import { personName } from '../../../mock/directory'
import { unitById } from '../../../mock/directory'
import type { Doc } from '../../../mock/types'
import { formatDate, formatSize } from '../../../shared/format'
import { Button } from '../../../shared/ui/Button'
import { useToast } from '../../../shared/ui/Toast'

export const DOWNLOAD_TOAST = 'Bản demo: không tải tệp thật'

/** Khung xem giả theo loại tệp. */
function FakePreview({ doc }: { doc: Doc }) {
  const lines = Array.from({ length: 9 }, (_, i) => 100 - ((i * 17) % 45))
  if (doc.kind === 'PNG' || doc.kind === 'JPG') {
    return (
      <div className="flex h-full min-h-[18rem] items-center justify-center rounded bg-gradient-to-br from-sky-100 to-indigo-200 text-slate-500">
        <ImageIcon size={64} />
      </div>
    )
  }
  return (
    <div className="mx-auto h-full min-h-[18rem] max-w-xl space-y-2 rounded border border-slate-200 bg-white p-6 shadow-inner">
      <div className="flex items-center gap-2 text-slate-400"><FileText size={20} /> {doc.kind}</div>
      <div className="h-4 w-2/3 rounded bg-slate-300" />
      {lines.map((w, i) => <div key={i} style={{ width: `${w}%` }} className="h-2.5 rounded bg-slate-200" />)}
    </div>
  )
}

/** R-106: khung xem tệp, Phóng to / Thu nhỏ, Tải về, ‹ › sang tệp trước/sau, Esc đóng. */
export function FileViewer({ files, index, onIndex, onClose }: { files: Doc[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const toast = useToast()
  const [big, setBig] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const doc = files[index]

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isTopmostModal(root.current)) return
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      } else if (e.key === 'ArrowLeft' && index > 0) onIndex(index - 1)
      else if (e.key === 'ArrowRight' && index < files.length - 1) onIndex(index + 1)
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [onClose, onIndex, index, files.length])

  if (!doc) return null
  return createPortal(
    <div className={`fixed inset-0 z-[55] flex items-center justify-center bg-slate-900/60 ${big ? '' : 'p-4'}`} onMouseDown={onClose}>
      <div
        ref={root}
        role="dialog"
        aria-modal="true"
        aria-label="Xem tệp"
        style={big ? undefined : { maxWidth: 720 }}
        className={`flex w-full flex-col bg-white shadow-2xl ${big ? 'h-full rounded-none' : 'max-h-[90dvh] rounded-xl'}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{doc.name}</p>
            <p className="truncate text-xs text-slate-500">
              {unitById.get(doc.unitId)?.name} · {personName(doc.uploaderId)} · {formatDate(doc.uploadedAt)} · v{String(doc.version).padStart(2, '0')} · {formatSize(doc.sizeKb)}
            </p>
          </div>
          <Button size="sm" onClick={() => setBig(!big)}>
            {big ? <Minimize2 size={14} /> : <Maximize2 size={14} />} {big ? 'Thu nhỏ' : 'Phóng to'}
          </Button>
          <Button size="sm" onClick={() => toast({ title: DOWNLOAD_TOAST })}>
            <Download size={14} /> Tải về
          </Button>
          <button type="button" aria-label="Đóng" onClick={onClose} className="rounded p-1.5 text-slate-600 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto bg-slate-100 p-4">
          <FakePreview doc={doc} />
        </div>
        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-2 text-sm">
          <Button size="sm" disabled={index === 0} aria-label="Tệp trước" onClick={() => onIndex(index - 1)}>
            <ChevronLeft size={14} /> Trước
          </Button>
          <span className="text-xs text-slate-500">{index + 1} / {files.length}</span>
          <Button size="sm" disabled={index === files.length - 1} aria-label="Tệp sau" onClick={() => onIndex(index + 1)}>
            Sau <ChevronRight size={14} />
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
