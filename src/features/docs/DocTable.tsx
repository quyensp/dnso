import { MoreHorizontal, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { personName, projectById } from '../../mock/directory'
import type { DocRole, Task } from '../../mock/types'
import { formatShortDateTime, normalize } from '../../shared/format'
import { FileKindIcon } from '../tasks/components/AttachStrip'
import { ROLE_LABELS, ROLE_ORDER } from '../tasks/labels'
import type { DocCard } from '../tasks/docRules'
import { useDocViewer } from '../viewer/ViewerContext'
import { DocTag, MidName } from './bits'
import { StandardizeDialog } from './DocDialogs'
import { useDocMenu } from './useDocMenu'
import { MOVE_ROLES, useMoveDocs } from './useMoveDocs'

export interface DocEntry extends DocCard {
  task: Task
}
const keyOf = (e: DocEntry) => `${e.task.id}|${e.doc.id}`
const flat = (s: string) => normalize(s).replace(/_/g, ' ')
const cell = 'border-t border-slate-100 px-2 py-1 align-middle'

function Row({ e, showTask, checked, onCheck, onView, onOpenTask }: { e: DocEntry; showTask: boolean; checked: boolean; onCheck: () => void; onView: (id: string) => void; onOpenTask?: (taskId: string) => void }) {
  const { doc, td, older, task } = e
  const m = useDocMenu({ task, doc, td, older, onView })
  return (
    <tr data-doc-row={doc.id} onContextMenu={m.cm.onContextMenu} className={checked ? 'bg-indigo-50' : 'hover:bg-slate-50'}>
      <td className={cell}><input type="checkbox" aria-label={`Chọn ${doc.name}`} checked={checked} onChange={onCheck} /></td>
      <td className={cell}>
        <button type="button" onClick={() => onView(doc.id)} className="flex w-full min-w-0 items-center gap-2 text-left">
          <FileKindIcon kind={doc.kind} size={20} />
          <span className="min-w-0 flex-1">
            <MidName name={doc.name} className="text-sm font-medium text-slate-800" />
            {doc.caption && <span className="block truncate text-xs text-slate-500">{doc.caption}</span>}
          </span>
          <DocTag doc={doc} td={td} />
          {older.length > 0 && <span className="shrink-0 text-xs text-slate-500">{older.length + 1} bản</span>}
        </button>
      </td>
      {showTask && (
        <td className={`${cell} hidden sm:table-cell`}>
          <button type="button" onClick={() => onOpenTask?.(task.id)} title={`${task.id} · ${task.name}`} className="block w-full truncate text-left text-sm text-indigo-700 hover:underline">{task.name}</button>
          <span className="block truncate text-xs text-slate-500">{task.id}{task.projectId ? ` · ${projectById.get(task.projectId)?.name}` : ''}</span>
        </td>
      )}
      <td className={`${cell} hidden text-xs sm:table-cell`}>{ROLE_LABELS[td.role]}</td>
      <td className={`${cell} hidden md:table-cell`}><span className="block truncate text-xs">{personName(doc.uploaderId)}</span></td>
      <td className={`${cell} hidden text-xs tabular-nums text-slate-600 sm:table-cell`}>{formatShortDateTime(doc.uploadedAt)}</td>
      <td className={cell}>
        <button type="button" aria-label={`Thao tác với ${doc.name}`} aria-haspopup="menu" onClick={m.cm.openFromButton} className="rounded p-1 text-slate-500 hover:bg-slate-200"><MoreHorizontal size={16} /></button>
        {m.ui}
      </td>
    </tr>
  )
}

/** YK-075: bảng tệp có tìm, lọc, chọn nhiều; dùng cho "Xem tất cả" của việc và trang Tài liệu. */
export function DocTable({ entries, showTask = false, initialRole = '', title, onOpenTask }: { entries: DocEntry[]; showTask?: boolean; initialRole?: DocRole | ''; title?: string; onOpenTask?: (taskId: string) => void }) {
  const { openViewer } = useDocViewer()
  const move = useMoveDocs()
  const [q, setQ] = useState('')
  const [role, setRole] = useState<DocRole | ''>(initialRole)
  const [by, setBy] = useState('')
  const [kind, setKind] = useState('')
  const [prj, setPrj] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const [std, setStd] = useState(false)

  const uploaders = useMemo(() => [...new Set(entries.map((e) => e.doc.uploaderId))].sort((a, b) => personName(a).localeCompare(personName(b), 'vi')), [entries])
  const kinds = useMemo(() => [...new Set(entries.map((e) => e.doc.kind))].sort(), [entries])
  const prjs = useMemo(() => [...new Set(entries.map((e) => e.task.projectId).filter((x): x is string => !!x))], [entries])
  const words = flat(q.trim()).split(/\s+/).filter(Boolean)
  const rows = entries.filter((e) => {
    if (role && e.td.role !== role) return false
    if (by && e.doc.uploaderId !== by) return false
    if (kind && e.doc.kind !== kind) return false
    if (prj && e.task.projectId !== prj) return false
    const hay = flat(`${e.doc.name} ${e.doc.originalName ?? ''} ${e.doc.caption} ${personName(e.doc.uploaderId)} ${ROLE_LABELS[e.td.role]} ${showTask ? `${e.task.id} ${e.task.name} ${projectById.get(e.task.projectId ?? '')?.name ?? ''}` : ''}`)
    return words.every((w) => hay.includes(w))
  })
  const sel = rows.filter((e) => picked.includes(keyOf(e)))
  const viewIds = [...new Set(rows.flatMap((e) => [e.doc.id, ...[...e.older].reverse().map((o) => o.id)]))]
  const view = (id: string) => openViewer(viewIds, Math.max(0, viewIds.indexOf(id)))
  const act = 'h-8 rounded-md border border-slate-300 bg-white px-2.5 text-sm hover:bg-slate-50'
  const select = 'h-8 max-w-40 rounded-md border border-slate-300 bg-white px-1.5 text-sm'

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex min-h-10 flex-wrap items-center gap-2 pb-2">
        {title && <h1 className="mr-1 text-lg font-bold">{title}</h1>}
        {sel.length > 0 ? (
          <div data-doc-bulk className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold">Đã chọn {sel.length}</span>
            <span className="text-sm text-slate-600">Chuyển sang:</span>
            {MOVE_ROLES.map((r) => (
              <button key={r} type="button" data-bulk-role={r} className={act} onClick={() => { move(sel.map((e) => ({ task: e.task, docId: e.doc.id })), r); setPicked([]) }}>{ROLE_LABELS[r]}</button>
            ))}
            <button type="button" data-bulk-name className={act} onClick={() => setStd(true)}>Chuẩn hóa tên</button>
            <button type="button" className="text-sm text-slate-600 hover:underline" onClick={() => setPicked([])}>Bỏ chọn</button>
          </div>
        ) : (
          <>
            <div className="relative min-w-48 flex-1">
              <Search size={16} className="absolute left-2.5 top-2 text-slate-400" />
              <input data-doc-search value={q} onChange={(e) => setQ(e.target.value)} placeholder={showTask ? 'Tìm tên tệp, chú thích, người gửi, công việc, dự án' : 'Tìm tên tệp, chú thích, người gửi'} aria-label="Tìm tệp" className="h-8 w-full rounded-md border border-slate-300 bg-white pl-8 pr-2 text-sm" />
            </div>
            <select aria-label="Nhóm" value={role} onChange={(e) => setRole(e.target.value as DocRole | '')} className={select}>
              <option value="">Mọi nhóm</option>
              {ROLE_ORDER.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </select>
            {showTask && prjs.length > 1 && (
              <select aria-label="Dự án" value={prj} onChange={(e) => setPrj(e.target.value)} className={select}>
                <option value="">Mọi dự án</option>
                {prjs.map((p) => <option key={p} value={p}>{projectById.get(p)?.name}</option>)}
              </select>
            )}
            <select aria-label="Người gửi" value={by} onChange={(e) => setBy(e.target.value)} className={select}>
              <option value="">Mọi người gửi</option>
              {uploaders.map((p) => <option key={p} value={p}>{personName(p)}</option>)}
            </select>
            <select aria-label="Loại tệp" value={kind} onChange={(e) => setKind(e.target.value)} className={select}>
              <option value="">Mọi loại</option>
              {kinds.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
          </>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto rounded-md border border-slate-200 bg-white">
        <table className="w-full table-fixed">
          <thead className="sticky top-0 z-[1] bg-slate-50 text-left text-xs text-slate-500">
            <tr>
              <th className="w-9 px-2 py-1.5"><input type="checkbox" aria-label="Chọn tất cả" checked={rows.length > 0 && sel.length === rows.length} onChange={() => setPicked(sel.length === rows.length ? [] : rows.map(keyOf))} /></th>
              <th className="px-2 font-medium">Tệp ({rows.length})</th>
              {showTask && <th className="hidden w-[28%] px-2 font-medium sm:table-cell">Công việc</th>}
              <th className="hidden w-24 px-2 font-medium sm:table-cell">Nhóm</th>
              <th className="hidden w-36 px-2 font-medium md:table-cell">Người gửi</th>
              <th className="hidden w-24 px-2 font-medium sm:table-cell">Ngày gửi</th>
              <th className="w-11" />
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => (
              <Row key={keyOf(e)} e={e} showTask={showTask} checked={picked.includes(keyOf(e))} onCheck={() => setPicked(picked.includes(keyOf(e)) ? picked.filter((x) => x !== keyOf(e)) : [...picked, keyOf(e)])} onView={view} onOpenTask={onOpenTask} />
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-6 text-center text-sm text-slate-500">Không có tệp phù hợp.</p>}
      </div>
      {std && <StandardizeDialog docs={sel.flatMap((e) => [e.doc, ...e.older])} onClose={() => { setStd(false); setPicked([]) }} />}
    </div>
  )
}
