import { CornerUpLeft, ListPlus, Paperclip } from 'lucide-react'
import { ME } from '../../../mock/demoToday'
import { personName } from '../../../mock/directory'
import { useDispatch, useStore } from '../../../mock/store'
import type { Message, Task } from '../../../mock/types'
import { formatDateTime } from '../../../shared/format'
import { Avatar } from '../../../shared/ui/Avatar'
import { useToast } from '../../../shared/ui/Toast'
import { buildSubtaskFromMessage, firstLine, formatTaskId, splitMentions } from '../rules'
import type { TaskUrlState } from '../useTaskUrlState'

interface Props {
  task: Task
  message: Message
  /** Tin liền trước (nếu có) để quyết định có hiện tên không (R-88). */
  showHeader: boolean
  highlighted: boolean
  onReply: (m: Message) => void
  onJump: (id: string) => void
  onOpenFile: (docId: string) => void
  url: TaskUrlState
}

/** Một tin trong tab Trao đổi: khối trích, nội dung, chip tệp, Đã nhận, Trả lời, Tạo việc nhỏ. */
export function MessageItem({ task, message: m, showHeader, highlighted, onReply, onJump, onOpenFile, url }: Props) {
  const { messages, docs, nextTaskNum } = useStore()
  const dispatch = useDispatch()
  const toast = useToast()
  const doc = docs.find((d) => d.id === m.docId)
  const original = m.replyToId ? messages.find((x) => x.id === m.replyToId) : undefined
  const mentionNames = m.mentionIds.map((id) => personName(id))
  const mentionsMe = m.mentionIds.includes(ME)
  const acked = m.ackIds.includes(ME)

  /** R-85: dùng đường tạo việc nhỏ của R-51, chỉ khác nguồn. */
  const createSubtask = () => {
    const id = formatTaskId(nextTaskNum)
    dispatch({ type: 'ADD_SUBTASK_FROM_MESSAGE', task: buildSubtaskFromMessage(task, m, id), messageId: m.id })
    toast({ title: `Đã tạo việc nhỏ ${id}`, action: { label: 'Xem việc', onClick: () => url.openTask(id, true) } })
  }

  return (
    <li
      data-msg-id={m.id}
      className={`flex gap-2 rounded-md px-1.5 py-1 transition-colors ${showHeader ? 'mt-2' : ''} ${
        mentionsMe ? 'border-l-4 border-amber-400 bg-amber-50/60' : 'border-l-4 border-transparent'
      } ${highlighted ? 'bg-yellow-100 ring-2 ring-yellow-300' : ''}`}
    >
      {showHeader ? <Avatar name={personName(m.authorId)} id={m.authorId} size={28} /> : <span className="w-7 shrink-0" />}
      <div className="min-w-0 flex-1">
        {showHeader && (
          <p className="text-xs text-slate-500">
            <strong className="text-slate-800">{personName(m.authorId)}</strong> · {formatDateTime(m.at)}
            {mentionsMe && <span className="ml-2 rounded bg-amber-200 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900">Nhắc bạn</span>}
          </p>
        )}
        {!showHeader && mentionsMe && (
          <p className="text-xs"><span className="rounded bg-amber-200 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900">Nhắc bạn</span></p>
        )}
        {m.replyToId &&
          (original ? (
            <button
              type="button"
              onClick={() => onJump(original.id)}
              className="mb-1 block w-full rounded border-l-4 border-indigo-300 bg-slate-100 px-2 py-1 text-left text-xs text-slate-600 hover:bg-slate-200"
            >
              <strong className="text-slate-800">{personName(original.authorId)}</strong>
              <span className="block truncate">{firstLine(original.text)}</span>
            </button>
          ) : (
            <p className="mb-1 rounded border-l-4 border-slate-300 bg-slate-100 px-2 py-1 text-xs italic text-slate-500">Tin gốc không còn</p>
          ))}
        <p className="whitespace-pre-wrap break-words text-sm">
          {splitMentions(m.text, mentionNames).map((seg, i) => (seg.mention ? <strong key={i} className="font-bold text-indigo-800">{seg.text}</strong> : <span key={i}>{seg.text}</span>))}
        </p>
        {doc && (
          <button
            type="button"
            title="Mở trong Tài liệu"
            onClick={() => onOpenFile(doc.id)}
            className="mt-1 inline-flex max-w-full items-center gap-1 rounded bg-slate-100 px-2 py-1 text-xs text-slate-700 hover:bg-slate-200"
          >
            <Paperclip size={12} className="shrink-0" /> <span className="truncate">{doc.name}</span>
          </button>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <button
            type="button"
            aria-pressed={acked}
            title={m.ackIds.length > 0 ? m.ackIds.map((id) => personName(id)).join(', ') : 'Chưa ai bấm Đã nhận'}
            onClick={() => dispatch({ type: 'TOGGLE_ACK', messageId: m.id, personId: ME })}
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 ${acked ? 'border-indigo-400 bg-indigo-50 text-indigo-800' : 'border-slate-300 text-slate-600 hover:bg-slate-50'}`}
          >
            <span aria-hidden>👍</span> Đã nhận{m.ackIds.length > 0 && <span className="font-semibold">{m.ackIds.length}</span>}
          </button>
          <button type="button" onClick={() => onReply(m)} className="inline-flex items-center gap-1 text-slate-600 hover:text-indigo-700">
            <CornerUpLeft size={12} /> Trả lời
          </button>
          {!task.parentId &&
            (m.fromSubtaskId ? (
              <button type="button" onClick={() => url.openTask(m.fromSubtaskId!, true)} className="font-medium text-indigo-700 hover:underline">
                → {m.fromSubtaskId}
              </button>
            ) : (
              <button type="button" onClick={createSubtask} className="inline-flex items-center gap-1 text-slate-600 hover:text-indigo-700">
                <ListPlus size={12} /> Tạo việc nhỏ
              </button>
            ))}
        </div>
      </div>
    </li>
  )
}
