import { DEMO_NOW } from '../mock/demoToday'

const OFFSET_MS = 7 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

const pad = (n: number) => String(n).padStart(2, '0')

/** Đọc các thành phần ngày giờ theo giờ Việt Nam (UTC+7), không phụ thuộc múi giờ máy. */
function parts(iso: string) {
  const d = new Date(new Date(iso).getTime() + OFFSET_MS)
  return {
    y: d.getUTCFullYear(),
    m: d.getUTCMonth() + 1,
    d: d.getUTCDate(),
    hh: d.getUTCHours(),
    mm: d.getUTCMinutes(),
  }
}

export function dayNumber(iso: string): number {
  return Math.floor((new Date(iso).getTime() + OFFSET_MS) / DAY_MS)
}

export function formatDate(iso: string): string {
  if (!iso) return 'chưa có'
  const p = parts(iso)
  return `${pad(p.d)}/${pad(p.m)}/${p.y}`
}

export function formatShortDate(iso: string): string {
  const p = parts(iso)
  return `${pad(p.d)}/${pad(p.m)}`
}

export function formatDateTime(iso: string): string {
  if (!iso) return 'chưa có'
  const p = parts(iso)
  return `${pad(p.d)}/${pad(p.m)}/${p.y} ${pad(p.hh)}:${pad(p.mm)}`
}

export function toInputValue(iso: string): string {
  if (!iso) return ''
  const p = parts(iso)
  return `${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.hh)}:${pad(p.mm)}`
}

export function fromInputValue(value: string): string {
  return `${value}:00+07:00`
}

export function isBefore(a: string, b: string): boolean {
  return new Date(a).getTime() < new Date(b).getTime()
}

/** Số ngày từ `iso` đến DEMO_NOW (R-04). */
export function daysSince(iso: string): number {
  return dayNumber(DEMO_NOW) - dayNumber(iso)
}

export const DEMO_NOW_LABEL = formatDate(DEMO_NOW)

export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
}

export function formatSize(kb: number): string {
  return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`
}

/** dd/mm HH:mm theo giờ Việt Nam (R-105). */
export function formatShortDateTime(iso: string): string {
  const p = parts(iso)
  return `${pad(p.d)}/${pad(p.m)} ${pad(p.hh)}:${pad(p.mm)}`
}

/** Cộng phút/giờ/ngày vào một mốc ISO, trả về ISO +07:00 (R-117, không dùng giờ thật). */
export function addMinutes(iso: string, minutes: number): string {
  const d = new Date(new Date(iso).getTime() + minutes * 60_000 + OFFSET_MS)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:00+07:00`
}

/** Số ngày (theo giờ VN, tính từ 1970-01-01) → năm, tháng, ngày. */
export function dayParts(dn: number): { y: number; m: number; d: number } {
  const d = new Date(dn * DAY_MS)
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }
}

export const dayNumberOf = (y: number, m: number, d: number): number => Math.floor(Date.UTC(y, m - 1, d) / DAY_MS)
