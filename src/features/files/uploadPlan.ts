import type { Doc } from '../../mock/types'
import { isExternalDoc, shortNameOf, standardName, suggestFileName } from './naming'

/** R-108 + R-150: tài liệu cùng tên ngắn trong việc này → phiên bản mới của chuỗi đó. */
export function seriesFor(taskDocs: Doc[], name: string): { seriesId: string; shortName: string; nextVersion: number } | null {
  const key = shortNameOf(name).toLowerCase()
  if (!key) return null
  const same = taskDocs.filter((d) => shortNameOf(d.name).toLowerCase() === key).sort((a, b) => b.version - a.version)
  if (same.length === 0) return null
  return { seriesId: same[0].seriesId, shortName: shortNameOf(same[0].name), nextVersion: same[0].version + 1 }
}

/** Tên đề xuất khi tải vào tài liệu của một việc: tải bản mới thì dùng tên ngắn của chuỗi và số kế tiếp. */
export function suggestForTask(taskDocs: Doc[], original: string): string {
  const s = isExternalDoc(original) ? null : seriesFor(taskDocs, original)
  return s ? suggestFileName(original, { series: s }) : standardName(original)
}

/** seriesId + số phiên bản để ghi khi tải lên với tên cuối cùng. */
export function planUpload(taskDocs: Doc[], finalName: string): { seriesId: string | null; version: number } {
  const s = seriesFor(taskDocs, finalName)
  if (s) return { seriesId: s.seriesId, version: s.nextVersion }
  const v = /_v(\d{2})(?:\.[a-z0-9]+)?$/i.exec(finalName)
  return { seriesId: null, version: v ? Number(v[1]) : 1 }
}
