import { DEMO_NOW } from '../../mock/demoToday'
import type {
  DepType,
  Dependency,
  ChecklistItem,
  Message,
  StatusCode,
  Task,
  TaskDoc,
  DocRole,
} from '../../mock/types'
import { daysSince, formatShortDate } from '../../shared/format'

export type TaskMap = Map<string, Task>

export const toTaskMap = (tasks: Task[]): TaskMap => new Map(tasks.map((t) => [t.id, t]))

export const isClosed = (status: StatusCode): boolean => status === 'HOAN_THANH' || status === 'DA_HUY'

export const isBlockingType = (type: DepType): boolean => type === 'CHAN_CUNG' || type === 'MOC'

export type RelationLike = Pick<Dependency, 'blockerId' | 'waitingId' | 'type'> & { id?: string }

/** Bảng 4.1: quan hệ đã thoả chưa. */
export function isSatisfied(dep: Dependency, byId: TaskMap): boolean {
  const a = byId.get(dep.blockerId)
  const aDone = a?.status === 'HOAN_THANH'
  switch (dep.type) {
    case 'CHAN_CUNG':
      return aDone
    case 'MOC':
      return dep.checkpointSatisfied === true || aDone
    case 'HAU_KIEM':
      return aDone
    default:
      return false
  }
}

/** R-01: quan hệ đang chặn. */
export function isActiveBlocking(dep: Dependency, byId: TaskMap): boolean {
  if (!isBlockingType(dep.type)) return false
  const a = byId.get(dep.blockerId)
  if (!a || a.status === 'DA_HUY') return false
  return !isSatisfied(dep, byId)
}

/** R-01: việc chặn đã huỷ, cần xem lại. */
export function needsReview(dep: Dependency, byId: TaskMap): boolean {
  if (!isBlockingType(dep.type)) return false
  return byId.get(dep.blockerId)?.status === 'DA_HUY' && !isSatisfied(dep, byId)
}

/** R-02: các quan hệ đang chặn trỏ vào B (rỗng nếu B đã đóng). */
export function blockedByOf(taskId: string, deps: Dependency[], byId: TaskMap): Dependency[] {
  const b = byId.get(taskId)
  if (!b || isClosed(b.status)) return []
  return deps.filter((d) => d.waitingId === taskId && isActiveBlocking(d, byId))
}

/** R-03: các quan hệ đang chặn đi từ A tới một B chưa đóng. */
export function blockingOutOf(taskId: string, deps: Dependency[], byId: TaskMap): Dependency[] {
  return deps.filter((d) => {
    if (d.blockerId !== taskId || !isActiveBlocking(d, byId)) return false
    const b = byId.get(d.waitingId)
    return !!b && !isClosed(b.status)
  })
}

export function impactOf(taskId: string, deps: Dependency[], byId: TaskMap) {
  const out = blockingOutOf(taskId, deps, byId)
  const owners = new Set(out.map((d) => byId.get(d.waitingId)?.ownerId))
  return { count: out.length, people: owners.size, deps: out }
}

/** R-04 */
export function sinceText(dep: Dependency): string {
  return `chờ từ ${formatShortDate(dep.since)} (${daysSince(dep.since)} ngày)`
}

export type RelationTone = 'block' | 'ok' | 'info' | 'warn'

/** Câu hiển thị ở việc B (bảng 4.1). */
export function describeForWaiting(dep: Dependency, byId: TaskMap): { text: string; tone: RelationTone } {
  const a = dep.blockerId
  if (needsReview(dep, byId)) return { text: 'Việc chặn đã huỷ: cần xem lại', tone: 'warn' }
  const sat = isSatisfied(dep, byId)
  const bClosed = isClosed(byId.get(dep.waitingId)?.status ?? 'MOI')
  const waitTone: RelationTone = bClosed ? 'info' : 'block'
  switch (dep.type) {
    case 'CHAN_CUNG':
      return sat
        ? { text: `${a} đã xong, hết chờ`, tone: 'ok' }
        : { text: `Đang chờ ${a}`, tone: waitTone }
    case 'MOC':
      return sat
        ? { text: `Đã đạt mốc '${dep.checkpointLabel}' của ${a}`, tone: 'ok' }
        : { text: `Đang chờ mốc '${dep.checkpointLabel}' của ${a}`, tone: waitTone }
    case 'SONG_SONG':
      return { text: `Chạy song song với ${a}`, tone: 'info' }
    case 'HAU_KIEM':
      return {
        text: `Sẽ được hậu kiểm bởi ${a} · ${sat ? 'đã kiểm' : 'chưa kiểm'}`,
        tone: 'info',
      }
  }
}

/** Câu hiển thị ở việc A (bảng 4.1). */
export function describeForBlocker(dep: Dependency, byId: TaskMap): { text: string; tone: RelationTone } {
  const b = dep.waitingId
  if (needsReview(dep, byId)) return { text: 'Việc chặn đã huỷ: cần xem lại', tone: 'warn' }
  const sat = isSatisfied(dep, byId)
  const bClosed = isClosed(byId.get(b)?.status ?? 'MOI')
  const blockTone: RelationTone = bClosed ? 'info' : 'block'
  switch (dep.type) {
    case 'CHAN_CUNG':
      return sat ? { text: `Đã hết chặn ${b}`, tone: 'ok' } : { text: `Đang chặn ${b}`, tone: blockTone }
    case 'MOC':
      return sat
        ? { text: `Đã đạt mốc '${dep.checkpointLabel}' cho ${b}`, tone: 'ok' }
        : { text: `${b} chờ mốc '${dep.checkpointLabel}'`, tone: blockTone }
    case 'SONG_SONG':
      return { text: `Chạy song song với ${b}`, tone: 'info' }
    case 'HAU_KIEM':
      return { text: `Hậu kiểm ${b}`, tone: 'info' }
  }
}

/** Câu mô tả quan hệ theo từng loại (bảng 4.1), dùng cho bản xem trước khi thêm. */
export function describeRelationSentence(
  type: DepType,
  waitingId: string,
  blockerId: string,
  label?: string,
): string {
  switch (type) {
    case 'CHAN_CUNG':
      return `${waitingId}: Đang chờ ${blockerId}`
    case 'MOC':
      return `${waitingId}: Đang chờ mốc '${label?.trim() || '…'}' của ${blockerId}`
    case 'SONG_SONG':
      return `${waitingId}: Chạy song song với ${blockerId}`
    case 'HAU_KIEM':
      return `${waitingId}: Sẽ được hậu kiểm bởi ${blockerId}`
  }
}

/** R-09: tìm vòng nếu thêm cạnh blocker → waiting. Trả về chuỗi ID của vòng, hoặc null. */
export function findCycle(
  relations: RelationLike[],
  blockerId: string,
  waitingId: string,
  ignoreId?: string,
): string[] | null {
  const edges = relations.filter((r) => isBlockingType(r.type) && (!ignoreId || r.id !== ignoreId))
  const seen = new Set<string>()
  const walk = (node: string, path: string[]): string[] | null => {
    if (node === blockerId) return path
    if (seen.has(node)) return null
    seen.add(node)
    for (const e of edges) {
      if (e.blockerId === node) {
        const found = walk(e.waitingId, [...path, e.waitingId])
        if (found) return found
      }
    }
    return null
  }
  const path = walk(waitingId, [waitingId])
  return path ? [blockerId, ...path] : null
}

/** R-09: kiểm tra thêm hoặc đổi loại. Trả về thông báo lỗi hoặc null. */
export function validateRelation(
  relations: RelationLike[],
  blockerId: string,
  waitingId: string,
  type: DepType,
  ignoreId?: string,
): string | null {
  if (blockerId === waitingId) return 'Không thể: một việc không thể phụ thuộc chính nó'
  const dup = relations.some(
    (r) =>
      (!ignoreId || r.id !== ignoreId) &&
      ((r.blockerId === blockerId && r.waitingId === waitingId) ||
        (r.blockerId === waitingId && r.waitingId === blockerId)),
  )
  if (dup) return `Không thể: đã có quan hệ giữa ${blockerId} và ${waitingId}`
  if (isBlockingType(type)) {
    const cycle = findCycle(relations, blockerId, waitingId, ignoreId)
    if (cycle) return `Không thể: sẽ tạo vòng phụ thuộc ${cycle.join(' → ')}`
  }
  return null
}

/** R-52 */
export function progressOf(task: Task, all: Task[]): { done: number; total: number } | null {
  const subs = all.filter((t) => t.parentId === task.id && t.status !== 'DA_HUY')
  const total = task.checklist.length + subs.length
  if (total === 0) return null
  const done = task.checklist.filter((c) => c.done).length + subs.filter((t) => t.status === 'HOAN_THANH').length
  return { done, total }
}

/** R-61 */
export function applyDocRole(taskDocs: TaskDoc[], taskId: string, docId: string, role: DocRole): TaskDoc[] {
  return taskDocs.map((td) =>
    td.taskId === taskId && td.docId === docId
      ? { ...td, role, primary: role === 'KET_QUA' ? td.primary : false }
      : td,
  )
}

/** R-61: mỗi task tối đa một Output chính; chỉ tệp vai trò Kết quả. */
export function applyPrimaryDoc(taskDocs: TaskDoc[], taskId: string, docId: string): TaskDoc[] {
  const target = taskDocs.find((td) => td.taskId === taskId && td.docId === docId)
  if (!target || target.role !== 'KET_QUA') return taskDocs
  return taskDocs.map((td) => (td.taskId === taskId ? { ...td, primary: td.docId === docId } : td))
}

/** R-40: chuyển sang Chờ duyệt mà thiếu approverId thì gán assignerId. */
export function statusPatch(task: Task, status: StatusCode): Partial<Task> {
  if (status === 'CHO_DUYET' && !task.approverId) return { status, approverId: task.assignerId }
  return { status }
}

/** YK-064: Đồng phụ trách, Phối hợp, Theo dõi là ba vai trò độc lập. */
export type TeamRole = 'coOwnerIds' | 'helperIds' | 'followerIds'
export type Team = Record<TeamRole, string[]>
export const TEAM_ROLES: { key: TeamRole; label: string; hint: string }[] = [
  { key: 'coOwnerIds', label: 'Đồng phụ trách', hint: 'Cùng chịu trách nhiệm về kết quả' },
  { key: 'helperIds', label: 'Phối hợp', hint: 'Cùng làm, cập nhật tiến độ' },
  { key: 'followerIds', label: 'Theo dõi', hint: 'Nắm tình hình, trao đổi; không làm việc này' },
]
export const teamOf = (t: Task): Team => ({ coOwnerIds: t.coOwnerIds ?? [], helperIds: t.helperIds ?? [], followerIds: t.followerIds })
/** Đặt người cho một vai trò; mỗi người giữ một vai trò, chọn ở vai trò mới thì rời vai trò cũ. */
export function setTeam(team: Team, key: TeamRole, ids: string[], ownerId: string): Team {
  const out = {} as Team
  for (const r of TEAM_ROLES) out[r.key] = r.key === key ? ids.filter((x) => x !== ownerId) : team[r.key].filter((x) => !ids.includes(x))
  return out
}

export const formatTaskId = (n: number): string => `T-${String(n).padStart(3, '0')}`

/** Lõi tạo việc nhỏ: owner/hạn/dự án theo mẹ (R-51, R-85). */
export function subtaskBase(parent: Task, id: string, name: string, done: boolean): Task {
  return {
    id,
    name,
    projectId: parent.projectId,
    parentId: parent.id,
    ownerId: parent.ownerId,
    assignerId: parent.assignerId,
    approverId: parent.approverId ?? parent.assignerId,
    followerIds: [],
    status: done ? 'HOAN_THANH' : 'MOI',
    priority: parent.priority,
    due: parent.due,
    // Không bắt đầu sau hạn của mẹ: việc nhỏ trên mẹ đã quá hạn vẫn không bị cảnh báo.
    startDate: Date.parse(parent.due) < Date.parse(DEMO_NOW) ? parent.due : DEMO_NOW,
    viewedBy: [],
    description: '',
    expectedOutput: '',
    checklist: [],
    outputAcceptance: 'CHUA',
  }
}

/** R-51 */
export function buildSubtask(parent: Task, item: ChecklistItem, id: string): Task {
  return { ...subtaskBase(parent, id, item.text, item.done), fromChecklistItemId: item.id }
}

/** R-85: tên = 80 ký tự đầu của tin (gộp xuống dòng), ghi fromMessageId. */
export function buildSubtaskFromMessage(parent: Task, message: Message, id: string): Task {
  const name = message.text.replace(/\s+/g, ' ').trim().slice(0, 80) || 'Tệp đính kèm'
  return { ...subtaskBase(parent, id, name, false), fromMessageId: message.id }
}

/** R-80: giờ tin = DEMO_NOW + số phút theo bộ đếm, không dùng giờ thật (R-27). */
export const messageAt = (minute: number): string => new Date(Date.parse(DEMO_NOW) + minute * 60_000).toISOString()

/** YK-072: thu hồi được trong 24 giờ kể từ lúc gửi, cả Trao đổi của việc lẫn Nhắn tin. */
export const RECALL_HOURS = 24
export const canRecall = (m: Message, nowMinute: number): boolean => Date.parse(messageAt(nowMinute)) - Date.parse(m.at) <= RECALL_HOURS * 3_600_000

/** R-84: tên tệp giả tự sinh. */
export const fakeDocName = (n: number): string => `Tai_lieu_demo_${n}.pdf`

/** R-81: 1 dòng đầu của tin. */
export const firstLine = (text: string): string => text.trim().split(/\r?\n/)[0] ?? ''

/** R-83: đoạn '@truy vấn' đang gõ ngay trước con trỏ, hoặc null. */
export function activeMention(text: string, caret: number): { start: number; query: string } | null {
  const m = /(^|\s)@([^@\n]{0,30})$/.exec(text.slice(0, caret))
  if (!m) return null
  return { start: caret - m[2].length - 1, query: m[2] }
}

/** R-83: thay đoạn đang gõ bằng '@Tên '; trả về text mới và vị trí con trỏ. */
export function insertMention(text: string, caret: number, start: number, name: string): { text: string; caret: number } {
  const ins = `@${name} `
  return { text: text.slice(0, start) + ins + text.slice(caret), caret: start + ins.length }
}

/** R-83: tách text thành đoạn thường / đoạn @Tên được nhắc (để tô đậm). */
export function splitMentions(text: string, names: string[]): { text: string; mention: boolean }[] {
  if (names.length === 0) return [{ text, mention: false }]
  const esc = [...names].sort((a, b) => b.length - a.length).map((n) => `@${n}`.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const parts = text.split(new RegExp(`(${esc.join('|')})`))
  return parts.filter((p) => p !== '').map((p) => ({ text: p, mention: names.some((n) => p === `@${n}`) }))
}

/** R-88: hiện tên khi khác người trước, hoặc cách tin trước quá 5 phút. */
export function showsHeader(prev: Message | undefined, m: Message): boolean {
  if (!prev || prev.authorId !== m.authorId) return true
  return Date.parse(m.at) - Date.parse(prev.at) > 5 * 60_000
}

/** R-70 */
export function validateTaskName(name: string): string | null {
  const t = name.trim()
  if (!t) return 'Vui lòng nhập tên việc'
  if (t.length > 200) return 'Tên việc tối đa 200 ký tự'
  return null
}
