import { ArrowDownUp, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useDispatch, useStore } from '../../../mock/store'
import type { DocRole, Task } from '../../../mock/types'
import { Button } from '../../../shared/ui/Button'
import { useSessionState } from '../../../shared/useSessionState'
import { cardsFor, seriesDocIds, type DocSort } from '../docRules'
import { ROLE_LABELS, ROLE_ORDER } from '../labels'
import { applyDocRole, applyPrimaryDoc } from '../rules'
import { DocCard } from './DocCard'
import { FileViewer } from './FileViewer'
import { UploadDocDialog } from './UploadDocDialog'

const SORT_LABELS: Record<DocSort, string> = { time: 'Thời gian tải', name: 'Tên A→Z' }

const DROP_ROLES: DocRole[] = ['DAU_VAO', 'DANG_LAM', 'KET_QUA', 'THAM_KHAO']

export function TaskDocs({ task, fileDrag = false, onDropFiles }: { task: Task; fileDrag?: boolean; onDropFiles?: (role: DocRole, files: { name: string; sizeKb: number }[]) => void }) {
  const { taskDocs, docs } = useStore()
  const dispatch = useDispatch()
  const [sort, setSort] = useSessionState<DocSort>('sp007.docs.sort', 'time')
  const [viewIndex, setViewIndex] = useState<number | null>(null)
  const [uploading, setUploading] = useState(false)
  useEffect(() => {
    if (fileDrag) document.querySelector('section[aria-label="Tài liệu"]')?.scrollIntoView({ block: 'center' })
  }, [fileDrag])
  const mineCount = taskDocs.filter((td) => td.taskId === task.id).length

  const groups = ROLE_ORDER.map((role) => ({ role, cards: cardsFor(taskDocs, docs, task.id, role, sort) })).filter((g) => g.cards.length > 0)
  // R-106: danh sách xem theo đúng thứ tự hiển thị, gồm cả bản cũ của tài liệu nhiều phiên bản.
  const viewable = groups.flatMap((g) => g.cards.flatMap((c) => [c.doc, ...[...c.older].reverse()]))
  const open = (docId: string) => setViewIndex(Math.max(0, viewable.findIndex((d) => d.id === docId)))

  // R-108: cả chuỗi phiên bản cùng seriesId đổi vai trò / bị gỡ cùng nhau.
  const setRole = (docId: string, role: DocRole) =>
    dispatch({ type: 'SET_TASKDOCS', taskDocs: seriesDocIds(taskDocs, docs, task.id, docId).reduce((acc, id) => applyDocRole(acc, task.id, id, role), taskDocs) })

  return (
    <section aria-label="Tài liệu" className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-800">Tài liệu</h3>
        <div className="flex items-center gap-2">
          {mineCount > 1 && (
            <Button size="sm" aria-label="Đổi cách sắp xếp tệp" onClick={() => setSort(sort === 'time' ? 'name' : 'time')}>
              <ArrowDownUp size={14} /> Sắp: {SORT_LABELS[sort]}
            </Button>
          )}
          <Button size="sm" onClick={() => setUploading(true)}>
            <Upload size={14} /> Tải tệp
          </Button>
        </div>
      </div>
      {fileDrag && (
        <div data-drop-zones className="grid grid-cols-2 gap-2">
          {DROP_ROLES.map((role) => (
            <div
              key={role}
              data-drop-zone={role}
              onDragOver={(e) => { e.preventDefault(); e.stopPropagation() }}
              onDrop={(e) => {
                e.preventDefault()
                e.stopPropagation()
                onDropFiles?.(role, Array.from(e.dataTransfer.files).map((f) => ({ name: f.name, sizeKb: Math.max(1, Math.round(f.size / 1024)) })))
              }}
              className="flex h-16 items-center justify-center rounded-lg border-2 border-dashed border-indigo-400 bg-indigo-50 text-sm font-semibold text-indigo-800"
            >
              Thả vào {ROLE_LABELS[role]}
            </div>
          ))}
        </div>
      )}
      {mineCount === 0 && <p className="text-sm text-slate-500">Chưa có tài liệu nào.</p>}
      {groups.map(({ role, cards }) => (
        <div key={role} data-role-group={role}>
          <p className="mb-1 text-xs font-semibold uppercase text-slate-500">{ROLE_LABELS[role]} ({cards.length})</p>
          <ul className="space-y-1.5">
            {cards.map((c) => (
              <DocCard
                key={c.doc.id}
                doc={c.doc}
                td={c.td}
                older={c.older}
                onView={open}
                onRole={setRole}
                onPrimary={(id) => dispatch({ type: 'SET_TASKDOCS', taskDocs: applyPrimaryDoc(taskDocs, task.id, id) })}
                onRemove={(id) => {
                  const ids = seriesDocIds(taskDocs, docs, task.id, id)
                  dispatch({ type: 'SET_TASKDOCS', taskDocs: taskDocs.filter((x) => !(x.taskId === task.id && ids.includes(x.docId))) })
                }}
              />
            ))}
          </ul>
        </div>
      ))}
      {viewIndex !== null && <FileViewer files={viewable} index={viewIndex} onIndex={setViewIndex} onClose={() => setViewIndex(null)} />}
      {uploading && <UploadDocDialog taskId={task.id} onClose={() => setUploading(false)} />}
    </section>
  )
}
