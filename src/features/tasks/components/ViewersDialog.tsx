import { ME } from '../../../mock/demoToday'
import type { Conversation, Message, Task } from '../../../mock/types'
import { addMinutes, formatShortDateTime } from '../../../shared/format'
import { Modal } from '../../../shared/ui/Modal'
import { PersonName } from '../../people/PersonName'
import { relatedIdsOf } from '../selectors'

/** R-147 "Xem ai đã xem": người nhận tin và giờ xem (giờ xem trong hội thoại là dữ liệu mô phỏng). */
export function ViewersDialog({ message, taskId, tasks, conv, onClose }: { message: Message; taskId?: string; tasks: Task[]; conv?: Conversation; onClose: () => void }) {
  const task = taskId ? tasks.find((t) => t.id === taskId) : undefined
  const people = (task ? relatedIdsOf(task) : conv?.memberIds ?? []).filter((id) => id !== message.authorId)
  const rows = people.map((id, i) => {
    const seen = task ? task.viewedBy.find((v) => v.personId === id)?.at : id === ME ? message.at : addMinutes(message.at, 3 * (i + 1))
    return { id, seen }
  })
  return (
    <Modal title="Ai đã xem" width={420} onClose={onClose}>
      <ul data-viewers className="space-y-2">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-2 text-sm">
            <span className="min-w-0 flex-1"><PersonName id={r.id} variant="row" size={28} /></span>
            <span className={r.seen ? 'text-xs text-emerald-700' : 'text-xs text-slate-400'}>{r.seen ? `Đã xem ${formatShortDateTime(r.seen)}` : 'Chưa xem'}</span>
          </li>
        ))}
        {rows.length === 0 && <li className="text-sm text-slate-500">Chưa có ai khác trong cuộc trao đổi.</li>}
      </ul>
    </Modal>
  )
}
