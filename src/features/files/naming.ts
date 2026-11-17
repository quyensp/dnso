import { DEMO_NOW } from '../../mock/demoToday'

/**
 * R-150: đặt tên file khi tải lên theo quy tắc v02 (tài liệu 261116_Dat_ten_file_v02.docx):
 * `yymmdd_Ten_ngan_vNN.ext`, cả tên ≤ 32 ký tự. Hàm thuần, không phụ thuộc giao diện.
 */

export const NAME_MAX = 32

/** yymmdd của ngày demo (DEMO_NOW 2026-11-20 → 261120), không dùng giờ thật. */
export const DEMO_YYMMDD = `${DEMO_NOW.slice(2, 4)}${DEMO_NOW.slice(5, 7)}${DEMO_NOW.slice(8, 10)}`

const ABBR = ['HTQT', 'DMST', 'CDS', 'NCPT', 'HCTH', 'KH', 'UBND', 'SKHCN']
const ORG = ['thihub']
const TYPE_WORDS = ['slide', 'file', 'ban', 'final', 'copy', 'moi']
const FILLER = ['va', 'cua', 've', 'cho', 'the', 'de']

export interface NamingOptions {
  /** yymmdd dùng khi tên gốc chưa có ngày hợp lệ; mặc định ngày demo. */
  today?: string
  /** Tải lên làm phiên bản mới của một tài liệu có sẵn: dùng lại tên ngắn của chuỗi và số phiên bản kế tiếp. */
  series?: { shortName: string; nextVersion: number }
}

export function splitExt(name: string): { base: string; ext: string } {
  const m = /^(.*)\.([A-Za-z0-9]{1,5})$/.exec(name.trim())
  return m && m[1] ? { base: m[1], ext: m[2].toLowerCase() } : { base: name.trim(), ext: '' }
}

const isValidYymmdd = (s: string) => {
  const mm = Number(s.slice(2, 4))
  const dd = Number(s.slice(4, 6))
  return /^\d{6}$/.test(s) && mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31
}

const stripMarks = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')

const pad2 = (n: number) => String(Math.max(1, Math.min(99, n))).padStart(2, '0')

/** Tách ngày, phiên bản, các từ của phần tên (chưa lọc). */
function parse(original: string) {
  const { base, ext } = splitExt(original)
  let rest = stripMarks(base)
  let date: string | null = null
  const d = /^(\d{6})(?=[\s_.-]|$)/.exec(rest)
  if (d && isValidYymmdd(d[1])) {
    date = d[1]
    rest = rest.slice(6)
  }
  let version: number | null = null
  rest = rest
    .replace(/\(\s*\d+\s*\)/g, ' ')
    .replace(/(^|[\s_.-])[vV](\d{1,3})(?=$|[\s_.()-])/g, (_, pre: string, n: string) => {
      version = Number(n)
      return pre
    })
  const words = rest
    .replace(/[\s.-]+/g, '_')
    .replace(/[^A-Za-z0-9_]+/g, '_')
    .split('_')
    .filter(Boolean)
  return { date, version: version as number | null, words, ext }
}

function cleanWords(words: string[]): string[] {
  const out: string[] = []
  for (let i = 0; i < words.length; i++) {
    const w = words[i].toLowerCase()
    if (w === 'tai' && words[i + 1]?.toLowerCase() === 'lieu') {
      i++
      continue
    }
    if (ORG.includes(w) || TYPE_WORDS.includes(w) || FILLER.includes(w)) continue
    out.push(words[i])
  }
  return out
}

function caseWords(words: string[]): string[] {
  return words.map((w, i) => {
    const up = w.toUpperCase()
    if (ABBR.includes(up)) return up
    const low = w.toLowerCase()
    return i === 0 ? low.charAt(0).toUpperCase() + low.slice(1) : low
  })
}

const assemble = (date: string, words: string[], version: string, ext: string) => `${date}_${words.join('_')}_v${version}${ext ? `.${ext}` : ''}`

/** Tên ngắn (phần giữa ngày và phiên bản) theo quy tắc, dùng để nhận ra cùng một tài liệu. */
export function shortNameOf(name: string): string {
  const words = caseWords(cleanWords(parse(name).words)).slice(0, 4)
  return words.join('_')
}

/** R-150: tên đề xuất cho tệp tải lên. */
export function suggestFileName(original: string, opts: NamingOptions = {}): string {
  const p = parse(original)
  const date = p.date ?? opts.today ?? DEMO_YYMMDD
  let words: string[]
  let version: string
  if (opts.series) {
    words = opts.series.shortName.split('_').filter(Boolean)
    version = pad2(opts.series.nextVersion)
  } else {
    words = caseWords(cleanWords(p.words))
    version = pad2(p.version ?? 1)
  }
  if (words.length === 0) words = ['Tai', 'lieu']
  words = words.slice(0, 4)
  while (words.length > 2 && assemble(date, words, version, p.ext).length > NAME_MAX) words = words.slice(0, -1)
  return assemble(date, words, version, p.ext)
}

const PATTERN = /^\d{6}_[A-Za-z0-9]+(?:_[A-Za-z0-9]+)*_v\d{2}(?:\.[a-z0-9]+)?$/

/** Tên đã theo quy tắc: đúng mẫu và ≤ 32 ký tự. */
export function nameIssue(name: string): string | null {
  if (name.length > NAME_MAX) return `Dài hơn ${NAME_MAX} ký tự`
  if (!PATTERN.test(name)) return 'Chưa đúng mẫu yymmdd_Ten_ngan_vNN.ext'
  const d = name.slice(0, 6)
  if (!isValidYymmdd(d)) return 'Ngày yymmdd không hợp lệ'
  return null
}

export const isCompliantName = (name: string) => nameIssue(name) === null
