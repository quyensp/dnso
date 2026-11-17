import { Paperclip } from 'lucide-react'
import { messages } from '../../../mock/messages'
import { personName } from '../../../mock/directory'
import { useStore } from '../../../mock/store'
import type { Task } from '../../../mock/types'
import { formatDateTime } from '../../../shared/format'
import { Avatar } from '../../../shared/ui/Avatar'

/** Trao đổi chỉ đọc. Tin nhắn trỏ tới tệp vẫn hiện tên tệp dù tệp đã gỡ khỏi việc (R-63). */
export function TaskDiscussion({ task }: { task: Task }) {
  const { docs } = useStore()
  const list = messages.filter((m) => m.taskId === task.id)
  return (
    <section aria-label="Trao đổi" className="space-y-2">
      <h3 className="text-sm font-semibold text-slate-800">Trao đổi</h3>
      {list.length === 0 && <p className="text-sm text-slate-500">Chưa có trao đổi nào.</p>}
      <ul className="space-y-3">
        {list.map((m) => {
          const doc = docs.find((d) => d.id === m.docId)
          return (
            <li key={m.id} className="flex gap-2">
              <Avatar name={personName(m.authorId)} id={m.authorId} size={28} />
              <div className="min-w-0">
                <p className="text-xs text-slate-500"><strong className="text-slate-800">{personName(m.authorId)}</strong> · {formatDateTime(m.at)}</p>
                <p className="text-sm">{m.text}</p>
                {doc && (
                  <p className="mt-1 inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-1 text-xs text-slate-700">
                    <Paperclip size={12} /> {doc.name}
                  </p>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      <p className="text-xs text-slate-400">Chỉ đọc trong bản demo.</p>
    </section>
  )
}
