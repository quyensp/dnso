import { DEMO_NOW, ME } from '../../mock/demoToday'
import { baselineNotifications } from '../../mock/notifications'
import type { Message, NotificationItem, Task } from '../../mock/types'
import { formatDate } from '../../shared/format'
import { firstLine } from '../tasks/rules'
import { isOverdue } from '../tasks/selectors'

export interface NotifGroup {
  /** `task:T-007` hoặc `conv:C-01`. */
  key: string
  taskId?: string
  convId?: string
  items: NotificationItem[]
  urgent: boolean
  read: boolean
  at: string
}

/** R-114: thông báo sinh từ dữ liệu demo (không có hệ thống thông báo thật). */
export function buildNotifications(tasks: Task[], messages: Message[], fired: string[] = [], mutedTasks: string[] = [], mutedConvs: string[] = []): NotificationItem[] {
  const out: NotificationItem[] = [...baselineNotifications]
  // R-147: "Nhắc tôi sau" đã đến giờ
  for (const mid of fired) {
    const m = messages.find((x) => x.id === mid)
    if (m) out.push({ id: `rm-${mid}`, kind: 'NHAC', taskId: m.taskId, convId: m.convId, text: `Đến giờ nhắc: ${firstLine(m.text) || 'tệp đính kèm'}`, at: DEMO_NOW, urgent: true })
  }
  const byId = new Map(tasks.map((t) => [t.id, t]))
  for (const m of messages) {
    if (m.authorId === ME) continue
    const mine = m.mentionIds.includes(ME)
    const followed = !!m.taskId && !!byId.get(m.taskId)?.followerIds.includes(ME)
    if (!mine && !followed) continue
    out.push({
      id: `${mine ? 'nh' : 'tm'}-${m.id}`,
      kind: mine ? 'NHAC' : 'TIN_MOI',
      taskId: m.taskId,
      convId: m.convId,
      actorId: m.authorId,
      text: `${mine ? 'nhắc bạn' : 'nhắn'}: ${firstLine(m.text)}`,
      at: m.at,
      urgent: mine,
    })
  }
  for (const t of tasks) {
    if (t.status === 'CHO_DUYET' && t.approverId === ME) {
      out.push({ id: `du-${t.id}`, kind: 'DUYET', taskId: t.id, text: `${t.id} đang chờ bạn duyệt`, at: DEMO_NOW, urgent: true })
    }
    if (t.ownerId === ME && isOverdue(t)) {
      out.push({ id: `qh-${t.id}`, kind: 'QUA_HAN', taskId: t.id, text: `${t.id} đã quá hạn (hạn ${formatDate(t.due)})`, at: t.due, urgent: true })
    }
  }
  return out.filter((n) => !(n.taskId && mutedTasks.includes(n.taskId)) && !(n.convId && mutedConvs.includes(n.convId)))
}

/**
 * Gộp theo việc/hội thoại trước; nhóm vào "Cần xử lý" nếu có ít nhất một thông báo cần xử lý,
 * ngược lại vào "Khác". Mới nhất trước.
 */
export function groupNotifications(items: NotificationItem[], readIds: string[]): { urgent: NotifGroup[]; other: NotifGroup[] } {
  const map = new Map<string, NotificationItem[]>()
  for (const it of items) {
    const key = it.taskId ? `task:${it.taskId}` : `conv:${it.convId}`
    map.set(key, [...(map.get(key) ?? []), it])
  }
  const groups: NotifGroup[] = [...map.entries()]
    .map(([key, its]) => {
      const sorted = [...its].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
      return {
        key,
        taskId: sorted[0].taskId,
        convId: sorted[0].convId,
        items: sorted,
        urgent: sorted.some((i) => i.urgent),
        read: sorted.every((i) => readIds.includes(i.id)),
        at: sorted[0].at,
      }
    })
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
  return { urgent: groups.filter((g) => g.urgent), other: groups.filter((g) => !g.urgent) }
}
