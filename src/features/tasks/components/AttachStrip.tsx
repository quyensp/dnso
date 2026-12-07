import { File, FileArchive, FileAudio, FileImage, FileText, FileVideo, X } from 'lucide-react'
import { formatSize } from '../../../shared/format'
import type { DraftFile } from '../useComposerDraft'
import { draftEntry } from '../../viewer/items'
import { useDocViewer } from '../../viewer/ViewerContext'
import { RenamableFile } from '../../files/RenamableFile'
import { kindFromName } from '../docRules'

/**
 * Biểu tượng theo loại tệp (YK-044), kế thừa màu nhận diện quen thuộc của Office / Google Drive:
 * Word xanh dương "W", Excel xanh lá "X", PowerPoint cam "P", PDF đỏ; ảnh, nén, văn bản, âm thanh, video dùng biểu tượng riêng.
 */
const BADGES: Record<string, { label: string; bg: string; name: string }> = {
  word: { label: 'W', bg: '#2B579A', name: 'Word' },
  excel: { label: 'X', bg: '#217346', name: 'Excel' },
  ppt: { label: 'P', bg: '#C43E1C', name: 'PowerPoint' },
  pdf: { label: 'PDF', bg: '#D93025', name: 'PDF' },
  md: { label: 'MD', bg: '#475569', name: 'Markdown' },
}

function familyOf(kind: string): string {
  const k = kind.toUpperCase()
  if (['DOC', 'DOCX', 'ODT', 'RTF'].includes(k)) return 'word'
  if (['XLS', 'XLSX', 'CSV', 'ODS'].includes(k)) return 'excel'
  if (['PPT', 'PPTX', 'ODP'].includes(k)) return 'ppt'
  if (k === 'PDF') return 'pdf'
  if (['PNG', 'JPG', 'JPEG', 'GIF', 'WEBP', 'BMP', 'SVG', 'HEIC'].includes(k)) return 'image'
  if (['ZIP', 'RAR', '7Z', 'TAR', 'GZ'].includes(k)) return 'archive'
  if (['MP4', 'MOV', 'AVI', 'MKV', 'WEBM'].includes(k)) return 'video'
  if (['MP3', 'WAV', 'M4A', 'OGG'].includes(k)) return 'audio'
  if (k === 'MD') return 'md'
  if (['TXT', 'JSON', 'LOG', 'XML'].includes(k)) return 'text'
  return 'other'
}

export function FileKindIcon({ kind, size = 18 }: { kind: string; size?: number }) {
  const fam = familyOf(kind)
  const b = BADGES[fam]
  if (b) {
    return (
      <span
        role="img"
        aria-label={b.name}
        title={`${b.name} (.${kind.toLowerCase()})`}
        data-file-icon={fam}
        className="inline-flex shrink-0 items-center justify-center rounded-[3px] font-bold leading-none text-white"
        style={{ width: size, height: size, background: b.bg, fontSize: Math.max(6, Math.round(size * (b.label.length > 1 ? 0.34 : 0.6))) }}
      >
        {b.label}
      </span>
    )
  }
  const common = { size, 'data-file-icon': fam, className: 'shrink-0' } as const
  if (fam === 'image') return <FileImage {...common} className="shrink-0 text-violet-600" />
  if (fam === 'archive') return <FileArchive {...common} className="shrink-0 text-amber-600" />
  if (fam === 'video') return <FileVideo {...common} className="shrink-0 text-pink-600" />
  if (fam === 'audio') return <FileAudio {...common} className="shrink-0 text-teal-600" />
  if (fam === 'text') return <FileText {...common} className="shrink-0 text-slate-500" />
  return <File {...common} className="shrink-0 text-slate-400" />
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
