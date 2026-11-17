import type { Conversation, Message } from '../../mock/types'
import { dayNumber, formatShortDate, normalize } from '../../shared/format'
import { DEMO_NOW } from '../../mock/demoToday'
import { messagesOfConv } from '../tasks/selectors'
import { personScore } from '../people/search'
import { personById } from '../../mock/directory'
import { ME } from '../../mock/demoToday'

export type ConvFilter = 'tat-ca' | 'nhom' | 'rieng'

export const CONV_FILTER_LABELS: Record<ConvFilter, string> = {
  'tat-ca': 'Tất cả',
  nhom: 'Nhóm',
  rieng: 'Tin riêng',
}

export interface ConvRow {
  conv: Conversation
  last: Message | undefined
}

/** R-110: sắp theo tin mới nhất, nhóm ghim đứng đầu; lọc loại và tìm (bỏ dấu) theo tên hoặc nội dung xem trước. */
export function conversationRows(convs: Conversation[], messages: Message[], filter: ConvFilter, q: string): ConvRow[] {
  const n = normalize(q.trim())
  const rows = convs
    .map((conv) => {
      const list = messagesOfConv(messages, conv.id)
      return { conv, last: list[list.length - 1] }
    })
    .filter(({ conv }) => filter === 'tat-ca' || (filter === 'nhom' ? conv.kind === 'NHOM' : conv.kind === 'RIENG'))
    .filter(({ conv, last }) => {
      if (!n) return true
      if (normalize(conv.name).includes(n) || normalize(last?.text ?? '').includes(n)) return true
      // R-139: tin riêng khớp theo người (username, chữ viết tắt, mã đơn vị, email)
      const other = conv.kind === 'RIENG' ? personById.get(conv.memberIds.find((m) => m !== ME) ?? '') : undefined
      return !!other && personScore(other, q) > 0
    })
  const time = (r: ConvRow) => (r.last ? Date.parse(r.last.at) : 0)
  return rows.sort((a, b) => Number(b.conv.pinned) - Number(a.conv.pinned) || time(b) - time(a))
}

/** Số chưa đọc theo loại (R-110). */
export function unreadByFilter(convs: Conversation[]): Record<ConvFilter, number> {
  const sum = (xs: Conversation[]) => xs.reduce((n, c) => n + c.unread, 0)
  return {
    'tat-ca': sum(convs),
    nhom: sum(convs.filter((c) => c.kind === 'NHOM')),
    rieng: sum(convs.filter((c) => c.kind === 'RIENG')),
  }
}

/** Giờ trong ngày mô phỏng, ngày khác thì dd/mm. */
export function rowTime(iso: string): string {
  if (dayNumber(iso) === dayNumber(DEMO_NOW)) {
    const d = new Date(Date.parse(iso) + 7 * 3600_000)
    return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`
  }
  return formatShortDate(iso)
}
