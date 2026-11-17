import { useEffect, useRef, useState } from 'react'
import type { Message } from '../../../mock/types'
import { showsHeader } from '../rules'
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
  onOpenFile: (docId: string) => void
  createFor: (m: Message) => CreateAction | null
  onOpenCreated: (taskId: string) => void
}) {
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
  )
}
