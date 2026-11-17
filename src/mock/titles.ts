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

const UNIT_PREFIX = /^(phong|trung tam|ban) /

/**
 * Nếu chức danh là "bậc + tên đơn vị của chính người đó" hoặc "bậc - Phòng <đơn vị>" thì chỉ hiện bậc
 * ("Trưởng phòng", "Chuyên viên", "Giám đốc"). Nếu phần còn lại là lĩnh vực phụ trách (Phó Tổng Giám đốc …,
 * Chuyên viên công nghệ, Chủ tịch HĐQT) thì giữ nguyên.
 */
export function shortTitle(title: string, unitName: string): string {
  const dash = /^(.*?)\s+-\s+(Phòng|Trung tâm|Ban)\b.*$/.exec(title)
  if (dash) return dash[1].trim()
  const core = plain(unitName).replace(UNIT_PREFIX, '')
  const words = title.split(/s+/)
  for (let i = 1; i < words.length; i++) {
    const rest = plain(words.slice(i).join(' ')).replace(UNIT_PREFIX, '')
    if (core && (rest === core || rest.startsWith(core))) return words.slice(0, i).join(' ')
  }
  return title
}
