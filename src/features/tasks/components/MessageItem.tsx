import { Copy, CornerUpLeft, ListPlus, Paperclip, ThumbsUp } from 'lucide-react'
import { ME } from '../../../mock/demoToday'
import { personName } from '../../../mock/directory'
import { useDispatch, useStore } from '../../../mock/store'
import type { Message } from '../../../mock/types'
import { copyText } from '../../../shared/clipboard'
import { formatDateTime } from '../../../shared/format'
import { Avatar } from '../../../shared/ui/Avatar'
import { MoreButton, useContextMenu } from '../../../shared/ui/ContextMenu'
import { useToast } from '../../../shared/ui/Toast'
import { firstLine, splitMentions } from '../rules'

export interface CreateAction {
  /** "Tạo việc nhỏ" trong việc, "Tạo việc từ tin nhắn" ở Nhắn tin. */
  label: string
  run: () => void
}

interface Props {
  message: Message
  /** R-88: hiện tên khi khác người trước hoặc cách quá 5 phút. */
  showHeader: boolean
  highlighted: boolean
  onReply: (m: Message) => void
  onJump: (id: string) => void
  onOpenFile: (docId: string) => void
  /** Null khi không áp dụng (việc nhỏ, R-53). Ẩn nếu tin đã tạo việc. */
  create: CreateAction | null
  /** Bấm nhãn "→ T-0xx". */
  onOpenCreated: (taskId: string) => void
}

/** Một tin: khối trích, nội dung chọn/sao chép được, chip tệp, Đã nhận, Trả lời, menu (R-81…R-85, R-101, R-109). */
export function MessageItem({ message: m, showHeader, highlighted, onReply, onJump, onOpenFile, create, onOpenCreated }: Props) {
  const { messages, docs } = useStore()
  const dispatch = useDispatch()
  const toast = useToast()
  const doc = docs.find((d) => d.id === m.docId)
  const original = m.replyToId ? messages.find((x) => x.id === m.replyToId) : undefined
  const mentionNames = m.mentionIds.map((id) => personName(id))
  const mentionsMe = m.mentionIds.includes(ME)
  const acked = m.ackIds.includes(ME)
  const ack = () => dispatch({ type: 'TOGGLE_ACK', messageId: m.id, personId: ME })
  const copy = async () => toast({ title: (await copyText(m.text)) ? 'Đã sao chép' : 'Bôi đen để sao chép' })
  const canCreate = create && !m.fromSubtaskId

  const cm = useContextMenu(() => [
    { label: 'Trả lời', icon: <CornerUpLeft size={14} />, onClick: () => onReply(m) },
    { label: 'Đã nhận', icon: <ThumbsUp size={14} />, onClick: ack },
    { label: 'Sao chép', icon: <Copy size={14} />, onClick: copy },
    ...(canCreate ? [{ label: create.label, icon: <ListPlus size={14} />, onClick: create.run }] : []),
  ])

  return (
    <li
      data-msg-id={m.id}
      onContextMenu={cm.onContextMenu}
      className={`group flex gap-2 rounded-md px-1.5 py-1 transition-colors ${showHeader ? 'mt-2' : ''} ${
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
        <p className="select-text whitespace-pre-wrap break-words text-sm" data-msg-text>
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
            onClick={ack}
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 ${acked ? 'border-indigo-400 bg-indigo-50 text-indigo-800' : 'border-slate-300 text-slate-600 hover:bg-slate-50'}`}
          >
            <span aria-hidden>👍</span> Đã nhận{m.ackIds.length > 0 && <span className="font-semibold">{m.ackIds.length}</span>}
          </button>
          <button type="button" onClick={() => onReply(m)} className="inline-flex items-center gap-1 text-slate-600 hover:text-indigo-700">
            <CornerUpLeft size={12} /> Trả lời
          </button>
          {create &&
            (m.fromSubtaskId ? (
              <button type="button" onClick={() => onOpenCreated(m.fromSubtaskId!)} className="font-medium text-indigo-700 hover:underline">
                → {m.fromSubtaskId}
              </button>
            ) : (
              <button type="button" onClick={create.run} className="inline-flex items-center gap-1 text-slate-600 hover:text-indigo-700">
                <ListPlus size={12} /> {create.label}
              </button>
            ))}
          <MoreButton cm={cm} label="Thao tác với tin nhắn" />
        </div>
      </div>
      {cm.menu}
    </li>
  )
}
