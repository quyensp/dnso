/** R-139: chức danh ngắn để hiển thị; chức danh đầy đủ (title) vẫn lưu nguyên và hiện ở tooltip. */
const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[,;.&]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const flat = (s: string) => plain(s).replace(/[^a-z0-9]/g, '')

/** Cấp bậc nhiều từ, dài trước để khớp đúng ("Phó trưởng phòng" trước "Trưởng phòng"). */
const RANKS = ['Phó trưởng phòng', 'Trưởng phòng', 'Phó giám đốc', 'Giám đốc', 'Chuyên viên', 'Kỹ sư', 'Chủ tịch', 'Trưởng ban', 'Kiểm soát viên']

/**
 * Nếu chức danh là "bậc + tên đơn vị của chính người đó" hoặc "bậc - Phòng <mã/tên đơn vị>" thì chỉ hiện bậc
 * ("Trưởng phòng", "Chuyên viên", "Giám đốc", "Chủ tịch"). Nếu phần còn lại là lĩnh vực phụ trách (Phó Tổng Giám đốc …,
 * Chuyên viên công nghệ) thì giữ nguyên.
 */
export function shortTitle(title: string, unit: { name: string; code?: string }): string {
  const t = title.trim()
  const rank = RANKS.find((r) => plain(t).startsWith(plain(r) + ' ') || plain(t) === plain(r))
  if (!rank) return t
  const rest = t.slice(rank.length).replace(/^\s*-\s*/, '').trim()
  if (!rest) return rank
  const names = new Set<string>()
  for (const n of [unit.name, unit.name.replace(/^(Phòng|Trung tâm|Ban)\s+/i, '')]) {
    names.add(flat(n))
    names.add(flat('Phòng ' + n))
  }
  if (unit.code) {
    names.add(flat(unit.code))
    names.add(flat('Phòng ' + unit.code))
  }
  const r = flat(rest)
  return names.has(r) || names.has(r.replace(/^phong/, '')) ? rank : t
}
