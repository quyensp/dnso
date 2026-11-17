import { createContext, useContext } from 'react'
import type { Message } from '../../../mock/types'

/** Ngữ cảnh của một khung chat (tab Trao đổi của việc, khung neo đáy hoặc Nhắn tin). */
export interface ChatScopeValue {
  /** Khoá ghim và nháp: id việc hoặc id hội thoại. */
  key: string
  /** Nhãn nguồn khi chuyển tiếp: "T-007 · tên việc" hoặc tên hội thoại. */
  label: string
  /** Có giá trị khi là chat của việc (tệp vào tài liệu việc, R-126). */
  taskId?: string
  /** R-124: trích một đoạn chữ làm khung trả lời. */
  onQuote: (m: Message, fragment: string) => void
}

const Ctx = createContext<ChatScopeValue | null>(null)
export const ChatScopeProvider = Ctx.Provider

export function useChatScope(): ChatScopeValue {
  const v = useContext(Ctx)
  if (!v) throw new Error('ChatScopeProvider missing')
  return v
}
