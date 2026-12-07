import { DEMO_NOW, ME } from '../../mock/demoToday'
import { personName, unitById } from '../../mock/directory'
import { projects } from '../../mock/projects'
import { people } from '../../mock/people'
import type { Dependency, Doc, Message, Priority, StatusCode, Task, TaskDoc } from '../../mock/types'
import { dayNumber, isBefore, normalize } from '../../shared/format'
import { searchPeople } from '../people/search'
import { isLeader, roleOf } from '../roles/roles'
import { PRIORITY_ORDER, STATUS_ORDER } from './labels'
import { blockedByOf, blockingOutOf, isClosed, progressOf, toTaskMap, type TaskMap } from './rules'

export type Scope = 'all' | 'own' | 'assigned' | 'help' | 'follow' | 'approve' | 'unit'
export type Flag = 'overdue' | 'blocked' | 'blocking'

export interface Filters {
  scope: Scope
  statuses: StatusCode[]
  flags: Flag[]
  /** Lọc theo người phụ trách (từ thẻ người R-139, thanh khối lượng R-135). */
  owner?: string
  /** Lọc theo mã đơn vị của người phụ trách (Tiến độ theo phòng R-135). */
  unit?: string
  /** Việc Hoàn thành có tệp Kết quả, nghiệm thu "Chưa" (Kết quả chờ nghiệm thu, R-135). */
  accept?: boolean
  /** YK-051 */
  project?: string
  priority?: Priority
  /** 'hom-nay' | '7-ngay' | 'khong-han' | 'YYYY-MM-DD..YYYY-MM-DD' (một đầu có thể trống). */
  due?: string
}

export const NO_PROJECT = 'none'
export const DUE_LABELS: Record<string, string> = { 'hom-nay': 'Hôm nay', '7-ngay': '7 ngày tới', 'khong-han': 'Chưa có hạn' }
const DUE_RANGE = /^(\d{4}-\d{2}-\d{2})?\.\.(\d{4}-\d{2}-\d{2})?$/
export const parseDueRange = (due?: string): { from: string; to: string } | null => {
  const m = due ? DUE_RANGE.exec(due) : null
  return m ? { from: m[1] ?? '', to: m[2] ?? '' } : null
}
const vnDate = (d: string) => (d ? d.split('-').reverse().join('/') : '…')
export function dueFilterLabel(due: string): string {
  const r = parseDueRange(due)
  return r ? `${vnDate(r.from)} – ${vnDate(r.to)}` : (DUE_LABELS[due] ?? due)
}
function matchesDue(t: Task, due: string): boolean {
  if (due === 'khong-han') return !t.due
  if (!t.due) return false
  const d = dayNumber(t.due)
  const today = dayNumber(DEMO_NOW)
  if (due === 'hom-nay') return d === today
  if (due === '7-ngay') return d >= today && d <= today + 7
  const r = parseDueRange(due)
  const day = (s: string) => dayNumber(`${s}T12:00:00+07:00`)
  return !r || ((!r.from || d >= day(r.from)) && (!r.to || d <= day(r.to)))
}

export const EMPTY_FILTERS: Filters = { scope: 'all', statuses: [], flags: [] }

export const SCOPE_LABELS: Record<Scope, string> = {
  all: 'Tất cả',
  own: 'Tôi phụ trách',
  assigned: 'Công việc tôi giao',
  help: 'Tôi phối hợp',
  follow: 'Tôi theo dõi',
  approve: 'Chờ tôi duyệt',
  unit: 'Phòng tôi',
}

export const FLAG_LABELS: Record<Flag, string> = {
  overdue: 'Quá hạn',
  blocked: 'Điểm nghẽn',
  blocking: 'Điểm gây nghẽn',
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
    if (k === 'prj' && (v === NO_PROJECT || projects.some((p) => p.id === v))) f.project = v
    if (k === 'pri' && PRIORITY_ORDER.includes(v as Priority)) f.priority = v as Priority
    if (k === 'due' && v && (v in DUE_LABELS || DUE_RANGE.test(v))) f.due = v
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
  if (f.project) tokens.push(`prj:${f.project}`)
  if (f.priority) tokens.push(`pri:${f.priority}`)
  if (f.due) tokens.push(`due:${f.due}`)
  if (f.accept) tokens.push('acc:cho')
  return tokens.join(',')
}

export const countFilters = (f: Filters): number => (f.scope !== 'all' ? 1 : 0) + f.statuses.length + f.flags.length + (f.owner ? 1 : 0) + (f.unit ? 1 : 0) + (f.accept ? 1 : 0) + (f.project ? 1 : 0) + (f.priority ? 1 : 0) + (f.due ? 1 : 0)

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

/** R-135: Hoàn thành, có tệp Kết quả, nghiệm thu "Chưa". */
export const isPendingAcceptance = (t: Task, taskDocs: TaskDoc[]): boolean =>
  t.status === 'HOAN_THANH' && t.outputAcceptance === 'CHUA' && taskDocs.some((td) => td.taskId === t.id && td.role === 'KET_QUA')

const personUnit = (id: string): string | undefined => people.find((p) => p.id === id)?.unitId

/** YK-046: đơn vị phụ trách của việc; không ghi thì theo người phụ trách. */
export const taskUnit = (t: Task): string | undefined => t.unitId ?? personUnit(t.ownerId)
export const taskUnitName = (t: Task): string => unitById.get(taskUnit(t) ?? '')?.name ?? ''

/** Việc mẹ, việc nhỏ, hạn: chưa có hạn xếp cuối (YK-054). */
export const compareDue = (a: Task, b: Task): number => {
  const x = a.due ? Date.parse(a.due) : Infinity
  const y = b.due ? Date.parse(b.due) : Infinity
  return x < y ? -1 : x > y ? 1 : 0
}

/** YK-057: báo nghẽn còn hiệu lực. */
export const isStuck = (t: Task): boolean => !!t.stuck && !isClosed(t.status)

export function matchesScope(t: Task, scope: Scope): boolean {
  switch (scope) {
    case 'unit':
      return personUnit(t.ownerId) === personUnit(ME)
    case 'own':
      return t.ownerId === ME || !!t.coOwnerIds?.includes(ME)
    case 'help':
      return !!t.helperIds?.includes(ME)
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
    blocked: isStuck(t) || blockedByOf(t.id, ctx.deps, ctx.byId).length > 0,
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
  if (f.unit && taskUnit(t) !== f.unit) return false
  if (f.project && (t.projectId ?? NO_PROJECT) !== f.project) return false
  if (f.priority && t.priority !== f.priority) return false
  if (f.due && !matchesDue(t, f.due)) return false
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
    // YK-087: Chuyên viên chỉ đếm việc mình phụ trách, khớp với mục Quá hạn của vai này.
    overdue: ctx.tasks.filter((t) => isOverdue(t) && (roleOf(ME) !== 'CHUYEN_VIEN' || matchesScope(t, 'own'))).length,
    approve: ctx.tasks.filter((t) => matchesScope(t, 'approve')).length,
    own: ctx.tasks.filter((t) => matchesScope(t, 'own')).length,
    unit: ctx.tasks.filter((t) => matchesScope(t, 'unit')).length,
    blocked: ctx.tasks.filter((t) => taskFlags(t, ctx).blocked).length,
  }
}

/** Sắp xếp mặc định: Quá hạn trước, rồi Hạn tăng dần. */
export function compareTasks(a: Task, b: Task): number {
  const oa = isOverdue(a) ? 0 : 1
  const ob = isOverdue(b) ? 0 : 1
  if (oa !== ob) return oa - ob
  return compareDue(a, b) || a.id.localeCompare(b.id)
}

/** YK-052: sắp theo cột khi bấm tiêu đề; chưa có hạn luôn ở cuối. */
export interface TaskSort {
  col: string
  desc: boolean
}
export function sorter(sort: TaskSort | null, ctx: DataCtx): (a: Task, b: Task) => number {
  if (!sort) return compareTasks
  const ratio = (t: Task) => {
    const p = progressOf(t, ctx.tasks)
    return p ? p.done / p.total : -1
  }
  const text = (g: (t: Task) => string) => (a: Task, b: Task) => g(a).localeCompare(g(b), 'vi')
  const num = (g: (t: Task) => number) => (a: Task, b: Task) => g(a) - g(b)
  const by: Record<string, (a: Task, b: Task) => number> = {
    title: text((t) => t.name),
    owner: text((t) => personName(t.ownerId).split(' ').reverse().join(' ')),
    assigner: text((t) => personName(t.assignerId).split(' ').reverse().join(' ')),
    due: compareDue,
    status: num((t) => STATUS_ORDER.indexOf(t.status)),
    priority: num((t) => PRIORITY_ORDER.indexOf(t.priority)),
    deps: num((t) => dependencyCell(t, ctx).length),
    code: text((t) => t.id),
    unit: text(taskUnitName),
    progress: num(ratio),
    coOwners: num((t) => t.coOwnerIds?.length ?? 0),
    helpers: num((t) => t.helperIds?.length ?? 0),
    followers: num((t) => t.followerIds.length),
    start: num((t) => Date.parse(t.startDate)),
  }
  const cmp = by[sort.col] ?? compareTasks
  return (a, b) => {
    if (sort.col === 'due' && !a.due !== !b.due) return a.due ? -1 : 1
    return (sort.desc ? -1 : 1) * cmp(a, b) || a.id.localeCompare(b.id)
  }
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

export type GroupMode = 'du-an' | 'han' | 'nguoi' | 'khong'
export const GROUP_LABELS: Record<GroupMode, string> = { 'du-an': 'Theo dự án', han: 'Theo hạn', nguoi: 'Theo người', khong: 'Không nhóm' }
/** Theo hạn, Theo người: việc nhỏ có hạn và người riêng nên là dòng riêng, không lồng dưới việc mẹ (YK-052). */
export const isFlatGroup = (m: GroupMode): boolean => m === 'han' || m === 'nguoi'

/** Nhóm hạn dùng chung cho Danh sách và Tổng quan. */
export const DUE_BUCKETS = ['Quá hạn', 'Hôm nay', 'Trong 7 ngày tới', 'Sau đó', 'Chưa có hạn'] as const
export function dueBucket(t: Task): (typeof DUE_BUCKETS)[number] {
  if (!t.due) return 'Chưa có hạn'
  if (isOverdue(t)) return 'Quá hạn'
  const d = dayNumber(t.due)
  const today = dayNumber(DEMO_NOW)
  return d <= today ? 'Hôm nay' : d <= today + 7 ? 'Trong 7 ngày tới' : 'Sau đó'
}

export function buildList(ctx: DataCtx, f: Filters, q: string, mode: GroupMode, sort: TaskSort | null = null) {
  const cmp = sorter(sort, ctx)
  const active = countFilters(f) > 0 || q.trim().length > 0
  const matches = new Set(ctx.tasks.filter((t) => matchesFilters(t, f, q, ctx)).map((t) => t.id))
  const roots: Row[] = []
  for (const t of [...ctx.tasks].filter((x) => !x.parentId).sort(cmp)) {
    const subs = ctx.tasks.filter((x) => x.parentId === t.id).sort(cmp)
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
  if (isFlatGroup(mode)) {
    const flat: Row[] = [...matched].sort(cmp).map((task) => ({ task, muted: false, children: [] }))
    const CLOSED = 'Đã đóng'
    const keyOf = (t: Task) => (mode === 'nguoi' ? t.ownerId : isClosed(t.status) ? CLOSED : dueBucket(t))
    const keys = mode === 'nguoi'
      ? [...new Set(matched.map((t) => t.ownerId))].sort((a, b) => personName(a).split(' ').reverse().join(' ').localeCompare(personName(b).split(' ').reverse().join(' '), 'vi'))
      : [...DUE_BUCKETS, CLOSED]
    const flatGroups: Group[] = keys
      .map((k) => ({ id: k, title: mode === 'nguoi' ? personName(k) : k, rows: flat.filter((r) => keyOf(r.task) === k) }))
      .filter((g) => g.rows.length > 0)
    return { groups: flatGroups, matchCount, matchRoots, active, matched }
  }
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
  if (isStuck(t)) out.push({ text: `⏳ Chờ: ${t.stuck!.note}` })
  if (blocks.length > 0) out.push({ text: `⛔ Gây nghẽn ${blocks.length} việc` })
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
  /** YK-062: có giá trị khi mục này là tài liệu của việc (id là mã tài liệu). */
  docKind?: string
}

/** YK-077: ai được xem việc (và tệp của việc): người liên quan, lãnh đạo, trưởng phòng của đơn vị phụ trách. */
export function canSeeTask(t: Task, personId: string): boolean {
  if (relatedIdsOf(t).includes(personId)) return true
  const role = roleOf(personId)
  return isLeader(role) || (role === 'TRUONG_PHONG' && taskUnit(t) === personUnit(personId))
}

/** YK-062, YK-077: tài liệu để tag bằng @, bản mới nhất của mỗi tài liệu, lọc theo chữ gõ; tệp Kết quả và tệp mới đứng trước. */
export function docCandidates(docs: Doc[], taskDocs: TaskDoc[], taskIds: string[], query: string): MentionCandidate[] {
  const roleById = new Map<string, TaskDoc['role']>()
  for (const td of taskDocs) if (taskIds.includes(td.taskId) && roleById.get(td.docId) !== 'KET_QUA') roleById.set(td.docId, td.role)
  const own = docs.filter((d) => roleById.has(d.id))
  const latest = own.filter((d) => !own.some((x) => x.seriesId === d.seriesId && x.version > d.version))
  const q = normalize(query).replace(/_/g, ' ')
  return latest
    .filter((d) => normalize(`${d.name} ${d.caption}`).replace(/_/g, ' ').includes(q))
    .sort((a, b) => Number(roleById.get(b.id) === 'KET_QUA') - Number(roleById.get(a.id) === 'KET_QUA') || Date.parse(b.uploadedAt) - Date.parse(a.uploadedAt))
    .map((d) => ({ id: d.id, name: d.name, title: d.caption, related: true, docKind: d.kind }))
}

/** Người liên quan của việc: phụ trách, người giao, người duyệt, đồng phụ trách, phối hợp, theo dõi (R-83, YK-064). */
export const relatedIdsOf = (task: Task): string[] =>
  [...new Set([task.ownerId, task.assignerId, task.approverId, ...(task.coOwnerIds ?? []), ...(task.helperIds ?? []), ...task.followerIds].filter((x): x is string => !!x))]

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
