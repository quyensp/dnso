import type { Person } from '../../mock/types'
import { normalize } from '../../shared/format'
import { maskedGmail } from './identity'

const words = (s: string) => normalize(s).split(/\s+/).filter(Boolean)

/** Chữ viết tắt họ-đệm-tên, vd Lê Khắc Quyền → "lkq". */
export const initialsOf = (name: string): string => words(name).map((w) => w[0]).join('')

/**
 * R-139: điểm khớp. Xếp hạng: username (tiền tố) > chữ viết tắt > họ tên không dấu > mã đơn vị > email.
 */
export function personScore(p: Person, q: string): number {
  const n = normalize(q.trim())
  if (!n) return 1
  const toks = n.split(/\s+/)
  const nameWords = words(p.name)
  if (toks.length === 1) {
    const t = toks[0]
    if (p.username.startsWith(t)) return 100
    if (initialsOf(p.name).startsWith(t)) return 90
    if (nameWords.some((w) => w.startsWith(t))) return 70
    if (normalize(p.name).includes(t)) return 60
    if (normalize(p.unitId).includes(t)) return 40
    if (normalize(p.email ?? maskedGmail(p)).includes(t)) return 30
    return 0
  }
  return toks.every((t) => nameWords.some((w) => w.startsWith(t)) || normalize(p.name).includes(t)) ? 70 : 0
}

/** Lọc và xếp hạng; giữ thứ tự gốc khi cùng điểm. */
export function searchPeople(list: Person[], q: string): Person[] {
  if (!q.trim()) return list
  return list
    .map((p, i) => ({ p, s: personScore(p, q), i }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.p)
}
