import { ArrowDownUp, Upload } from 'lucide-react'
import { Fragment, useState } from 'react'
import { useDispatch, useStore } from '../../../mock/store'
import type { DocRole, Task } from '../../../mock/types'
import { useSessionState } from '../../../shared/useSessionState'
import { cardsFor, seriesDocIds, type DocSort } from '../docRules'
import { ROLE_ORDER } from '../labels'
import { applyDocRole, applyPrimaryDoc } from '../rules'
import { DocCard } from './DocCard'
import { HeadButton, SectionHead } from './SectionHead'
import { useDocViewer } from '../../viewer/ViewerContext'
import { UploadDocDialog } from './UploadDocDialog'

const SORT_LABELS: Record<DocSort, string> = { time: 'Thời gian tải', name: 'Tên A→Z' }

/**
 * YK-059: tệp của việc là một dải ô icon ở đầu thân panel. `inputFirst` (R-136): người làm thấy Đầu vào trước,
 * lãnh đạo và người giao thấy Kết quả trước.
 */
export function TaskDocs({ task, inputFirst }: { task: Task; inputFirst: boolean }) {
  const { taskDocs, docs } = useStore()
  const dispatch = useDispatch()
  const [sort, setSort] = useSessionState<DocSort>('sp007.docs.sort', 'time')
  const { openViewer } = useDocViewer()
  const [uploading, setUploading] = useState(false)
  const mineCount = taskDocs.filter((td) => td.taskId === task.id).length

  const first: DocRole = inputFirst ? 'DAU_VAO' : 'KET_QUA'
  const groups = [first, ...ROLE_ORDER.filter((r) => r !== first)]
    .map((role) => ({ role, cards: [...cardsFor(taskDocs, docs, task.id, role, sort)].sort((a, b) => Number(!!b.td.primary) - Number(!!a.td.primary)) }))
    .filter((g) => g.cards.length > 0)
  // R-106: danh sách xem theo đúng thứ tự hiển thị, gồm cả bản cũ của tài liệu nhiều phiên bản.
  const viewable = groups.flatMap((g) => g.cards.flatMap((c) => [c.doc, ...[...c.older].reverse()]))
  // R-149: mở trình xem với danh sách tài liệu của việc.
  const open = (docId: string) => openViewer(viewable.map((d) => d.id), Math.max(0, viewable.findIndex((d) => d.id === docId)))

  // R-108: cả chuỗi phiên bản cùng seriesId đổi vai trò / bị gỡ cùng nhau.
  const setRole = (docId: string, role: DocRole) =>
    dispatch({ type: 'SET_TASKDOCS', taskDocs: seriesDocIds(taskDocs, docs, task.id, docId).reduce((acc, id) => applyDocRole(acc, task.id, id, role), taskDocs) })

  return (
    <section aria-label="Tài liệu">
      <SectionHead title={<>Tài liệu <span className="font-normal text-slate-500">{groups.length ? `(${groups.reduce((n, g) => n + g.cards.length, 0)})` : 'chưa có'}</span></>}>
        {mineCount > 1 && (
          <HeadButton aria-label="Đổi cách sắp xếp tệp" title={`Sắp: ${SORT_LABELS[sort]}`} onClick={() => setSort(sort === 'time' ? 'name' : 'time')}>
            <ArrowDownUp size={14} />
          </HeadButton>
        )}
        <HeadButton onClick={() => setUploading(true)}><Upload size={14} /> Tải tệp</HeadButton>
      </SectionHead>
      {groups.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {groups.map(({ role, cards }) => (
            <Fragment key={role}>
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
            </Fragment>
          ))}
        </ul>
      )}
      {uploading && <UploadDocDialog taskId={task.id} onClose={() => setUploading(false)} />}
    </section>
  )
}
