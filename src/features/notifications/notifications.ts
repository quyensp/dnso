import { mentionsPerson } from '../../shared/rich/richText'
import { DEMO_NOW, ME } from '../../mock/demoToday'
import { baselineNotifications } from '../../mock/notifications'
import type { LeaveRequest } from '../../mock/leaveRequests'
import type { Message, NotificationItem, Task } from '../../mock/types'
import { TYPE_LABELS } from '../hr/leaveRules'
import { formatDate } from '../../shared/format'
import { firstLine } from '../tasks/rules'
import { isOverdue } from '../tasks/selectors'

export interface NotifGroup {
  /** `task:T-007` hoặc `conv:C-01`. */
  key: string
  taskId?: string
  convId?: string
  leaveId?: string
  items: NotificationItem[]
  urgent: boolean
  read: boolean
  at: string
}

/** Tin trong chat của đơn từ có `taskId` dạng DT-…: mở đơn, không mở việc. */
const refOf = (m: Message): { taskId?: string; convId?: string; leaveId?: string } =>
  m.taskId?.startsWith('DT-') ? { leaveId: m.taskId } : { taskId: m.taskId, convId: m.convId }

/** R-114: thông báo sinh từ dữ liệu demo (không có hệ thống thông báo thật). */
export function buildNotifications(tasks: Task[], messages: Message[], fired: string[] = [], mutedTasks: string[] = [], mutedConvs: string[] = [], leaves: LeaveRequest[] = []): NotificationItem[] {
  const out: NotificationItem[] = [...baselineNotifications]
  // R-147: "Nhắc tôi sau" đã đến giờ
  for (const mid of fired) {
    const m = messages.find((x) => x.id === mid)
    if (m && !m.recalled) out.push({ id: `rm-${mid}`, kind: 'NHAC', ...refOf(m),  text: `Đến giờ nhắc: ${firstLine(m.text) || 'tệp đính kèm'}`, at: DEMO_NOW, urgent: true })
  }
  const byId = new Map(tasks.map((t) => [t.id, t]))
  for (const m of messages) {
    if (m.authorId === ME || m.recalled) continue
    const mine = m.mentionIds.includes(ME)
    const mt = m.taskId ? byId.get(m.taskId) : undefined
    const followed = !!mt && [...(mt.coOwnerIds ?? []), ...(mt.helperIds ?? []), ...mt.followerIds].includes(ME)
    if (!mine && !followed) continue
    out.push({
      id: `${mine ? 'nh' : 'tm'}-${m.id}`,
      kind: mine ? 'NHAC' : 'TIN_MOI',
      ...refOf(m),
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
    if (t.assignerId !== ME && mentionsPerson(t.description, ME)) {
      out.push({ id: `md-${t.id}`, kind: 'NHAC', taskId: t.id, actorId: t.assignerId, text: `nhắc bạn trong mô tả ${t.id} · ${t.name}`, at: DEMO_NOW, urgent: true })
    }
    if (t.ownerId === ME && isOverdue(t)) {
      out.push({ id: `qh-${t.id}`, kind: 'QUA_HAN', taskId: t.id, text: `${t.id} đã quá hạn (hạn ${formatDate(t.due)})`, at: t.due, urgent: true })
    }
  }
  // R-143: đơn từ. Người duyệt: đơn chờ mình (Cần xử lý). Người gửi: đơn được duyệt (Khác) hoặc bị từ chối (Cần xử lý).
  for (const r of leaves) {
    const label = TYPE_LABELS[r.type]
    if (r.status === 'CHO_DUYET' && r.approverId === ME) {
      out.push({ id: `dtd-${r.id}`, kind: 'DUYET', leaveId: r.id, actorId: r.senderId, text: `gửi ${label.toLowerCase()} ${r.id} chờ bạn duyệt`, at: r.createdAt, urgent: true })
    }
    if (r.senderId === ME && (r.status === 'DA_DUYET' || r.status === 'DA_GHI_CONG')) {
      out.push({ id: `dtk-${r.id}`, kind: 'TRANG_THAI', leaveId: r.id, actorId: r.approverId, text: `đã duyệt ${label.toLowerCase()} ${r.id}`, at: r.decidedAt ?? r.createdAt, urgent: false })
    }
    if (r.senderId === ME && r.status === 'TU_CHOI') {
      out.push({ id: `dtt-${r.id}`, kind: 'TRANG_THAI', leaveId: r.id, actorId: r.approverId, text: `đã từ chối ${label.toLowerCase()} ${r.id}: ${r.decisionNote ?? ''}`, at: r.decidedAt ?? r.createdAt, urgent: true })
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
    const key = it.taskId ? `task:${it.taskId}` : it.leaveId ? `leave:${it.leaveId}` : `conv:${it.convId}`
    map.set(key, [...(map.get(key) ?? []), it])
  }
  const groups: NotifGroup[] = [...map.entries()]
    .map(([key, its]) => {
      const sorted = [...its].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
      return {
        key,
        taskId: sorted[0].taskId,
        convId: sorted[0].convId,
        leaveId: sorted[0].leaveId,
        items: sorted,
        urgent: sorted.some((i) => i.urgent),
        read: sorted.every((i) => readIds.includes(i.id)),
        at: sorted[0].at,
      }
    })
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
  return { urgent: groups.filter((g) => g.urgent), other: groups.filter((g) => !g.urgent) }
}
