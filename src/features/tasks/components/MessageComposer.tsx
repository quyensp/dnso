import { Paperclip, Send, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { ME } from '../../../mock/demoToday'
import { personName } from '../../../mock/directory'
import { useDispatch, useStore } from '../../../mock/store'
import type { ComposerDraft } from '../useComposerDraft'
import { Button } from '../../../shared/ui/Button'
import { activeMention, fakeDocName, firstLine, insertMention } from '../rules'
import { mentionCandidates, type MentionCandidate } from '../selectors'
import { MentionPicker } from './MentionPicker'

/** R-80…R-84: ô soạn cố định ở đáy tab Trao đổi. */
export function MessageComposer({
  target,
  relatedIds,
  allowAttach = true,
  draft,
  onDraft,
  onSent,
}: {
  /** Gửi vào việc (taskId) hoặc hội thoại (convId). */
  target: { taskId: string } | { convId: string }
  relatedIds: string[]
  allowAttach?: boolean
  /** Nháp do cha giữ (R: chuyển tab không mất nháp). */
  draft: ComposerDraft
  onDraft: (patch: Partial<ComposerDraft>) => void
  onSent: () => void
}) {
  const dispatch = useDispatch()
  const { nextDocNum } = useStore()
  const { text, picked, attach, replyTo } = draft
  const [caret, setCaret] = useState(text.length)
  const setText = (v: string) => onDraft({ text: v })
  const setAttach = (v: boolean) => onDraft({ attach: v })
  const [index, setIndex] = useState(0)
  const [dismissed, setDismissed] = useState(false)
  const ref = useRef<HTMLTextAreaElement>(null)

  const mention = dismissed ? null : activeMention(text, caret)
  const candidates = useMemo(() => (mention ? mentionCandidates(relatedIds, mention.query) : []), [relatedIds, mention])
  const pickerOpen = candidates.length > 0
  const canSend = text.trim().length > 0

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
    const mentionIds = picked.filter((c) => body.includes(`@${c.name}`)).map((c) => c.id)
    dispatch({ type: 'SEND_MESSAGE', ...target, text: body, replyToId: replyTo?.id, mentionIds, attach })
    onDraft({ text: '', picked: [], attach: false, replyTo: null })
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

  return (
    <div className="shrink-0 border-t border-slate-200 bg-white px-3 pb-3 pt-2">
      {replyTo && (
        <div className="mb-2 flex items-start gap-2 rounded border-l-4 border-indigo-400 bg-slate-50 px-2 py-1 text-xs">
          <p className="min-w-0 flex-1 truncate text-slate-600">
            Trả lời <strong className="text-slate-800">{personName(replyTo.authorId)}</strong>: {firstLine(replyTo.text)}
          </p>
          <button type="button" aria-label="Bỏ trả lời" onClick={() => onDraft({ replyTo: null })} className="rounded p-0.5 text-slate-500 hover:bg-slate-200">
            <X size={14} />
          </button>
        </div>
      )}
      {attach && (
        <p className="mb-2 inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-1 text-xs text-slate-700">
          <Paperclip size={12} /> {fakeDocName(nextDocNum)}
          <button type="button" aria-label="Bỏ tệp đính kèm" onClick={() => setAttach(false)} className="ml-1 rounded hover:bg-slate-200">
            <X size={12} />
          </button>
        </p>
      )}
      <div className="relative flex items-end gap-2">
        {pickerOpen && <MentionPicker items={candidates} index={Math.min(index, candidates.length - 1)} onPick={pick} onHover={setIndex} />}
        {allowAttach && (
        <button
          type="button"
          aria-label="Đính kèm tệp"
          title="Đính kèm tệp giả"
          disabled={attach}
          onClick={() => setAttach(true)}
          className="rounded p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
        >
          <Paperclip size={18} />
        </button>
        )}
        <textarea
          ref={ref}
          value={text}
          rows={2}
          aria-label="Soạn tin nhắn"
          placeholder="Nhập tin nhắn, @ để nhắc tên"
          className="max-h-32 min-h-[44px] min-w-0 flex-1 resize-none rounded border border-slate-300 px-2 py-1.5 text-sm"
          onChange={(e) => {
            setText(e.target.value)
            setCaret(e.target.selectionStart)
            setDismissed(false)
            setIndex(0)
          }}
          onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
          onKeyDown={onKeyDown}
        />
        <Button variant="primary" onClick={send} disabled={!canSend} aria-label="Gửi">
          <Send size={15} /> Gửi
        </Button>
      </div>
      <p className="mt-1 text-[11px] text-slate-400">Enter để gửi, Shift+Enter xuống dòng. Gửi với tư cách {personName(ME)}.</p>
    </div>
  )
}
