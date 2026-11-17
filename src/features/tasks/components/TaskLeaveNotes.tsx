import { useNavigate } from 'react-router-dom'
import { DEMO_NOW } from '../../../mock/demoToday'
import { useStore } from '../../../mock/store'
import type { Task } from '../../../mock/types'
import { dayNumber } from '../../../shared/format'
import { LEAVE_STATUS_LABELS, TYPE_LABELS, isLeaveAbsence, leaveDueWarning, leaveSpanLabel } from '../../hr/leaveRules'
import { PersonName } from '../../people/PersonName'
import { isClosed } from '../rules'

/**
 * R-144: nối công việc với đơn từ trong panel 002.
 * (a) cảnh báo khi hạn rơi vào ngày nghỉ của người phụ trách; (d) "Bàn giao tạm cho <tên> dd–dd/mm" cho việc đang mở của người nghỉ;
 * liên kết hai chiều việc ↔ đơn (đơn có `taskId` của việc này).
 */
export function TaskLeaveNotes({ task }: { task: Task }) {
  const { leaveRequests } = useStore()
  const navigate = useNavigate()
  const today = dayNumber(DEMO_NOW)
  const open = !isClosed(task.status)
  const warn = open ? leaveDueWarning(leaveRequests, task.ownerId, task.due) : null
  const handovers = open
    ? leaveRequests.filter((r) => r.senderId === task.ownerId && isLeaveAbsence(r) && r.handoverId && dayNumber(r.to!) >= today)
    : []
  const linked = leaveRequests.filter((r) => r.taskId === task.id)
  if (!warn && handovers.length === 0 && linked.length === 0) return null
  const row = 'flex flex-wrap items-center gap-x-1.5 text-sm'
  return (
    <div data-leave-notes className="space-y-1 px-4 pt-3">
      {warn && <p data-leave-warning role="alert" className="rounded-md bg-amber-100 px-3 py-1.5 text-sm font-medium text-amber-900">{warn}</p>}
      {handovers.map((r) => (
        <p key={r.id} data-handover className={`${row} rounded-md bg-slate-100 px-3 py-1.5 text-slate-800`}>
          Bàn giao tạm cho <PersonName id={r.handoverId!} variant="chip" size={20} /> {leaveSpanLabel(r).replace('Nghỉ ', '')}
        </p>
      ))}
      {linked.map((r) => (
        <p key={r.id} className={`${row} text-slate-700`}>
          Đơn liên quan:
          <button type="button" data-linked-request={r.id} onClick={() => navigate(`/don-tu?don=${r.id}`)} className="font-medium text-indigo-700 hover:underline">
            {r.id} · {TYPE_LABELS[r.type]} · {LEAVE_STATUS_LABELS[r.status]}
          </button>
        </p>
      ))}
    </div>
  )
}
