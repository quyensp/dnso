import { Pin, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useDispatch, useStore } from '../../../mock/store'
import type { Message } from '../../../mock/types'
import { showsHeader } from '../rules'
import { firstLine } from '../rules'
import { PersonName } from '../../people/PersonName'
import { useChatScope } from './ChatScope'
import { MessageItem, type CreateAction } from './MessageItem'

/**
 * Danh sách tin dùng chung cho tab Trao đổi và màn Nhắn tin (R-86, R-88, R-111).
 * Tự cuộn xuống tin mới nhất khi mở và khi có tin mới (R-80).
 */
export function MessageList({
  list,
  emptyText,
  sentTick,
  onReply,
  onOpenFile,
  createFor,
  onOpenCreated,
}: {
  list: Message[]
  emptyText: string
  /** Tăng mỗi lần gửi, để cuộn xuống tin mới. */
  sentTick: number
  onReply: (m: Message) => void
  onOpenFile?: (docId: string) => void
  createFor: (m: Message) => CreateAction | null
  onOpenCreated: (taskId: string) => void
}) {
  const scope = useChatScope()
  const { pins, messages: all, docs } = useStore()
  const dispatch = useDispatch()
  const pinned = (pins[scope.key] ?? []).map((id) => all.find((x) => x.id === id)).filter((x): x is Message => !!x)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [flash, setFlash] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [list.length, sentTick])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  /** R-81: cuộn tới tin gốc và tô sáng 2 giây. */
  const jump = (id: string) => {
    scrollRef.current?.querySelector(`[data-msg-id="${id}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    setFlash(id)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setFlash(null), 2000)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {pinned.length > 0 && (
        <ul data-pinned-strip aria-label="Tin đã ghim" className="shrink-0 space-y-0.5 border-b border-slate-200 bg-indigo-50/60 px-3 py-1.5">
          {pinned.map((p) => (
            <li key={p.id} className="flex items-center gap-1.5 text-xs">
              <Pin size={12} className="shrink-0 text-indigo-600" />
              <button type="button" data-pin-item={p.id} onClick={() => jump(p.id)} className="min-w-0 flex-1 truncate text-left hover:underline">
                <PersonName id={p.authorId} variant="inline" interactive={false} />: {firstLine(p.text) || docs.find((d) => d.id === (p.attachments?.[0]?.docId ?? p.docId))?.name || 'Tệp đính kèm'}
              </button>
              <button type="button" aria-label="Bỏ ghim" onClick={() => dispatch({ type: 'TOGGLE_PIN', key: scope.key, messageId: p.id })} className="rounded p-0.5 text-slate-500 hover:bg-slate-200"><X size={12} /></button>
            </li>
          ))}
        </ul>
      )}
    <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
      {list.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">{emptyText}</p>
      ) : (
        <ul aria-label="Trao đổi">
          {list.map((m, i) => (
            <MessageItem
              key={m.id}
              message={m}
              showHeader={showsHeader(list[i - 1], m)}
              highlighted={flash === m.id}
              onReply={onReply}
              onJump={jump}
              onOpenFile={onOpenFile}
              create={createFor(m)}
              onOpenCreated={onOpenCreated}
            />
          ))}
        </ul>
      )}
    </div>
    </div>
  )
}
