import { useCallback, useState } from 'react'
import type { Message } from '../../mock/types'
import type { MentionCandidate } from './selectors'

/** Tệp đang chờ gửi trong ô soạn (R-125). Chỉ giữ tên, cỡ, loại; không giữ nội dung. */
export interface DraftFile {
  key: string
  name: string
  sizeKb: number
  kind: string
  /** MAY = tải từ máy/dán/kéo thả, KHO = Kho tài liệu, VIEC = tài liệu đã có của việc (chỉ liên kết). */
  source: 'MAY' | 'KHO' | 'VIEC'
  docId?: string
  caption: string
  /** R-150: tên gốc của tệp và tên đề xuất theo quy tắc (tên hiện tại là `name`). */
  originalName?: string
  ruleName?: string
  /** YK-076: gửi làm bản mới của tài liệu đã có trong việc. */
  seriesId?: string
}

export interface ComposerDraft {
  text: string
  picked: MentionCandidate[]
  files: DraftFile[]
  replyTo: Message | null
  /** Đoạn chữ được trích từ tin đang trả lời (R-124). */
  quote: string | null
}

export const EMPTY_DRAFT: ComposerDraft = { text: '', picked: [], files: [], replyTo: null, quote: null }

/** Nháp tin theo khoá (việc hoặc hội thoại), nằm ở cha để chuyển tab không mất nháp. */
export function useDrafts() {
  const [map, setMap] = useState<Record<string, ComposerDraft>>({})
  const get = useCallback((key: string): ComposerDraft => map[key] ?? EMPTY_DRAFT, [map])
  const patch = useCallback(
    (key: string, p: Partial<ComposerDraft>) => setMap((m) => ({ ...m, [key]: { ...(m[key] ?? EMPTY_DRAFT), ...p } })),
    [],
  )
  return { get, patch }
}
