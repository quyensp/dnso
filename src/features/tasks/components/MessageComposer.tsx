import { Send, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { ME } from '../../../mock/demoToday'
import { personName } from '../../../mock/directory'
import { useDispatch, useStore } from '../../../mock/store'
import { Button } from '../../../shared/ui/Button'
import { draftFromPasted } from '../chatFiles'
import { activeMention, firstLine, insertMention } from '../rules'
import { canSeeTask, docCandidates, mentionCandidates, type MentionCandidate } from '../selectors'
import type { ComposerDraft, DraftFile } from '../useComposerDraft'
import { AttachMenu } from './AttachMenu'
import { PersonName } from '../../people/PersonName'
import { AttachStrip } from './AttachStrip'
import { MentionPicker } from './MentionPicker'

/** R-80…R-84, R-124, R-125: ô soạn cố định ở đáy khung chat; gửi được tệp không kèm chữ. */
export function MessageComposer({
  target,
  relatedIds,
  draft,
  onDraft,
  onSent,
}: {
  /** Gửi vào việc (taskId) hoặc hội thoại (convId). */
  target: { taskId: string } | { convId: string }
  relatedIds: string[]
  /** Nháp do cha giữ (chuyển tab không mất nháp). */
  draft: ComposerDraft
  onDraft: (patch: Partial<ComposerDraft>) => void
  onSent: () => void
}) {
  const dispatch = useDispatch()
  const { nextMsgNum, docs, taskDocs, tasks, conversations } = useStore()
  const { text, picked, files, replyTo, quote } = draft
  const [caret, setCaret] = useState(text.length)
  const setText = (v: string) => onDraft({ text: v })
  const [index, setIndex] = useState(0)
  const [dismissed, setDismissed] = useState(false)
  const ref = useRef<HTMLTextAreaElement>(null)

  const taskId = 'taskId' in target ? target.taskId : undefined
  const active = dismissed ? null : activeMention(text, caret)
  // Tên vừa chọn xong thì thôi gợi ý, để Enter gửi tin.
  const mention = active && picked.some((c) => active.query.startsWith(`${c.name} `)) ? null : active
  const query = mention?.query
  const convId = 'convId' in target ? target.convId : undefined
  // YK-077: ở Nhắn tin chỉ tag được tệp của việc mà mọi người trong hội thoại đều xem được.
  const fileTasks = useMemo(() => {
    if (taskId) return [taskId]
    const members = conversations.find((c) => c.id === convId)?.memberIds
    return members ? tasks.filter((t) => members.every((m) => canSeeTask(t, m))).map((t) => t.id) : []
  }, [taskId, convId, conversations, tasks])
  const candidates = useMemo(() => {
    if (query === undefined) return []
    const persons = mentionCandidates(relatedIds, query)
    const found = docCandidates(docs, taskDocs, fileTasks, query)
    const files = taskId ? found : found.slice(0, query.trim() ? 20 : 5)
    // YK-062: chưa gõ chữ thì tệp của việc đứng sau người liên quan, trước "Mọi người".
    if (query.trim()) return [...persons, ...files]
    return [...persons.filter((c) => c.related), ...files, ...persons.filter((c) => !c.related)]
  }, [relatedIds, query, taskId, fileTasks, docs, taskDocs])
  const pickerOpen = candidates.length > 0
  // R-125: gửi được tệp không kèm chữ.
  const canSend = text.trim().length > 0 || files.length > 0

  const addFiles = (more: DraftFile[]) => onDraft({ files: [...files, ...more] })

  const place = (value: string, pos: number) => {
    setText(value)
    setCaret(pos)
    window.requestAnimationFrame(() => {
      ref.current?.focus()
      ref.current?.setSelectionRange(pos, pos)
    })
  }

  const pick = (c: MentionCandidate) => {
    if (!mention) return
    const next = insertMention(text, caret, mention.start, c.name)
    onDraft({ picked: picked.some((x) => x.id === c.id) ? picked : [...picked, c] })
    setIndex(0)
    place(next.text, next.caret)
  }

  const send = () => {
    if (!canSend) return
    const body = text.trim()
    // chỉ giữ người còn được nhắc trong nội dung cuối cùng
    const kept = picked.filter((c) => body.includes(`@${c.name}`))
    const mentionIds = kept.filter((c) => !c.docKind).map((c) => c.id)
    const docMentionIds = kept.filter((c) => c.docKind).map((c) => c.id)
    const messageId = `M-${String(nextMsgNum).padStart(2, '0')}`
    dispatch({ type: 'SEND_MESSAGE', ...target, text: body, replyToId: replyTo?.id, quote: quote ?? undefined, mentionIds, docMentionIds, files })
    // R-125: thanh tiến độ giả khoảng 1 giây (Đang tải → Đã gửi).
    if (files.length > 0) window.setTimeout(() => dispatch({ type: 'SETTLE_UPLOADS', messageId }), 1000)
    onDraft({ text: '', picked: [], files: [], replyTo: null, quote: null })
    setCaret(0)
    setDismissed(false)
    onSent()
    ref.current?.focus()
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return
    if (pickerOpen) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setIndex((i) => (i + 1) % candidates.length)
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setIndex((i) => (i - 1 + candidates.length) % candidates.length)
        return
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault()
        pick(candidates[Math.min(index, candidates.length - 1)])
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        setDismissed(true)
        return
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }

  /** R-125: dán ảnh chụp màn hình (Ctrl+V) thêm tệp ảnh. */
  const onPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const imgs = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith('image/'))
    if (imgs.length === 0) return
    e.preventDefault()
    addFiles(imgs.map((f) => draftFromPasted(f)))
  }

  return (
    <div className="shrink-0 border-t border-slate-200 bg-white px-3 pb-3 pt-2">
      {replyTo && (
        <div className="mb-2 flex items-start gap-2 rounded border-l-4 border-indigo-400 bg-slate-50 px-2 py-1 text-xs">
          <p className="min-w-0 flex-1 truncate text-slate-600" data-reply-frame>
            Trả lời <PersonName id={replyTo.authorId} variant="inline" interactive={false} className="text-slate-800" />: {quote ? <em>“{quote}”</em> : firstLine(replyTo.text) || 'Tệp đính kèm'}
          </p>
          <button type="button" aria-label="Bỏ trả lời" onClick={() => onDraft({ replyTo: null, quote: null })} className="rounded p-0.5 text-slate-500 hover:bg-slate-200">
            <X size={14} />
          </button>
        </div>
      )}
      <AttachStrip taskId={taskId} files={files} onChange={(f) => onDraft({ files: f })} />
      <div className="relative flex items-end gap-2">
        {pickerOpen && <MentionPicker items={candidates} index={Math.min(index, candidates.length - 1)} onPick={pick} onHover={setIndex} />}
        <AttachMenu taskId={taskId} onFiles={addFiles} />
        <textarea
          ref={ref}
          value={text}
          rows={2}
          aria-label="Soạn tin nhắn"
          placeholder="Nhập tin nhắn, @ để nhắc tên hoặc tag tệp"
          className="max-h-32 min-h-[44px] min-w-0 flex-1 resize-none rounded border border-slate-300 px-2 py-1.5 text-sm"
          onChange={(e) => {
            setText(e.target.value)
            setCaret(e.target.selectionStart)
            setDismissed(false)
            setIndex(0)
          }}
          onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
        />
        <Button variant="primary" onClick={send} disabled={!canSend} aria-label="Gửi">
          <Send size={15} /> Gửi
        </Button>
      </div>
      <p className="mt-1 text-[11px] text-slate-400">Enter để gửi, Shift+Enter xuống dòng. Gửi với tư cách {personName(ME)}.</p>
    </div>
  )
}
