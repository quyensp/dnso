import { DEMO_NOW, ME } from '../../mock/demoToday'
import { projects } from '../../mock/projects'
import { people } from '../../mock/people'
import type { Dependency, Message, StatusCode, Task, TaskDoc } from '../../mock/types'
import { isBefore, normalize } from '../../shared/format'
import { searchPeople } from '../people/search'
import { blockedByOf, blockingOutOf, isClosed, toTaskMap, type TaskMap } from './rules'

export type Scope = 'all' | 'own' | 'assigned' | 'follow' | 'approve' | 'unit'
export type Flag = 'overdue' | 'blocked' | 'blocking'

export interface Filters {
  scope: Scope
  statuses: StatusCode[]
  flags: Flag[]
  /** Lọc theo người phụ trách (từ thẻ người R-139, thanh khối lượng R-135). */
  owner?: string
  /** Lọc theo mã đơn vị của người phụ trách (Tiến độ theo phòng R-135). */
  unit?: string
  /** Việc Hoàn thành có Output chính, nghiệm thu "Chưa" (Kết quả chờ nghiệm thu, R-135). */
  accept?: boolean
}

export const EMPTY_FILTERS: Filters = { scope: 'all', statuses: [], flags: [] }

export const SCOPE_LABELS: Record<Scope, string> = {
  all: 'Tất cả',
  own: 'Tôi phụ trách',
  assigned: 'Công việc tôi giao',
  follow: 'Tôi theo dõi',
  approve: 'Chờ tôi duyệt',
  unit: 'Phòng tôi',
}

export const FLAG_LABELS: Record<Flag, string> = {
  overdue: 'Quá hạn',
  blocked: 'Bị chặn',
  blocking: 'Đang chặn',
}

const SCOPES = Object.keys(SCOPE_LABELS) as Scope[]
const FLAGS = Object.keys(FLAG_LABELS) as Flag[]
const STATUSES: StatusCode[] = ['MOI', 'DANG_LAM', 'CHO_DUYET', 'HOAN_THANH', 'DA_HUY']

/** `loc` trên URL: danh sách token cách nhau dấu phẩy, ví dụ `scope:approve,st:MOI,flag:blocked`. */
export function parseLoc(loc: string | null): Filters {
  const f: Filters = { scope: 'all', statuses: [], flags: [] }
  for (const token of (loc ?? '').split(',')) {
    const [k, v] = token.split(':')
    if (k === 'owner' && v) f.owner = v
    if (k === 'unit' && v) f.unit = v
    if (k === 'acc' && v === 'cho') f.accept = true
    if (k === 'scope' && SCOPES.includes(v as Scope)) f.scope = v as Scope
    else if (k === 'st' && STATUSES.includes(v as StatusCode) && !f.statuses.includes(v as StatusCode)) f.statuses.push(v as StatusCode)
    else if (k === 'flag' && FLAGS.includes(v as Flag) && !f.flags.includes(v as Flag)) f.flags.push(v as Flag)
  }
  return f
}

export function serializeLoc(f: Filters): string {
  const tokens: string[] = []
  if (f.scope !== 'all') tokens.push(`scope:${f.scope}`)
  for (const s of f.statuses) tokens.push(`st:${s}`)
  for (const fl of f.flags) tokens.push(`flag:${fl}`)
  if (f.owner) tokens.push(`owner:${f.owner}`)
  if (f.unit) tokens.push(`unit:${f.unit}`)
  if (f.accept) tokens.push('acc:cho')
  return tokens.join(',')
}

export const countFilters = (f: Filters): number => (f.scope !== 'all' ? 1 : 0) + f.statuses.length + f.flags.length + (f.owner ? 1 : 0) + (f.unit ? 1 : 0) + (f.accept ? 1 : 0)

/** R-25 */
export const isOverdue = (t: Task): boolean => !isClosed(t.status) && isBefore(t.due, DEMO_NOW)

export interface DataCtx {
  tasks: Task[]
  deps: Dependency[]
  byId: TaskMap
  /** Quan hệ việc–tài liệu, cần cho bộ lọc "chờ nghiệm thu". */
  taskDocs: TaskDoc[]
}

export const makeCtx = (tasks: Task[], deps: Dependency[], taskDocs: TaskDoc[] = []): DataCtx => ({ tasks, deps, byId: toTaskMap(tasks), taskDocs })

/** R-135: Hoàn thành, có Output chính, nghiệm thu "Chưa". */
export const isPendingAcceptance = (t: Task, taskDocs: TaskDoc[]): boolean =>
  t.status === 'HOAN_THANH' && t.outputAcceptance === 'CHUA' && taskDocs.some((td) => td.taskId === t.id && td.primary)

const personUnit = (id: string): string | undefined => people.find((p) => p.id === id)?.unitId

export function matchesScope(t: Task, scope: Scope): boolean {
  switch (scope) {
    case 'unit':
      return personUnit(t.ownerId) === personUnit(ME)
    case 'own':
      return t.ownerId === ME
    case 'assigned':
      return t.assignerId === ME && t.ownerId !== ME
    case 'follow':
      return t.followerIds.includes(ME)
    case 'approve':
      return t.status === 'CHO_DUYET' && t.approverId === ME
    default:
      return true
  }
}

export function taskFlags(t: Task, ctx: DataCtx) {
  return {
    overdue: isOverdue(t),
    blocked: blockedByOf(t.id, ctx.deps, ctx.byId).length > 0,
    blocking: blockingOutOf(t.id, ctx.deps, ctx.byId).length > 0,
  }
}

/** R-26 */
export function matchesQuery(t: Task, q: string): boolean {
  const n = normalize(q.trim())
  if (!n) return true
  return normalize(t.name).includes(n) || normalize(t.id).includes(n)
}

export function matchesFilters(t: Task, f: Filters, q: string, ctx: DataCtx): boolean {
  if (!matchesScope(t, f.scope)) return false
  if (f.owner && t.ownerId !== f.owner) return false
  if (f.unit && personUnit(t.ownerId) !== f.unit) return false
  if (f.accept && !isPendingAcceptance(t, ctx.taskDocs)) return false
  if (f.statuses.length && !f.statuses.includes(t.status)) return false
  if (f.flags.length) {
    const flags = taskFlags(t, ctx)
    if (!f.flags.every((fl) => flags[fl])) return false
  }
  return matchesQuery(t, q)
}

export function pinnedCounts(ctx: DataCtx) {
  return {
    overdue: ctx.tasks.filter((t) => !t.parentId && isOverdue(t)).length,
    approve: ctx.tasks.filter((t) => !t.parentId && matchesScope(t, 'approve')).length,
    own: ctx.tasks.filter((t) => !t.parentId && matchesScope(t, 'own') && !isClosed(t.status)).length,
    unit: ctx.tasks.filter((t) => !t.parentId && matchesScope(t, 'unit')).length,
    blocked: ctx.tasks.filter((t) => !t.parentId && taskFlags(t, ctx).blocked).length,
  }
}

/** Sắp xếp mặc định: Quá hạn trước, rồi Hạn tăng dần. */
export function compareTasks(a: Task, b: Task): number {
  const oa = isOverdue(a) ? 0 : 1
  const ob = isOverdue(b) ? 0 : 1
  if (oa !== ob) return oa - ob
  const da = new Date(a.due).getTime()
  const db = new Date(b.due).getTime()
  if (da !== db) return da - db
  return a.id.localeCompare(b.id)
}

export interface Row {
  task: Task
  /** Hàng mẹ không khớp lọc, chỉ hiện làm ngữ cảnh cho việc nhỏ khớp. */
  muted: boolean
  children: Row[]
}

export interface Group {
  id: string
  title: string
  rows: Row[]
  emptyLabel?: string
}

export type GroupMode = 'du-an' | 'khong'

export function buildList(ctx: DataCtx, f: Filters, q: string, mode: GroupMode) {
  const active = countFilters(f) > 0 || q.trim().length > 0
  const matches = new Set(ctx.tasks.filter((t) => matchesFilters(t, f, q, ctx)).map((t) => t.id))
  const roots: Row[] = []
  for (const t of [...ctx.tasks].filter((x) => !x.parentId).sort(compareTasks)) {
    const subs = ctx.tasks.filter((x) => x.parentId === t.id).sort(compareTasks)
    const children = (active ? subs.filter((s) => matches.has(s.id)) : subs).map((s) => ({
      task: s,
      muted: false,
      children: [],
    }))
    const selfMatch = matches.has(t.id)
    if (!active || selfMatch || children.length > 0) {
      roots.push({ task: t, muted: active && !selfMatch, children })
    }
  }
  const matchCount = matches.size
  const matched = ctx.tasks.filter((t) => matches.has(t.id))
  const matchRoots = ctx.tasks.filter((t) => !t.parentId && matches.has(t.id)).length
  if (mode === 'khong') {
    return { groups: [{ id: 'all', title: '', rows: roots }] as Group[], matchCount, matchRoots, active, matched }
  }
  const groups: Group[] = projects.map((p) => ({
    id: p.id,
    title: p.name,
    rows: roots.filter((r) => r.task.projectId === p.id),
    emptyLabel: 'Chưa có việc',
  }))
  groups.push({
    id: 'none',
    title: 'Không thuộc dự án',
    rows: roots.filter((r) => !r.task.projectId),
  })
  return { groups: groups.filter((g) => g.rows.length > 0 || !active), matchCount, matchRoots, active, matched }
}

/** R-07: ô Phụ thuộc trong danh sách. */
export interface DepLine {
  text: string
  /** Người đang chờ (hiện bằng PersonName, R-139). */
  ownerId?: string
}

export function dependencyCell(t: Task, ctx: DataCtx): DepLine[] {
  const waits = blockedByOf(t.id, ctx.deps, ctx.byId)
  const blocks = blockingOutOf(t.id, ctx.deps, ctx.byId)
  const out: DepLine[] = []
  if (waits.length === 1) {
    const a = ctx.byId.get(waits[0].blockerId)
    out.push({ text: '⏳ Chờ ', ownerId: a?.ownerId })
  } else if (waits.length >= 2) {
    out.push({ text: `⏳ Chờ ${waits.length} việc` })
  }
  if (blocks.length > 0) out.push({ text: `⛔ Chặn ${blocks.length} việc` })
  return out
}

/** R-88: tin của một việc, cũ → mới (sắp theo `at`, ổn định theo thứ tự lưu). */
export function messagesOf(messages: Message[], taskId: string): Message[] {
  return messages
    .map((m, i) => ({ m, i }))
    .filter(({ m }) => m.taskId === taskId)
    .sort((a, b) => Date.parse(a.m.at) - Date.parse(b.m.at) || a.i - b.i)
    .map(({ m }) => m)
}

export interface MentionCandidate {
  id: string
  name: string
  title: string
  related: boolean
}

/** Người liên quan của việc: phụ trách, người giao, người duyệt, theo dõi (R-83). */
export const relatedIdsOf = (task: Task): string[] =>
  [...new Set([task.ownerId, task.assignerId, task.approverId, ...task.followerIds].filter((x): x is string => !!x))]

/** R-83: người liên quan trước, rồi mọi người; lọc theo chữ sau @ (bỏ dấu, không phân biệt hoa thường). */
export function mentionCandidates(relatedIds: string[], query: string): MentionCandidate[] {
  const ordered = [...relatedIds, ...people.map((p) => p.id).filter((id) => !relatedIds.includes(id))]
    .map((id) => people.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => !!p)
  // R-139: có chữ gõ thì xếp hạng theo username > viết tắt > họ tên > mã phòng; chưa gõ thì người liên quan trước.
  const found = query.trim() ? searchPeople(ordered, query) : ordered
  return found.slice(0, 40).map((p) => ({ id: p.id, name: p.name, title: p.titleShort, related: relatedIds.includes(p.id) }))
}

/** R-111: tin của một hội thoại, cũ → mới. */
export function messagesOfConv(messages: Message[], convId: string): Message[] {
  return messages
    .map((m, i) => ({ m, i }))
    .filter(({ m }) => m.convId === convId)
    .sort((a, b) => Date.parse(a.m.at) - Date.parse(b.m.at) || a.i - b.i)
    .map(({ m }) => m)
}
