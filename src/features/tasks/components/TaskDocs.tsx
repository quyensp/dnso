import { ArrowDownUp, Upload } from 'lucide-react'
import { useState } from 'react'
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

/**
 * `onlyRole`: chỉ hiện một nhóm vai trò (khối "Đầu vào" đứng trước Kết quả cho người làm, R-136); `exceptRole`: bỏ nhóm đó.
 * Bản `onlyRole` không có nút Tải tệp / Sắp xếp.
 */
export function TaskDocs({ task, onlyRole, exceptRole }: { task: Task; onlyRole?: DocRole; exceptRole?: DocRole }) {
  const { taskDocs, docs } = useStore()
  const dispatch = useDispatch()
  const [sort, setSort] = useSessionState<DocSort>('sp007.docs.sort', 'time')
  const [viewIndex, setViewIndex] = useState<number | null>(null)
  const [uploading, setUploading] = useState(false)
  const mineCount = taskDocs.filter((td) => td.taskId === task.id).length

  const groups = ROLE_ORDER.filter((r) => (!onlyRole || r === onlyRole) && r !== exceptRole)
    .map((role) => ({ role, cards: cardsFor(taskDocs, docs, task.id, role, sort) }))
    .filter((g) => g.cards.length > 0)
  if (onlyRole && groups.length === 0) return null
  // R-106: danh sách xem theo đúng thứ tự hiển thị, gồm cả bản cũ của tài liệu nhiều phiên bản.
  const viewable = groups.flatMap((g) => g.cards.flatMap((c) => [c.doc, ...[...c.older].reverse()]))
  const open = (docId: string) => setViewIndex(Math.max(0, viewable.findIndex((d) => d.id === docId)))

  // R-108: cả chuỗi phiên bản cùng seriesId đổi vai trò / bị gỡ cùng nhau.
  const setRole = (docId: string, role: DocRole) =>
    dispatch({ type: 'SET_TASKDOCS', taskDocs: seriesDocIds(taskDocs, docs, task.id, docId).reduce((acc, id) => applyDocRole(acc, task.id, id, role), taskDocs) })

  return (
    <section aria-label={onlyRole ? 'Tài liệu Đầu vào' : 'Tài liệu'} data-docs-block={onlyRole ?? 'all'} className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-800">{onlyRole ? 'Tài liệu Đầu vào' : 'Tài liệu'}</h3>
        {!onlyRole && <div className="flex items-center gap-2">
          {mineCount > 1 && (
            <Button size="sm" aria-label="Đổi cách sắp xếp tệp" onClick={() => setSort(sort === 'time' ? 'name' : 'time')}>
              <ArrowDownUp size={14} /> Sắp: {SORT_LABELS[sort]}
            </Button>
          )}
          <Button size="sm" onClick={() => setUploading(true)}>
            <Upload size={14} /> Tải tệp
          </Button>
        </div>}
      </div>
      {!onlyRole && mineCount === 0 && <p className="text-sm text-slate-500">Chưa có tài liệu nào.</p>}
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
      {!onlyRole && uploading && <UploadDocDialog taskId={task.id} onClose={() => setUploading(false)} />}
    </section>
  )
}
