import { useDispatch, useStore } from '../../../mock/store'
import type { Message, Task } from '../../../mock/types'
import { useToast } from '../../../shared/ui/Toast'
import { buildSubtaskFromMessage, formatTaskId } from '../rules'
import { messagesOf } from '../selectors'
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

  const createSubtask = (m: Message) => {
    const id = formatTaskId(nextTaskNum)
    dispatch({ type: 'ADD_SUBTASK_FROM_MESSAGE', task: buildSubtaskFromMessage(task, m, id), messageId: m.id })
    toast({ title: `Đã tạo việc nhỏ ${id}`, action: { label: 'Xem việc', onClick: () => url.openTask(id, true) } })
  }

  return (
    <MessageList
      list={messagesOf(messages, task.id)}
      emptyText="Chưa có trao đổi. Gửi tin đầu tiên…"
      sentTick={sentTick}
      onReply={onReply}
      onOpenFile={onOpenFile}
      createFor={(m) => (task.parentId ? null : { label: 'Tạo việc nhỏ', run: () => createSubtask(m) })}
      onOpenCreated={(id) => url.openTask(id, true)}
    />
  )
}
