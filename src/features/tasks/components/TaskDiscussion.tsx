import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../../mock/store'
import type { Message, Task } from '../../../mock/types'
import { showsHeader } from '../rules'
import { messagesOf } from '../selectors'
import type { TaskUrlState } from '../useTaskUrlState'
import { MessageItem } from './MessageItem'

/** Danh sách tin (R-86, R-88). Tự cuộn xuống tin mới nhất khi mở và khi có tin mới (R-80). */
export function TaskDiscussion({
  task,
  url,
  sentTick,
  onReply,
  onOpenFile,
}: {
  task: Task
  url: TaskUrlState
  /** Tăng mỗi lần gửi, để cuộn xuống tin mới. */
  sentTick: number
  onReply: (m: Message) => void
  onOpenFile: (docId: string) => void
}) {
  const { messages } = useStore()
  const list = messagesOf(messages, task.id)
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
        <p className="py-8 text-center text-sm text-slate-500">Chưa có trao đổi. Gửi tin đầu tiên…</p>
      ) : (
        <ul aria-label="Trao đổi">
          {list.map((m, i) => (
            <MessageItem
              key={m.id}
              task={task}
              message={m}
              showHeader={showsHeader(list[i - 1], m)}
              highlighted={flash === m.id}
              onReply={onReply}
              onJump={jump}
              onOpenFile={onOpenFile}
              url={url}
            />
          ))}
        </ul>
      )}
    </div>
  )
}
