import type { Task } from '../../../mock/types'
import { formatDate } from '../../../shared/format'
import { PersonName } from '../../people/PersonName'
import { Badge } from '../../../shared/ui/Badge'
import { PRIORITY_LABELS, PRIORITY_TONE, STATUS_LABELS, STATUS_TONE } from '../labels'
import { dependencyCell, isOverdue, type DataCtx } from '../selectors'

/**
 * R-120: thông tin mặt trước của một việc, giống nhau ở mọi kiểu xem:
 * phụ trách, hạn (nhãn quá hạn), trạng thái, ưu tiên, ô Phụ thuộc (R-07).
 */
export function TaskFacts({ task, ctx, showStatus = true, oneLine = false, interactive = true }: { task: Task; ctx: DataCtx; showStatus?: boolean; oneLine?: boolean; interactive?: boolean }) {
  const over = isOverdue(task)
  const deps = dependencyCell(task, ctx)
  return (
    <div data-facts className={`flex items-center gap-x-2 gap-y-1 text-xs text-slate-600 ${oneLine ? 'flex-nowrap overflow-hidden whitespace-nowrap' : 'flex-wrap'}`}>
      <PersonName id={task.ownerId} variant="chip" size={20} interactive={interactive} />
      <span className={over ? 'font-semibold text-red-700' : ''}>
        {task.due ? `Hạn ${formatDate(task.due)}` : 'Chưa có hạn'}
        {over && ' · Quá hạn'}
      </span>
      {showStatus && <Badge tone={STATUS_TONE[task.status]}>{STATUS_LABELS[task.status]}</Badge>}
      <Badge tone={PRIORITY_TONE[task.priority]}>{PRIORITY_LABELS[task.priority]}</Badge>
      {deps.map((d) => <span key={d.text + (d.ownerId ?? '')} className="rounded bg-slate-100 px-1.5 py-0.5">{d.text}{d.ownerId && <PersonName id={d.ownerId} variant="inline" interactive={false} />}</span>)}
    </div>
  )
}
