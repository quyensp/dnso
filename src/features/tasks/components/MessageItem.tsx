import { Copy, CornerUpLeft, Forward, ListPlus, MoreHorizontal, Pin, PinOff, ThumbsUp, Eye, FolderInput } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ME } from '../../../mock/demoToday'
import { personName } from '../../../mock/directory'
import { useDispatch, useStore } from '../../../mock/store'
import type { Doc, DocRole, Message, MessageAttachment } from '../../../mock/types'
import { copyText } from '../../../shared/clipboard'
import { formatDateTime, formatSize } from '../../../shared/format'
import { useContextMenu } from '../../../shared/ui/ContextMenu'
import { useToast } from '../../../shared/ui/Toast'
import { ROLE_LABELS } from '../labels'
import { applyDocRole, firstLine, splitMentions } from '../rules'
import { FileKindIcon } from './AttachStrip'
import { PersonName } from '../../people/PersonName'
import { useChatScope } from './ChatScope'
import { AttachToTaskDialog, ForwardDialog } from './TargetDialogs'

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

const FILE_ROLES: DocRole[] = ['DAU_VAO', 'DANG_LAM', 'KET_QUA', 'THAM_KHAO']
const hoverOnly = '[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100'

/** Tệp gửi kèm trong tin: chip, tiến độ giả, menu R-126 (Đưa vào tài liệu việc ▸ vai trò / Gắn vào việc…). */
function AttachmentChip({ att, doc, onOpenFile }: { att: MessageAttachment; doc: Doc; onOpenFile: (docId: string) => void }) {
  const { taskDocs } = useStore()
  const dispatch = useDispatch()
  const toast = useToast()
  const scope = useChatScope()
  const [attaching, setAttaching] = useState(false)

  const setRole = (role: DocRole) => {
    const taskId = scope.taskId!
    const exists = taskDocs.some((td) => td.taskId === taskId && td.docId === doc.id)
    const base = exists ? taskDocs : [...taskDocs, { taskId, docId: doc.id, role: 'CHUA_PHAN_LOAI' as DocRole, primary: false, source: 'TRAO_DOI' as const }]
    dispatch({ type: 'SET_TASKDOCS', taskDocs: applyDocRole(base, taskId, doc.id, role) })
    toast({ title: `Đã đưa ${doc.name} vào ${ROLE_LABELS[role]}` })
  }

  const cm = useContextMenu(() => [
    { label: 'Xem', icon: <Eye size={14} />, onClick: () => onOpenFile(doc.id) },
    scope.taskId
      ? { label: 'Đưa vào tài liệu việc', icon: <FolderInput size={14} />, sub: FILE_ROLES.map((r) => ({ label: ROLE_LABELS[r], onClick: () => setRole(r) })) }
      : { label: 'Gắn vào việc…', icon: <FolderInput size={14} />, onClick: () => setAttaching(true) },
  ])

  return (
    <div data-attachment={doc.id} onContextMenu={cm.onContextMenu} className="mt-1 max-w-full">
      <div className="inline-flex max-w-full items-center gap-1 rounded bg-slate-100 pr-1 text-xs text-slate-700">
        <button type="button" title="Mở trong Tài liệu" onClick={() => onOpenFile(doc.id)} className="inline-flex min-w-0 items-center gap-1.5 rounded px-2 py-1 hover:bg-slate-200">
          <FileKindIcon kind={doc.kind} size={14} />
          <span className="truncate">{doc.name}</span>
          <span className="shrink-0 text-slate-500">{formatSize(doc.sizeKb)}</span>
        </button>
        <button type="button" aria-label="Thao tác với tệp trong tin" onClick={cm.openFromButton} className="rounded p-1 text-slate-500 hover:bg-slate-200">
          <MoreHorizontal size={14} />
        </button>
      </div>
      {att.caption && <p className="mt-0.5 text-xs italic text-slate-600">{att.caption}</p>}
      {att.uploading === true && (
        <div data-uploading className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
          <span className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200"><span className="block h-full animate-[upload-bar_1s_linear_forwards] bg-indigo-500" /></span>
          Đang tải
        </div>
      )}
      {att.uploading === false && <p data-sent className="mt-0.5 text-[11px] text-emerald-700">Đã gửi</p>}
      {cm.menu}
      {attaching && (
        <AttachToTaskDialog
          onClose={() => setAttaching(false)}
          onPick={(taskId) => {
            dispatch({ type: 'ATTACH_DOC_TO_TASK', taskId, docId: doc.id })
            toast({ title: `Đã gắn ${doc.name} vào ${taskId}`, detail: 'Tệp nằm ở nhóm Chưa phân loại' })
          }}
        />
      )}
    </div>
  )
}

/** Một tin: thanh thao tác nhanh khi rê chuột, trích đoạn, chuyển tiếp, ghim, tệp đính kèm (R-81…R-85, R-101, R-109, R-124…R-126). */
export function MessageItem({ message: m, showHeader, highlighted, onReply, onJump, onOpenFile, create, onOpenCreated }: Props) {
  const { messages, docs, pins } = useStore()
  const dispatch = useDispatch()
  const toast = useToast()
  const scope = useChatScope()
  const [forwarding, setForwarding] = useState(false)
  const [sel, setSel] = useState<{ text: string; x: number; y: number } | null>(null)
  const textRef = useRef<HTMLParagraphElement>(null)
  const press = useRef<number | undefined>(undefined)

  const files = m.attachments ?? (m.docId ? [{ docId: m.docId }] : [])
  const original = m.replyToId ? messages.find((x) => x.id === m.replyToId) : undefined
  const mentionNames = m.mentionIds.map((id) => personName(id))
  const mentionsMe = m.mentionIds.includes(ME)
  const acked = m.ackIds.includes(ME)
  const pinnedHere = (pins[scope.key] ?? []).includes(m.id)
  const ack = () => dispatch({ type: 'TOGGLE_ACK', messageId: m.id, personId: ME })
  const fileNames = files.map((f) => docs.find((d) => d.id === f.docId)?.name).filter(Boolean).join(', ')
  const copy = async () => toast({ title: (await copyText(m.text || fileNames)) ? 'Đã sao chép' : 'Bôi đen để sao chép' })
  const canCreate = create && !m.fromSubtaskId
  const togglePin = () => {
    if (!pinnedHere && (pins[scope.key] ?? []).length >= 3) {
      toast({ title: 'Tối đa 3 tin ghim', detail: 'Bỏ ghim một tin trước khi ghim tin khác.' })
      return
    }
    dispatch({ type: 'TOGGLE_PIN', key: scope.key, messageId: m.id })
  }

  const cm = useContextMenu(() => [
    { label: 'Trả lời', icon: <CornerUpLeft size={14} />, onClick: () => onReply(m) },
    { label: 'Đã nhận', icon: <ThumbsUp size={14} />, onClick: ack },
    { label: 'Sao chép', icon: <Copy size={14} />, onClick: copy },
    { label: 'Chuyển tiếp', icon: <Forward size={14} />, onClick: () => setForwarding(true) },
    { label: pinnedHere ? 'Bỏ ghim' : 'Ghim tin', icon: pinnedHere ? <PinOff size={14} /> : <Pin size={14} />, onClick: togglePin },
    ...(canCreate ? [{ label: create.label, icon: <ListPlus size={14} />, onClick: create.run }] : []),
  ])

  // R-124: nút nổi "Trích dẫn" khi bôi đen một đoạn chữ trong tin này.
  useEffect(() => {
    if (!sel) return
    const clear = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest?.('[data-quote-btn]')) setSel(null)
    }
    document.addEventListener('mousedown', clear)
    return () => document.removeEventListener('mousedown', clear)
  }, [sel])
  const onSelect = () => {
    const s = window.getSelection()
    const t = s?.toString().trim()
    if (!s || !t || s.rangeCount === 0 || !s.anchorNode || !textRef.current?.contains(s.anchorNode)) {
      setSel(null)
      return
    }
    const r = s.getRangeAt(0).getBoundingClientRect()
    setSel({ text: t, x: r.left, y: r.top })
  }

  if (m.system) {
    return <li data-msg-id={m.id} data-system className="my-2 text-center text-xs italic text-slate-500">{m.text}</li>
  }

  const replyPreview = m.quote ? `“${m.quote}”` : original ? firstLine(original.text) || 'Tệp đính kèm' : ''
  const barBtn = 'inline-flex h-7 w-7 items-center justify-center rounded text-slate-600 hover:bg-slate-100'

  return (
    <li
      data-msg-id={m.id}
      onContextMenu={cm.onContextMenu}
      // R-124: nhấn giữ trên cảm ứng mở cùng menu.
      onTouchStart={(e) => {
        const t = e.touches[0]
        window.clearTimeout(press.current)
        press.current = window.setTimeout(() => cm.openAt(t.clientX, t.clientY), 500)
      }}
      onTouchEnd={() => window.clearTimeout(press.current)}
      onTouchMove={() => window.clearTimeout(press.current)}
      className={`group relative flex gap-2 rounded-md px-1.5 py-1 transition-colors ${showHeader ? 'mt-2' : ''} ${
        mentionsMe ? 'border-l-4 border-amber-400 bg-amber-50/60' : 'border-l-4 border-transparent'
      } ${highlighted ? 'bg-yellow-100 ring-2 ring-yellow-300' : ''}`}
    >
      {showHeader ? <PersonName id={m.authorId} variant="avatar" size={32} /> : <span className="w-8 shrink-0" />}
      <div className="min-w-0 flex-1">
        {showHeader && (
          <p className="text-xs text-slate-500">
            <PersonName id={m.authorId} variant="inline" showAvatar={false} className="text-slate-800" /> · {formatDateTime(m.at)}
            {mentionsMe && <span className="ml-2 rounded bg-amber-200 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900">Nhắc bạn</span>}
            {pinnedHere && <Pin size={11} className="ml-2 inline text-indigo-600" aria-label="Đã ghim" />}
          </p>
        )}
        {!showHeader && mentionsMe && (
          <p className="text-xs"><span className="rounded bg-amber-200 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900">Nhắc bạn</span></p>
        )}
        {m.forwardedFrom && <p data-forwarded className="text-xs italic text-slate-500">Chuyển tiếp từ {m.forwardedFrom}</p>}
        {m.replyToId &&
          (original ? (
            <button
              type="button"
              onClick={() => onJump(original.id)}
              className="mb-1 block w-full rounded border-l-4 border-indigo-300 bg-slate-100 px-2 py-1 text-left text-xs text-slate-600 hover:bg-slate-200"
            >
              <PersonName id={original.authorId} variant="inline" interactive={false} className="text-slate-800" />
              <span data-reply-preview className="block truncate">{replyPreview}</span>
            </button>
          ) : (
            <p className="mb-1 rounded border-l-4 border-slate-300 bg-slate-100 px-2 py-1 text-xs italic text-slate-500">Tin gốc không còn</p>
          ))}
        {m.text && (
          <p ref={textRef} onMouseUp={onSelect} onKeyUp={onSelect} className="select-text whitespace-pre-wrap break-words text-sm" data-msg-text>
            {splitMentions(m.text, mentionNames).map((seg, i) => (seg.mention ? <strong key={i} className="font-bold text-indigo-800">{seg.text}</strong> : <span key={i}>{seg.text}</span>))}
          </p>
        )}
        {files.map((a) => {
          const doc = docs.find((d) => d.id === a.docId)
          return doc ? <AttachmentChip key={a.docId} att={a} doc={doc} onOpenFile={onOpenFile} /> : null
        })}
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <button type="button" data-inline-more aria-label="Thao tác với tin nhắn" aria-haspopup="menu" onClick={cm.openFromButton} className="hidden h-8 w-8 items-center justify-center rounded text-slate-500 hover:bg-slate-100 [@media(hover:none)]:inline-flex">
            <MoreHorizontal size={16} />
          </button>
          {m.ackIds.length > 0 && (
            <span data-acks title={m.ackIds.map((id) => personName(id)).join(', ')} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 ${acked ? 'border-indigo-400 bg-indigo-50 text-indigo-800' : 'border-slate-300 text-slate-600'}`}>
              <span aria-hidden>👍</span> Đã nhận <span className="font-semibold">{m.ackIds.length}</span>
            </span>
          )}
          {create && m.fromSubtaskId && (
            <button type="button" onClick={() => onOpenCreated(m.fromSubtaskId!)} className="font-medium text-indigo-700 hover:underline">
              → {m.fromSubtaskId}
            </button>
          )}
        </div>
      </div>
      {/* R-124: thanh thao tác nhanh nổi ở góc tin (luôn hiện trên cảm ứng). */}
      <div data-quick-bar className={`absolute -top-3 right-2 flex gap-0.5 rounded-md border border-slate-200 bg-white p-0.5 shadow-sm [@media(hover:none)]:hidden ${hoverOnly}`}>
        <button type="button" aria-label="Trả lời" title="Trả lời" onClick={() => onReply(m)} className={barBtn}><CornerUpLeft size={14} /></button>
        <button type="button" aria-label="Đã nhận" aria-pressed={acked} title="Đã nhận" onClick={ack} className={`${barBtn} ${acked ? 'bg-indigo-50' : ''}`}><span aria-hidden>👍</span></button>
        <button type="button" aria-label="Thao tác với tin nhắn" title="Thêm" aria-haspopup="menu" onClick={cm.openFromButton} className={barBtn}><MoreHorizontal size={14} /></button>
      </div>
      {cm.menu}
      {forwarding && (
        <ForwardDialog
          onClose={() => setForwarding(false)}
          onPick={(to, label) => {
            dispatch({ type: 'FORWARD_MESSAGE', messageId: m.id, from: scope.label, to })
            toast({ title: `Đã chuyển tiếp tới ${label}` })
          }}
        />
      )}
      {sel &&
        createPortal(
          <button
            type="button"
            data-quote-btn
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              scope.onQuote(m, sel.text)
              setSel(null)
              window.getSelection()?.removeAllRanges()
            }}
            style={{ left: Math.max(8, sel.x), top: Math.max(8, sel.y - 36) }}
            className="fixed z-[85] rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white shadow-lg"
          >
            Trích dẫn
          </button>,
          document.body,
        )}
    </li>
  )
}
