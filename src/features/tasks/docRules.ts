import type { Doc, DocRole, TaskDoc } from '../../mock/types'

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
    sort === 'name'
      ? a.doc.name.localeCompare(b.doc.name, 'vi')
      : Date.parse(a.doc.uploadedAt) - Date.parse(b.doc.uploadedAt) || a.doc.id.localeCompare(b.doc.id),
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
