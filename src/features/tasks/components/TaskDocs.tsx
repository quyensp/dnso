import { FileText, Star, Upload } from 'lucide-react'
import { useDispatch, useStore } from '../../../mock/store'
import type { DocRole, Task } from '../../../mock/types'
import { formatSize } from '../../../shared/format'
import { Badge } from '../../../shared/ui/Badge'
import { Button } from '../../../shared/ui/Button'
import { personName } from '../../../mock/directory'
import { ROLE_LABELS, ROLE_ORDER } from '../labels'
import { applyDocRole, applyPrimaryDoc } from '../rules'

export function TaskDocs({ task }: { task: Task }) {
  const { taskDocs, docs } = useStore()
  const dispatch = useDispatch()
  const mine = taskDocs.filter((td) => td.taskId === task.id)

  return (
    <section aria-label="Tài liệu" className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-800">Tài liệu</h3>
        <Button size="sm" onClick={() => dispatch({ type: 'UPLOAD_DOC', taskId: task.id })}>
          <Upload size={14} /> Tải tệp
        </Button>
      </div>
      {mine.length === 0 && <p className="text-sm text-slate-500">Chưa có tài liệu nào.</p>}
      {ROLE_ORDER.map((role) => {
        const items = mine.filter((td) => td.role === role)
        if (items.length === 0) return null
        return (
          <div key={role} data-role-group={role}>
            <p className="mb-1 text-xs font-semibold uppercase text-slate-500">{ROLE_LABELS[role]} ({items.length})</p>
            <ul className="space-y-1.5">
              {items.map((td) => {
                const doc = docs.find((d) => d.id === td.docId)
                if (!doc) return null
                return (
                  <li key={td.docId} data-doc-id={td.docId} className="rounded-lg border border-slate-200 bg-white p-2 text-sm">
                    <div className="flex items-start gap-2">
                      <FileText size={18} className="mt-0.5 shrink-0 text-slate-400" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{doc.name}</p>
                        <p className="text-xs text-slate-500">{doc.caption} · {doc.kind} · {formatSize(doc.sizeKb)} · {personName(doc.uploaderId)}</p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {td.primary && <Badge tone="bg-amber-100 text-amber-900"><Star size={11} /> Output chính</Badge>}
                          {td.source === 'TRAO_DOI' && <Badge tone="bg-sky-100 text-sky-800">Gửi trong trao đổi</Badge>}
                        </div>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Vai trò của ${doc.name}`}
                        value={td.role}
                        onChange={(e) => dispatch({ type: 'SET_TASKDOCS', taskDocs: applyDocRole(taskDocs, task.id, doc.id, e.target.value as DocRole) })}
                        className="h-7 rounded border border-slate-300 bg-white px-1.5 text-xs"
                      >
                        {ROLE_ORDER.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                      </select>
                      {td.role === 'KET_QUA' && !td.primary && (
                        <Button size="sm" onClick={() => dispatch({ type: 'SET_TASKDOCS', taskDocs: applyPrimaryDoc(taskDocs, task.id, doc.id) })}>
                          Đánh dấu Output chính
                        </Button>
                      )}
                      <button
                        type="button"
                        className="text-xs text-red-700 underline"
                        onClick={() => dispatch({ type: 'SET_TASKDOCS', taskDocs: taskDocs.filter((x) => !(x.taskId === task.id && x.docId === doc.id)) })}
                      >
                        Gỡ khỏi việc
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </section>
  )
}
