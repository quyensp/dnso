import { Copy, CornerUpLeft, Forward, ListPlus, MoreHorizontal, Pin, PinOff, Eye, FolderInput } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ME } from '../../../mock/demoToday'
import { personName } from '../../../mock/directory'
import { useDispatch, useStore } from '../../../mock/store'
import type { Doc, Message, MessageAttachment } from '../../../mock/types'
import { copyText } from '../../../shared/clipboard'
import { formatDateTime, formatSize } from '../../../shared/format'
import { useContextMenu } from '../../../shared/ui/ContextMenu'
import { useToast } from '../../../shared/ui/Toast'
import { ROLE_LABELS } from '../labels'
import { RECALL_HOURS, canRecall, firstLine, splitMentions } from '../rules'
import { FileKindIcon } from './AttachStrip'
import { Button } from '../../../shared/ui/Button'
import { Modal } from '../../../shared/ui/Modal'
import { OPEN_CHAT_EVENT } from '../../people/PersonName'
import { ViewersDialog } from './ViewersDialog'
import { PersonName } from '../../people/PersonName'
import { useChatScope } from './ChatScope'
import { AttachToTaskDialog, ForwardDialog } from './TargetDialogs'
import { useDocViewer } from '../../viewer/ViewerContext'
import { downloadItem } from '../../viewer/fileStore'
import { MOVE_ROLES, useMoveDocs } from '../../docs/useMoveDocs'
import { moveBlock } from '../docRules'

export interface CreateAction {
  /** "Tạo việc nhỏ" trong việc, "Tạo việc" ở Nhắn tin. */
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
  /** R-84: "Mở trong Tài liệu" (sang tab Chi tiết của việc); bỏ trống nếu không áp dụng. */
  onOpenFile?: (docId: string) => void
  /** Null khi không áp dụng (việc nhỏ, R-53). Ẩn nếu tin đã tạo việc. */
  create: CreateAction | null
  /** Bấm nhãn "→ T-0xx". */
  onOpenCreated: (taskId: string) => void
}

const hoverOnly = '[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100'

/** Tệp gửi kèm trong tin: chip, tiến độ giả, menu R-126 (Đưa vào tài liệu việc ▸ vai trò / Gắn vào việc…). */
function AttachmentChip({ att, doc, onOpenFile }: { att: MessageAttachment; doc: Doc; onOpenFile?: (docId: string) => void }) {
  const { taskDocs, messages, tasks } = useStore()
  const { openViewer } = useDocViewer()
  const dispatch = useDispatch()
  const toast = useToast()
  const scope = useChatScope()
  const [attaching, setAttaching] = useState(false)

  const move = useMoveDocs()
  const task = scope.taskId ? tasks.find((t) => t.id === scope.taskId) : undefined
  const role = taskDocs.find((td) => td.taskId === task?.id && td.docId === doc.id)?.role ?? 'CHUA_PHAN_LOAI'

  const [fwd, setFwd] = useState(false)
  // R-149: xem trong trình xem, ←/→ qua mọi tệp gửi trong cùng cuộc trao đổi (việc, đơn hoặc hội thoại).
  const view = () => {
    const ids = [...new Set(messages.filter((m) => !m.recalled && (m.convId === scope.key || m.taskId === scope.key)).flatMap((m) => (m.attachments ?? (m.docId ? [{ docId: m.docId }] : [])).map((a) => a.docId)))]
    const list = ids.includes(doc.id) ? ids : [doc.id]
    openViewer(list, list.indexOf(doc.id))
  }
  const cm = useContextMenu(() => [
    { label: 'Xem', icon: <Eye size={14} />, shortcut: 'Enter', onClick: view },
    { label: 'Tải về', onClick: () => void downloadItem(doc, toast) },
    ...(onOpenFile ? [{ label: 'Mở trong Tài liệu của việc', onClick: () => onOpenFile(doc.id) }] : []),
    { separator: true },
    task
      ? {
          label: `Chuyển sang (đang ở ${ROLE_LABELS[role]})`,
          icon: <FolderInput size={14} />,
          sub: MOVE_ROLES.filter((r) => r !== role).map((r) => {
            const reason = moveBlock(task, ME, role, r)
            return { label: r === 'KET_QUA' ? 'Kết quả (chốt)' : ROLE_LABELS[r], onClick: () => move([{ task, docId: doc.id }], r), disabled: !!reason, reason: reason ?? undefined }
          }),
        }
      : { label: 'Gắn vào việc…', icon: <FolderInput size={14} />, onClick: () => setAttaching(true) },
    { separator: true },
    { label: 'Chuyển tiếp', onClick: () => setFwd(true) },
    { label: 'Sao chép liên kết', shortcut: 'Ctrl+Shift+C', onClick: async () => toast({ title: (await copyText(`demo://tep/${doc.id}`)) ? 'Đã sao chép liên kết' : 'Bôi đen để sao chép' }) },
  ])

  return (
    <div data-attachment={doc.id} onContextMenu={cm.onContextMenu} onKeyDown={cm.onKeyDown} className="mt-1 max-w-full">
      <div className="inline-flex max-w-full items-center gap-1 rounded bg-slate-100 pr-1 text-xs text-slate-700">
        <button type="button" title={`Xem ${doc.name}`} onClick={view} className="inline-flex min-w-0 items-center gap-1.5 rounded px-2 py-1 hover:bg-slate-200">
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
      {fwd && (
        <ForwardDialog
          onClose={() => setFwd(false)}
          onPick={(to, label) => {
            dispatch({ type: 'FORWARD_DOC', docId: doc.id, from: scope.label, to })
            toast({ title: `Đã chuyển tiếp tới ${label}` })
          }}
        />
      )}
      {attaching && (
        <AttachToTaskDialog
          onClose={() => setAttaching(false)}
          onPick={(taskId) => {
            dispatch({ type: 'ATTACH_DOC_TO_TASK', taskId, docId: doc.id })
            toast({ title: `Đã gắn ${doc.name} vào ${taskId}`, detail: 'Tệp nằm ở nhóm Từ trao đổi' })
          }}
        />
      )}
    </div>
  )
}

/** Một tin: thanh thao tác nhanh khi rê chuột, trích đoạn, chuyển tiếp, ghim, tệp đính kèm (R-81…R-85, R-101, R-109, R-124…R-126). */
export function MessageItem({ message: m, showHeader, highlighted, onReply, onJump, onOpenFile, create, onOpenCreated }: Props) {
  const { messages, docs, pins, nextMinute } = useStore()
  const dispatch = useDispatch()
  const toast = useToast()
  const scope = useChatScope()
  const [forwarding, setForwarding] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [recalling, setRecalling] = useState(false)
  const [viewers, setViewers] = useState(false)
  const { conversations, tasks } = useStore()
  const [sel, setSel] = useState<{ text: string; x: number; y: number } | null>(null)
  const textRef = useRef<HTMLParagraphElement>(null)
  const press = useRef<number | undefined>(undefined)

  const files = m.attachments ?? (m.docId ? [{ docId: m.docId }] : [])
  const original = m.replyToId ? messages.find((x) => x.id === m.replyToId) : undefined
  // YK-062: @Ten_tep trong câu là liên kết mở tệp.
  const tagged = (m.docMentionIds ?? []).map((id) => docs.find((d) => d.id === id)).filter((d): d is Doc => !!d)
  const mentionNames = [...m.mentionIds.map((id) => personName(id)), ...tagged.map((d) => d.name)]
  const { openViewer } = useDocViewer()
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

  const own = m.authorId === ME
  const conv = m.convId ? conversations.find((c) => c.id === m.convId) : undefined
  const reactTo = (emoji: string) => (emoji === '👍' ? ack() : dispatch({ type: 'TOGGLE_REACTION', messageId: m.id, emoji, personId: ME }))
  const remind = (minutes: number, label: string) => {
    dispatch({ type: 'ADD_REMINDER', messageId: m.id, minutes })
    toast({ title: `Sẽ nhắc sau ${label}` })
  }
  const markUnread = () => {
    if (conv) {
      const after = messages.filter((x) => x.convId === conv.id && Date.parse(x.at) >= Date.parse(m.at) && x.authorId !== ME).length
      dispatch({ type: 'SET_CONV_UNREAD', convId: conv.id, unread: Math.max(1, after) })
    }
    if (m.taskId) dispatch({ type: 'SET_CHAT_READ', taskId: m.taskId, at: new Date(Date.parse(m.at) - 1).toISOString() })
    toast({ title: 'Đã đánh dấu chưa đọc từ tin này' })
  }
  // R-148: cấp đầu ≤ 8, nhóm có vạch ngăn, nguy hiểm cuối cùng; hàng emoji ở đỉnh menu (không phải menu con)
  const cm = useContextMenu(
    () => [
      { label: 'Trả lời', icon: <CornerUpLeft size={14} />, onClick: () => onReply(m) },
      { label: 'Sao chép', icon: <Copy size={14} />, shortcut: 'Ctrl+C', onClick: copy },
      { label: 'Chuyển tiếp', icon: <Forward size={14} />, onClick: () => setForwarding(true) },
      { label: pinnedHere ? 'Bỏ ghim' : 'Ghim tin', icon: pinnedHere ? <PinOff size={14} /> : <Pin size={14} />, onClick: togglePin },
      ...(canCreate ? [{ label: create.label, icon: <ListPlus size={14} />, onClick: create.run }] : []),
      { separator: true as const },
      {
        label: 'Thêm',
        sub: [
          ...((conv?.kind === 'NHOM' || !!m.taskId) && !own ? [{ label: 'Trả lời riêng', onClick: () => { window.dispatchEvent(new CustomEvent(OPEN_CHAT_EVENT, { detail: { personId: m.authorId, prefillMessageId: m.id } })) } }] : []),
          { label: 'Nhắc tôi sau 30 phút', onClick: () => remind(30, '30 phút') },
          { label: 'Nhắc tôi sau 1 giờ', onClick: () => remind(60, '1 giờ') },
          { label: 'Nhắc tôi sau ngày mai 08:00', onClick: () => remind(1380, 'ngày mai 08:00') },
          { label: 'Đánh dấu chưa đọc từ đây', onClick: markUnread },
          { label: 'Xem ai đã xem', onClick: () => setViewers(true) },
        ],
      },
      ...(own ? [{ separator: true as const }, { label: 'Sửa', onClick: () => setEditing(m.text) }, canRecall(m, nextMinute) ? { label: 'Thu hồi', danger: true, onClick: () => setRecalling(true) } : { label: `Thu hồi (quá ${RECALL_HOURS} giờ)`, danger: true, disabled: true, reason: `Chỉ thu hồi được trong ${RECALL_HOURS} giờ sau khi gửi` }] : []),
    ],
    (close) => (
      <div data-emoji-row className="flex items-center gap-1">
        {['👍', '❤️', '😂', '😮', '😢'].map((e) => (
          <button
            key={e}
            type="button"
            aria-label={`Thả cảm xúc ${e}`}
            onClick={() => {
              reactTo(e)
              close()
            }}
            className="h-8 w-8 rounded text-lg hover:bg-slate-100"
          >
            {e}
          </button>
        ))}
      </div>
    ),
  )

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

  if (m.recalled) {
    return (
      <li data-msg-id={m.id} data-recalled className="my-1 px-1.5 text-sm italic text-slate-400">
        <PersonName id={m.authorId} variant="inline" interactive={false} /> · Tin đã được thu hồi
      </li>
    )
  }

  if (m.system) {
    return <li data-msg-id={m.id} data-system className="my-2 text-center text-xs italic text-slate-500">{m.text}</li>
  }

  const replyPreview = original?.recalled ? 'Tin đã được thu hồi' : m.quote ? `“${m.quote}”` : original ? firstLine(original.text) || 'Tệp đính kèm' : ''
  const barBtn = 'inline-flex h-7 w-7 items-center justify-center rounded text-slate-600 hover:bg-slate-100'

  return (
    <li
      data-msg-id={m.id}
      onContextMenu={cm.onContextMenu}
      onKeyDown={cm.onKeyDown}
      tabIndex={-1}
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
        {editing !== null ? (
          <div className="space-y-1">
            <textarea
              aria-label="Sửa tin nhắn"
              autoFocus
              value={editing}
              onChange={(e) => setEditing(e.target.value)}
              onKeyDown={(e) => {
                // Enter lưu, Shift+Enter xuống dòng, Esc huỷ (giống ô soạn).
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  if (editing.trim()) {
                    dispatch({ type: 'EDIT_MESSAGE', messageId: m.id, text: editing.trim() })
                    setEditing(null)
                  }
                } else if (e.key === 'Escape') {
                  e.preventDefault()
                  e.stopPropagation()
                  setEditing(null)
                }
              }}
              rows={2} className="w-full rounded border border-slate-300 p-1.5 text-sm" />
            <div className="flex gap-2">
              <button type="button" disabled={!editing.trim()} onClick={() => { dispatch({ type: 'EDIT_MESSAGE', messageId: m.id, text: editing.trim() }); setEditing(null) }} className="rounded border border-slate-300 px-2 py-0.5 text-xs font-medium hover:bg-slate-50 disabled:opacity-50">Lưu</button>
              <button type="button" onClick={() => setEditing(null)} className="rounded px-2 py-0.5 text-xs text-slate-600 hover:bg-slate-100">Huỷ</button>
            </div>
          </div>
        ) : m.text && (
          <p ref={textRef} onMouseUp={onSelect} onKeyUp={onSelect} className="select-text whitespace-pre-wrap break-words text-sm" data-msg-text>
            {splitMentions(m.text, mentionNames).map((seg, i) => {
              const at = seg.mention ? tagged.findIndex((d) => seg.text === `@${d.name}`) : -1
              if (at >= 0) {
                return (
                  <button key={i} type="button" data-doc-tag={tagged[at].id} title={`Xem ${tagged[at].name}`} onClick={() => openViewer(tagged.map((d) => d.id), at)} className="inline rounded bg-indigo-50 px-1 text-left font-medium text-indigo-800 hover:underline [overflow-wrap:anywhere]">
                    <span className="mr-1 inline-block align-[-2px]"><FileKindIcon kind={tagged[at].kind} size={14} /></span>{tagged[at].name}
                  </button>
                )
              }
              return seg.mention ? <strong key={i} className="font-bold text-indigo-800">{seg.text}</strong> : <span key={i}>{seg.text}</span>
            })}
          </p>
        )}
        {m.docAnchor && docs.some((d) => d.id === m.docAnchor!.docId) && (
          <button type="button" data-doc-anchor onClick={() => openViewer([m.docAnchor!.docId], 0, m.docAnchor!.text)} className="mt-0.5 block max-w-full truncate text-left text-xs font-medium text-indigo-700 hover:underline">
            ↳ Mục: {m.docAnchor.text}
          </button>
        )}
        {files.map((a) => {
          const doc = docs.find((d) => d.id === a.docId)
          return doc ? <AttachmentChip key={a.docId} att={a} doc={doc} onOpenFile={onOpenFile} /> : null
        })}
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <button type="button" data-inline-more aria-label="Thao tác với tin nhắn" aria-haspopup="menu" onClick={cm.openFromButton} className="hidden h-8 w-8 items-center justify-center rounded text-slate-500 hover:bg-slate-100 [@media(hover:none)]:inline-flex">
            <MoreHorizontal size={16} />
          </button>
          {m.edited && <span data-edited className="text-slate-400">đã chỉnh sửa</span>}
          {Object.entries(m.reactions ?? {}).map(([emoji, ids]) => (
            <span key={emoji} data-reaction={emoji} title={ids.map((id) => personName(id)).join(', ')} className="inline-flex items-center gap-1 rounded-full border border-slate-300 px-2 py-0.5 text-slate-700">
              <span aria-hidden>{emoji}</span> <span className="font-semibold">{ids.length}</span>
            </span>
          ))}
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
      {recalling && (
        <Modal
          title="Thu hồi tin nhắn?"
          width={420}
          onClose={() => setRecalling(false)}
          footer={
            <>
              <Button onClick={() => setRecalling(false)}>Huỷ</Button>
              <Button variant="danger" onClick={() => { dispatch({ type: 'RECALL_MESSAGE', messageId: m.id }); setRecalling(false) }}>Thu hồi</Button>
            </>
          }
        >
          <p className="text-sm">Mọi người sẽ thấy "Tin đã được thu hồi". Chỉ thu hồi được trong {RECALL_HOURS} giờ sau khi gửi. Tệp gửi kèm còn ở nhóm Từ trao đổi cũng được gỡ.</p>
        </Modal>
      )}
      {viewers && <ViewersDialog message={m} taskId={m.taskId} onClose={() => setViewers(false)} tasks={tasks} conv={conv} />}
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
