/**
 * R-129: giá trị ngày giờ dạng `YYYY-MM-DDTHH:mm` (giờ Việt Nam, không múi giờ) và định dạng hiển thị
 * `dd/mm/yyyy HH:mm` 24 giờ. Không dùng Date/locale của trình duyệt để hiển thị.
 */

const pad = (n: number, w = 2) => String(n).padStart(w, '0')

export interface DateTimeParts {
  y: number
  m: number
  d: number
  hh: number
  mm: number
}

export function parseValue(value: string): DateTimeParts | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value)
  return m ? { y: +m[1], m: +m[2], d: +m[3], hh: +m[4], mm: +m[5] } : null
}

export const buildValue = (p: DateTimeParts): string => `${pad(p.y, 4)}-${pad(p.m)}-${pad(p.d)}T${pad(p.hh)}:${pad(p.mm)}`

export function formatDisplay(value: string): string {
  const p = parseValue(value)
  return p ? `${pad(p.d)}/${pad(p.m)}/${p.y} ${pad(p.hh)}:${pad(p.mm)}` : ''
}

/** Gõ tay theo dạng dd/mm/yyyy HH:mm; trả về giá trị hợp lệ hoặc null. */
export function parseDisplay(text: string): string | null {
  const m = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})\s*$/.exec(text)
  if (!m) return null
  const [d, mo, y, hh, mm] = [+m[1], +m[2], +m[3], +m[4], +m[5]]
  if (hh > 23 || mm > 59 || mo < 1 || mo > 12 || d < 1) return null
  const dim = new Date(Date.UTC(y, mo, 0)).getUTCDate()
  if (d > dim) return null
  return buildValue({ y, m: mo, d, hh, mm })
}

export const daysInMonth = (y: number, m: number): number => new Date(Date.UTC(y, m, 0)).getUTCDate()

/** Thứ của ngày 1 trong tháng, Thứ Hai = 0. */
export const firstWeekday = (y: number, m: number): number => (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7

export const MONTH_NAMES = Array.from({ length: 12 }, (_, i) => `Tháng ${i + 1}`)
export const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

/** Danh sách giờ bước 30 phút; thêm giờ hiện tại nếu lệch bước. */
export function timeOptions(current?: { hh: number; mm: number }): { hh: number; mm: number }[] {
  const out: { hh: number; mm: number }[] = []
  for (let h = 0; h < 24; h++) for (const m of [0, 30]) out.push({ hh: h, mm: m })
  if (current && current.mm % 30 !== 0) {
    out.push(current)
    out.sort((a, b) => a.hh * 60 + a.mm - (b.hh * 60 + b.mm))
  }
  return out
}
