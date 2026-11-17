import { useMemo, useState } from 'react'
import type { Message, Task } from '../../../mock/types'
import { relatedIdsOf } from '../selectors'
import type { TaskUrlState } from '../useTaskUrlState'
import { MessageComposer } from './MessageComposer'
import { TaskDiscussion } from './TaskDiscussion'

/** Tab Trao đổi: danh sách tin + ô soạn cố định ở đáy. Giữ trạng thái "đang trả lời" (R-81). */
export function TaskChatTab({ task, url, onOpenFile }: { task: Task; url: TaskUrlState; onOpenFile: (docId: string) => void }) {
  const [replyTo, setReplyTo] = useState<Message | null>(null)
  const related = useMemo(() => relatedIdsOf(task), [task])
  const [sentTick, setSentTick] = useState(0)
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TaskDiscussion task={task} url={url} sentTick={sentTick} onReply={setReplyTo} onOpenFile={onOpenFile} />
      <MessageComposer target={{ taskId: task.id }} relatedIds={related} replyTo={replyTo} onClearReply={() => setReplyTo(null)} onSent={() => setSentTick((t) => t + 1)} />
    </div>
  )
}
