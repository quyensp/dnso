import { ME } from '../../mock/demoToday'
import type { StoreState } from '../../mock/store'
import type { Doc, Message, Task } from '../../mock/types'
import { relatedIdsOf } from './selectors'

/** Bản demo: tin trước mốc này coi như đã đọc. */
const READ_BASE = '2026-11-17T00:00:00+07:00'

/** YK-069: tin của việc mà người dùng hiện tại chưa đọc; chỉ tính việc có liên quan đến mình hoặc tin nhắc tên mình. */
export function unreadOf(state: Pick<StoreState, 'messages' | 'chatRead'>, task: Task): Message[] {
  const list = state.messages.filter((m) => m.taskId === task.id && !m.system && !m.recalled)
  const explicit = state.chatRead?.[ME]?.[task.id]
  // Chưa mở Trao đổi lần nào: tính từ mốc demo, hoặc từ tin gần nhất của chính mình.
  const since = explicit ? Date.parse(explicit) : Math.max(Date.parse(READ_BASE), ...list.filter((m) => m.authorId === ME).map((m) => Date.parse(m.at)))
  const mine = relatedIdsOf(task).includes(ME)
  return list.filter((m) => m.authorId !== ME && Date.parse(m.at) > since && (mine || m.mentionIds.includes(ME)))
}

/** Tài liệu của việc, bản mới nhất của mỗi tài liệu. */
export function latestDocs(state: Pick<StoreState, 'docs' | 'taskDocs'>, taskId: string): Doc[] {
  const ids = new Set(state.taskDocs.filter((td) => td.taskId === taskId).map((td) => td.docId))
  const own = state.docs.filter((d) => ids.has(d.id))
  return own.filter((d) => !own.some((x) => x.seriesId === d.seriesId && x.version > d.version))
}
