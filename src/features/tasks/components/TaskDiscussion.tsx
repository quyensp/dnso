import { useEffect } from 'react'
import { useDispatch, useStore } from '../../../mock/store'
import type { Message, Task } from '../../../mock/types'
import { useToast } from '../../../shared/ui/Toast'
import { buildSubtaskFromMessage, formatTaskId } from '../rules'
import { messagesOf, relatedIdsOf } from '../selectors'
import { ME } from '../../../mock/demoToday'
import { personName } from '../../../mock/directory'
import type { TaskUrlState } from '../useTaskUrlState'
import { MessageList } from './MessageList'

/** Tab Trao đổi của một việc: tin của việc + "Tạo việc nhỏ" (R-85, ẩn trên việc nhỏ theo R-53). */
export function TaskDiscussion({
  task,
  url,
  sentTick,
  onReply,
  onOpenFile,
}: {
  task: Task
  url: TaskUrlState
  sentTick: number
  onReply: (m: Message) => void
  onOpenFile: (docId: string) => void
}) {
  const { messages, nextTaskNum } = useStore()
  const dispatch = useDispatch()
  const toast = useToast()

  // YK-069: mở Trao đổi (hoặc có tin mới khi đang mở) thì coi như đã đọc.
  const thread = messagesOf(messages, task.id)
  const lastAt = thread[thread.length - 1]?.at
  useEffect(() => {
    if (lastAt) dispatch({ type: 'SET_CHAT_READ', taskId: task.id, at: lastAt })
  }, [dispatch, task.id, lastAt])

  const createSubtask = (m: Message) => {
    const id = formatTaskId(nextTaskNum)
    const sub = buildSubtaskFromMessage(task, m, id)
    // R-127: người liên quan của việc mẹ thành người theo dõi việc nhỏ, kèm dòng hệ thống trong tab Trao đổi.
    sub.followerIds = relatedIdsOf(task).filter((p) => p !== ME && p !== sub.ownerId)
    dispatch({ type: 'ADD_SUBTASK_FROM_MESSAGE', task: sub, messageId: m.id })
    dispatch({ type: 'SYSTEM_MESSAGE', taskId: task.id, text: `${personName(ME)} đã tạo việc nhỏ ${id} từ tin nhắn` })
    toast({ title: `Đã tạo việc nhỏ ${id}`, action: { label: 'Xem việc', onClick: () => url.openTask(id, true) } })
  }

  return (
    <MessageList
      list={thread}
      emptyText="Chưa có trao đổi. Gửi tin đầu tiên…"
      sentTick={sentTick}
      onReply={onReply}
      onOpenFile={onOpenFile}
      createFor={(m) => (task.parentId ? null : { label: 'Tạo việc nhỏ', run: () => createSubtask(m) })}
      onOpenCreated={(id) => url.openTask(id, true)}
    />
  )
}
