import { personById } from '../../mock/directory'
import type { Doc, DocRole, Task, TaskDoc } from '../../mock/types'
import { isLeader, roleOf } from '../roles/roles'

/** YK-081 */
export const CAPTION_MAX = 100

/** YK-076: dữ liệu cũ về bốn nhóm, bỏ Output chính. Chạy lại nhiều lần vẫn ra một kết quả. */
export function migrateTaskDocs(list: TaskDoc[]): TaskDoc[] {
  const hasPrimary = new Set(list.filter((td) => td.primary).map((td) => td.taskId))
  return list.map((td) => {
    let role = td.role
    if (role === 'THAM_KHAO') role = 'DAU_VAO'
    else if (role === 'KET_QUA' && !td.primary && hasPrimary.has(td.taskId)) role = 'DANG_LAM'
    else if (role === 'CHUA_PHAN_LOAI' && td.source === 'VIEC') role = 'DANG_LAM'
    return role === td.role && !td.primary ? td : { ...td, role, primary: false }
  })
}

const isDoer = (t: Task, me: string) => t.ownerId === me || !!t.coOwnerIds?.includes(me) || !!t.helperIds?.includes(me)
/** Chỉ người phụ trách, đồng phụ trách chốt tệp làm kết quả. */
export const canFinalize = (t: Task, me: string) => t.ownerId === me || !!t.coOwnerIds?.includes(me)
const isMember = (t: Task, me: string) => isDoer(t, me) || t.assignerId === me || t.approverId === me
/** YK-086: cả lãnh đạo và trưởng phòng của đơn vị phụ trách, để sắp lại tài liệu được mà không phải là người làm. */
const canMove = (t: Task, me: string) => isMember(t, me) || isLeader(roleOf(me)) || (roleOf(me) === 'TRUONG_PHONG' && (t.unitId ?? personById.get(t.ownerId)?.unitId) === personById.get(me)?.unitId)
/** Người giao, người duyệt đánh giá tệp Kết quả. */
export const canReviewDoc = (t: Task, me: string) => t.ownerId !== me && (t.assignerId === me || t.approverId === me)
/** Việc đã nghiệm thu thì khoá nhóm Kết quả. */
export const resultLocked = (t: Task) => t.status === 'HOAN_THANH' && t.outputAcceptance === 'DAT'

/** YK-076: tệp tải vào việc tự vào nhóm: người làm → Đang làm, người khác → Đầu vào. */
export const autoRole = (t: Task | undefined, me: string): DocRole => (t && isDoer(t, me) ? 'DANG_LAM' : 'DAU_VAO')

/** YK-078: lý do không chuyển được nhóm (null = chuyển được). */
export function moveBlock(t: Task, me: string, from: DocRole, to: DocRole): string | null {
  if (!canMove(t, me)) return 'Bạn không tham gia việc này'
  if (resultLocked(t) && (from === 'KET_QUA' || to === 'KET_QUA')) return 'Kết quả đã nghiệm thu'
  if (to === 'KET_QUA' && !canFinalize(t, me)) return 'Chỉ người phụ trách chốt kết quả'
  return null
}
/** Gỡ tệp khỏi việc: chỉ người tham gia việc. */
export const removeBlock = (t: Task, me: string, role: DocRole) => (isMember(t, me) ? (resultLocked(t) && role === 'KET_QUA' ? 'Kết quả đã nghiệm thu' : null) : 'Bạn không tham gia việc này')

export type DocSort = 'time' | 'name'

export interface DocCard {
  doc: Doc
  td: TaskDoc
  /** Các bản cũ cùng seriesId (cũ nhất trước). */
  older: Doc[]
}

/** R-102, R-108: thẻ tệp của một nhóm vai trò; các bản cùng seriesId gom một thẻ (bản mới nhất). */
export function cardsFor(taskDocs: TaskDoc[], docs: Doc[], taskId: string, role: DocRole, sort: DocSort): DocCard[] {
  const byId = new Map(docs.map((d) => [d.id, d]))
  const mine = taskDocs.filter((td) => td.taskId === taskId && td.role === role)
  const bySeries = new Map<string, { doc: Doc; td: TaskDoc }[]>()
  for (const td of mine) {
    const doc = byId.get(td.docId)
    if (!doc) continue
    bySeries.set(doc.seriesId, [...(bySeries.get(doc.seriesId) ?? []), { doc, td }])
  }
  const cards: DocCard[] = [...bySeries.values()].map((items) => {
    const sorted = [...items].sort((a, b) => a.doc.version - b.doc.version)
    const latest = sorted[sorted.length - 1]
    return { doc: latest.doc, td: latest.td, older: sorted.slice(0, -1).map((x) => x.doc) }
  })
  return cards.sort((a, b) =>
    Number(!!b.td.pinned) - Number(!!a.td.pinned) ||
    (sort === 'name'
      ? a.doc.name.localeCompare(b.doc.name, 'vi')
      : Date.parse(b.doc.uploadedAt) - Date.parse(a.doc.uploadedAt) || b.doc.id.localeCompare(a.doc.id)),
  )
}

const splitExt = (name: string): { base: string; ext: string } => {
  const i = name.lastIndexOf('.')
  return i > 0 && name.length - i <= 6 ? { base: name.slice(0, i), ext: name.slice(i) } : { base: name, ext: '' }
}

/* R-108 cũ (tên `<MaDonVi>_<slug>_vNN`) đã thay bằng quy tắc v02 (R-150): `features/files/naming.ts`, `uploadPlan.ts`. */

/** Loại tệp hiển thị theo đuôi tên (mặc định PDF). */
export function kindFromName(name: string): string {
  const { ext } = splitExt(name.trim())
  return ext ? ext.slice(1).toUpperCase() : 'PDF'
}

/** R-108: mọi taskDoc cùng seriesId trong một việc (đổi vai trò / gỡ áp dụng cho cả chuỗi phiên bản). */
export function seriesDocIds(taskDocs: TaskDoc[], docs: Doc[], taskId: string, docId: string): string[] {
  const series = docs.find((x) => x.id === docId)?.seriesId
  if (!series) return [docId]
  const ids = taskDocs.filter((td) => td.taskId === taskId).map((td) => td.docId)
  return docs.filter((x) => x.seriesId === series && ids.includes(x.id)).map((x) => x.id)
}
