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
const TYPE_WORDS = ['slide', 'file', 'final', 'copy']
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
  // YK-079: hai từ mà vẫn dài thì cắt bớt chữ, tên theo quy tắc luôn ≤ 32 ký tự.
  const over = assemble(date, words, version, p.ext).length - NAME_MAX
  if (over > 0) {
    const body = words.join('_')
    words = [body.slice(0, Math.max(1, body.length - over)).replace(/_+$/, '')]
  }
  return assemble(date, words, version, p.ext)
}

/** YK-080: văn bản của cơ quan ngoài (có số hiệu) hoặc giữ tên gốc: tối đa 60 ký tự. */
export const NAME_MAX_EXTERNAL = 60
const LOAI = 'NQ|QD|ND|TT|KH|CV|TB|CT|HD|TTR|BC'

/** Nhận văn bản ngoài theo số hiệu: "266-KH/TU", "NQ57", "1234_QD_UBND". */
export function isExternalDoc(name: string): boolean {
  const s = stripMarks(splitExt(name).base).toUpperCase()
  return new RegExp(`(^|[\\s_.-])\\d{1,5}[\\s_./-]?(${LOAI})(?=$|[\\s_./-])`).test(s) || new RegExp(`(^|[\\s_.-])(${LOAI})[\\s_-]?(?!20\\d\\d)\\d{1,5}(?=$|[\\s_./-])`).test(s)
}

/** Tên gốc giữ nguyên, dài quá thì cắt giữa; tên đầy đủ vẫn ở khung Thông tin. */
export function externalName(original: string): string {
  const name = original.trim().replace(/\s+/g, '_')
  if (name.length <= NAME_MAX_EXTERNAL) return name
  const { ext } = splitExt(name)
  const base = ext ? name.slice(0, -ext.length - 1) : name
  const room = NAME_MAX_EXTERNAL - (ext ? ext.length + 1 : 0) - 3
  return `${base.slice(0, room - 12)}...${base.slice(-12)}${ext ? `.${ext}` : ''}`
}

/** Giới hạn độ dài áp cho một tên. */
export const nameLimit = (name: string, original?: string): number => (isExternalDoc(name) || (!!original && (isExternalDoc(original) || name === externalName(original))) ? NAME_MAX_EXTERNAL : NAME_MAX)

/** Lỗi chặn (quá dài); null = dùng được. */
export function nameError(name: string, original?: string): string | null {
  const max = nameLimit(name, original)
  return name.length > max ? `Tên dài ${name.length} ký tự, tối đa ${max}` : null
}

/** Tên chuẩn cho tệp vừa chọn: văn bản ngoài giữ tên, còn lại theo quy tắc. */
export const standardName = (original: string): string => (isExternalDoc(original) ? externalName(original) : suggestFileName(original))

/** YK-080: tên chuẩn cho tài liệu đã có, giữ ngày tải và số bản. */
export function standardNameOfDoc(d: { name: string; originalName?: string; uploadedAt: string; version: number }): string {
  if (nameLimit(d.name, d.originalName) === NAME_MAX_EXTERNAL) return externalName(d.name)
  if (isCompliantName(d.name)) return d.name
  const at = d.uploadedAt
  return suggestFileName(d.name, { today: `${at.slice(2, 4)}${at.slice(5, 7)}${at.slice(8, 10)}`, series: { shortName: shortNameOf(d.name), nextVersion: d.version } })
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
