import { useMemo, useState } from 'react'
import type { Task } from '../../../mock/types'
import type { ComposerDraft } from '../useComposerDraft'
import { relatedIdsOf } from '../selectors'
import type { TaskUrlState } from '../useTaskUrlState'
import { ChatDropArea } from './ChatDropArea'
import { ChatScopeProvider } from './ChatScope'
import { MessageComposer } from './MessageComposer'
import { TaskDiscussion } from './TaskDiscussion'

/** Tab Trao đổi: danh sách tin + ô soạn cố định ở đáy. Nháp (chữ, trả lời, tệp) do panel giữ. */
export function TaskChatTab({
  task,
  url,
  draft,
  onDraft,
  onOpenFile,
}: {
  task: Task
  url: TaskUrlState
  draft: ComposerDraft
  onDraft: (patch: Partial<ComposerDraft>) => void
  onOpenFile: (docId: string) => void
}) {
  const related = useMemo(() => relatedIdsOf(task), [task])
  const [sentTick, setSentTick] = useState(0)
  return (
    <ChatScopeProvider value={{ key: task.id, label: `${task.id} · ${task.name}`, taskId: task.id, onQuote: (m, fragment) => onDraft({ replyTo: m, quote: fragment }) }}>
      <ChatDropArea className="flex min-h-0 flex-1 flex-col" onFiles={(f) => onDraft({ files: [...draft.files, ...f] })}>
        <TaskDiscussion task={task} url={url} sentTick={sentTick} onReply={(m) => onDraft({ replyTo: m, quote: null })} onOpenFile={onOpenFile} />
        <MessageComposer target={{ taskId: task.id }} relatedIds={related} draft={draft} onDraft={onDraft} onSent={() => setSentTick((t) => t + 1)} />
      </ChatDropArea>
    </ChatScopeProvider>
  )
}
