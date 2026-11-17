import { File, FileImage, FileSpreadsheet, FileText, X } from 'lucide-react'
import { formatSize } from '../../../shared/format'
import type { DraftFile } from '../useComposerDraft'
import { draftEntry } from '../../viewer/items'
import { useDocViewer } from '../../viewer/ViewerContext'
import { RenamableFile } from '../../files/RenamableFile'
import { kindFromName } from '../docRules'

export function FileKindIcon({ kind, size = 18 }: { kind: string; size?: number }) {
  if (kind === 'PNG' || kind === 'JPG' || kind === 'JPEG' || kind === 'GIF') return <FileImage size={size} className="text-sky-600" />
  if (kind === 'XLSX' || kind === 'CSV') return <FileSpreadsheet size={size} className="text-emerald-600" />
  if (kind === 'PDF' || kind === 'DOCX' || kind === 'DOC' || kind === 'PPTX' || kind === 'TXT') return <FileText size={size} className="text-indigo-600" />
  return <File size={size} className="text-slate-500" />
}

/** R-125: dải xem trước trước khi gửi: biểu tượng loại, tên, cỡ, ô chú thích, nút ×. */
export function AttachStrip({ files, onChange }: { files: DraftFile[]; onChange: (files: DraftFile[]) => void }) {
  const { openViewer } = useDocViewer()
  if (files.length === 0) return null
  const view = (i: number) => openViewer(files.map((f) => draftEntry(f)), i)
  return (
    <ul data-attach-strip aria-label="Tệp sẽ gửi kèm" className="mb-2 max-h-40 space-y-1.5 overflow-y-auto">
      {files.map((f, i) => (
        <li key={f.key} data-draft-file={f.name} className="flex flex-wrap items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs">
          <FileKindIcon kind={f.kind} />
          <RenamableFile name={f.name} originalName={f.originalName} ruleName={f.ruleName} onRename={(name) => onChange(files.map((x) => (x.key === f.key ? { ...x, name, kind: kindFromName(name) } : x)))}>
            <button type="button" title={`Xem ${f.name}`} onClick={() => view(i)} className="block max-w-full truncate text-left font-medium text-slate-800 hover:text-indigo-700 hover:underline">{f.name}</button>
            <span className="block text-slate-500">{formatSize(f.sizeKb)}{f.source === 'VIEC' ? ' · tài liệu của việc' : f.source === 'KHO' ? ' · Kho tài liệu' : ''}</span>
          </RenamableFile>
          <input
            value={f.caption}
            onChange={(e) => onChange(files.map((x) => (x.key === f.key ? { ...x, caption: e.target.value } : x)))}
            placeholder="Chú thích"
            aria-label={`Chú thích cho ${f.name}`}
            className="h-7 w-28 rounded border border-slate-300 bg-white px-1.5 text-xs"
          />
          <button type="button" aria-label={`Bỏ ${f.name}`} onClick={() => onChange(files.filter((x) => x.key !== f.key))} className="rounded p-1 text-slate-500 hover:bg-slate-200">
            <X size={14} />
          </button>
        </li>
      ))}
    </ul>
  )
}
