import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../../mock/store'
import type { Doc } from '../../mock/types'
import { FileKindIcon } from '../tasks/components/AttachStrip'
import { cardsFor } from '../tasks/docRules'
import { ROLE_ORDER } from '../tasks/labels'
import { canSeeTask } from '../tasks/selectors'
import { useDocViewer } from '../viewer/ViewerContext'
import { MidName } from './bits'
import { DocTable } from './DocTable'

/** YK-075: mọi tệp của các việc mình được xem, tìm một chỗ. */
export function DocsPage() {
  const { tasks, taskDocs, docs, docSeen, meId } = useStore()
  const { openViewer } = useDocViewer()
  const navigate = useNavigate()
  const entries = useMemo(
    () =>
      tasks
        .filter((t) => canSeeTask(t, meId))
        .flatMap((task) => ROLE_ORDER.flatMap((r) => cardsFor(taskDocs, docs, task.id, r, 'time').map((c) => ({ ...c, task }))))
        .sort((a, b) => Date.parse(b.doc.uploadedAt) - Date.parse(a.doc.uploadedAt)),
    [tasks, taskDocs, docs, meId],
  )
  const allowed = new Set(entries.flatMap((e) => [e.doc.id, ...e.older.map((o) => o.id)]))
  const recent = [...(docSeen?.[meId] ?? [])].reverse().filter((id) => allowed.has(id)).slice(0, 6).map((id) => docs.find((d) => d.id === id)).filter((d): d is Doc => !!d)
  return (
    <div className="flex h-full flex-col bg-slate-50 px-3 py-2 md:px-5">
      <div className="min-h-0 flex-1">
        <DocTable entries={entries} showTask title="Tài liệu" onOpenTask={(id) => navigate(`/giao-viec?viec=${id}`)} />
      </div>
      {recent.length > 0 && (
        <div data-docs-recent className="order-first mb-1.5 flex shrink-0 items-center gap-2 overflow-x-auto">
          <span className="shrink-0 text-xs font-semibold text-slate-500">Vừa xem</span>
          {recent.map((d, i) => (
            <button key={d.id} type="button" onClick={() => openViewer(recent.map((x) => x.id), i)} className="flex h-7 max-w-48 shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 text-xs hover:border-indigo-400">
              <FileKindIcon kind={d.kind} size={14} /> <MidName name={d.name} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
