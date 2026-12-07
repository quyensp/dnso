import { Download, MessageSquare, MoreHorizontal, Pin, Upload } from 'lucide-react'
import { personName, unitById } from '../../../mock/directory'
import type { Doc, Task, TaskDoc } from '../../../mock/types'
import { formatDate, formatShortDate, formatSize } from '../../../shared/format'
import { DocTag, MidName } from '../../docs/bits'
import { useDocMenu } from '../../docs/useDocMenu'
import { ROLE_LABELS } from '../labels'
import { FileKindIcon } from './AttachStrip'

const ver = (n: number) => `v${String(n).padStart(2, '0')}`
const docMeta = (d: Doc) => `${unitById.get(d.unitId)?.name ?? d.unitId} · ${personName(d.uploaderId)} · ${formatDate(d.uploadedAt)} · ${ver(d.version)}`

/** Kéo tệp giữa các nhóm (YK-078). */
export const DOC_DRAG = 'application/x-sp007-doc'

interface Props {
  task: Task
  doc: Doc
  td: TaskDoc
  older: Doc[]
  onView: (docId: string) => void
}

const tipOf = (doc: Doc, td: TaskDoc) => [doc.name, doc.caption, `${doc.kind} · ${formatSize(doc.sizeKb)}`, docMeta(doc), td.source === 'TRAO_DOI' ? 'Gửi trong trao đổi' : ''].filter(Boolean).join('\n')

/** YK-059: ô tệp kiểu Explorer/Bitrix24, dùng khi việc có ít tệp. */
export function DocCard({ task, doc, td, older, onView }: Props) {
  const m = useDocMenu({ task, doc, td, older, onView })
  const act = 'absolute top-0.5 inline-flex size-6 items-center justify-center rounded text-slate-500 hover:bg-slate-200 hover:text-slate-800'
  return (
    <li data-doc-id={doc.id} tabIndex={-1} onContextMenu={m.cm.onContextMenu} onKeyDown={m.cm.onKeyDown} className="relative w-[104px] rounded-lg border border-slate-200 bg-white hover:border-indigo-400 hover:bg-slate-50">
      <button type="button" data-doc-tile title={tipOf(doc, td)} onClick={() => onView(doc.id)} className="flex h-[86px] w-full flex-col items-center gap-1 rounded-lg px-1.5 pt-1.5 text-center">
        <FileKindIcon kind={doc.kind} size={28} />
        <span className="line-clamp-2 w-full text-[11px] font-medium leading-[14px] text-slate-800 [overflow-wrap:anywhere]">{doc.name}</span>
        <span className={`mt-auto flex w-full items-center justify-center gap-1 pb-1 text-[10px] leading-3 ${td.role === 'KET_QUA' ? 'font-semibold text-emerald-700' : td.role === 'DAU_VAO' ? 'font-semibold text-indigo-700' : 'text-slate-500'}`}>
          <span className="truncate">{ROLE_LABELS[td.role]}{older.length > 0 ? ` · ${ver(doc.version)}` : ''}</span>
          <DocTag doc={doc} td={td} />
        </span>
      </button>
      <button type="button" aria-label={`Tải về ${doc.name}`} title="Tải về" onClick={m.download} className={`${act} left-0.5`}><Download size={14} /></button>
      <button type="button" aria-label="Thao tác với tệp" title="Thao tác khác" aria-haspopup="menu" onClick={m.cm.openFromButton} className={`${act} right-0.5`}><MoreHorizontal size={15} /></button>
      {m.ui}
    </li>
  )
}

/** YK-075: dòng tệp gọn, dùng khi việc có nhiều tệp. Bấm để xem; rê chuột hiện thao tác nhanh. */
export function DocLine({ task, doc, td, older, onView }: Props) {
  const m = useDocMenu({ task, doc, td, older, onView })
  const act = 'inline-flex size-6 items-center justify-center rounded text-slate-600 hover:bg-slate-200 hover:text-slate-900'
  const sub = [older.length > 0 ? `${older.length + 1} bản` : '', doc.caption || formatShortDate(doc.uploadedAt)].filter(Boolean).join(' · ')
  return (
    <li
      data-doc-id={doc.id}
      tabIndex={-1}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(DOC_DRAG, doc.id)
        e.dataTransfer.effectAllowed = 'move'
      }}
      onContextMenu={m.cm.onContextMenu}
      onKeyDown={m.cm.onKeyDown}
      className="group relative rounded focus-within:bg-slate-100 hover:bg-slate-100"
    >
      <button type="button" data-doc-line title={tipOf(doc, td)} onClick={() => onView(doc.id)} className="flex w-full min-w-0 items-center gap-1.5 px-1 py-0.5 text-left [@media(hover:none)]:pr-8">
        <FileKindIcon kind={doc.kind} size={18} />
        <span className="min-w-0 flex-1">
          <MidName name={doc.name} className="text-xs font-medium leading-4 text-slate-800" />
          <span className="flex min-w-0 items-center gap-1 text-[11px] leading-[14px] text-slate-500">
            {td.pinned && <Pin size={10} className="shrink-0 text-indigo-600" aria-label="Đã ghim" />}
            <DocTag doc={doc} td={td} />
            <span className="truncate">{sub}</span>
          </span>
        </span>
      </button>
      <span className="absolute right-0.5 top-1/2 flex -translate-y-1/2 rounded bg-slate-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100">
        <button type="button" aria-label={`Tải về ${doc.name}`} title="Tải về" onClick={m.download} className={`${act} [@media(hover:none)]:hidden`}><Download size={14} /></button>
        <button type="button" aria-label={`Tải bản mới của ${doc.name}`} title="Tải bản mới" onClick={m.uploadNew} className={`${act} [@media(hover:none)]:hidden`}><Upload size={14} /></button>
        <button type="button" data-doc-to-chat aria-label={`Gửi ${doc.name} vào trao đổi`} title="Gửi vào trao đổi" onClick={m.sendToChat} className={`${act} [@media(hover:none)]:hidden`}><MessageSquare size={14} /></button>
        <button type="button" aria-label="Thao tác với tệp" title="Thao tác khác" aria-haspopup="menu" onClick={m.cm.openFromButton} className={act}><MoreHorizontal size={15} /></button>
      </span>
      {m.ui}
    </li>
  )
}
