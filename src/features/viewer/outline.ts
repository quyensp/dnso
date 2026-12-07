import { openPdf } from './pdf'

/** YK-063: mục lục để nhảy nhanh trong Word/PDF. Ưu tiên kiểu Heading / bookmark; không có thì nhận tiêu đề theo chữ đậm và cách đánh số. */
export interface OutlineItem {
  text: string
  /** 1 là cấp cao nhất. */
  level: number
  page: number
  /** Vị trí trong trang xem (Word, tài liệu mẫu). */
  el?: HTMLElement
  /** Khoảng cách từ đỉnh trang, điểm PDF (PDF thật). */
  top?: number
}

const MAX_ITEMS = 300
const clean = (s: string) => s.replace(/\s+/g, ' ').trim()

/** Cấp theo cách đánh số thường gặp trong văn bản; 0 nếu không giống tiêu đề. */
export function numberedLevel(text: string): number {
  if (/^(phần|chương|phụ lục)\s+([\divxlc]+|[a-zđ])(?=$|[\s.:–-])/iu.test(text)) return 1
  if (/^mục\s+[\divxlc]+(?=$|[\s.:–-])/iu.test(text)) return 2
  if (/^điều\s+\d+[a-zđ]?\s*([.:]|$)/iu.test(text)) return 3
  if (/^[IVXLC]+\.\s*\S/.test(text)) return 1
  const m = /^(\d{1,2}(?:\.\d{1,2})*)[.)]?\s+\p{Lu}/u.exec(text)
  return m ? Math.min(4, m[1].split('.').length + 1) : 0
}

/** Dồn cấp về liên tục từ 1 để thụt lề gọn. */
function compact(items: OutlineItem[]): OutlineItem[] {
  const levels = [...new Set(items.map((x) => x.level))].sort((a, b) => a - b)
  return items.slice(0, MAX_ITEMS).map((x) => ({ ...x, level: levels.indexOf(x.level) + 1 }))
}

const isBold = (p: HTMLElement, firstOnly: boolean): boolean => {
  const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
  let seen = false
  let node: Node | null
  while ((node = walker.nextNode())) {
    if (!node.nodeValue?.trim() || !node.parentElement) continue
    seen = true
    if (Number(getComputedStyle(node.parentElement).fontWeight) < 600) return false
    if (firstOnly) return true
  }
  return seen
}

/** Tài liệu mẫu và DOCX thật (docx-preview): đọc tiêu đề từ trang đã vẽ. */
export function outlineFromDom(root: HTMLElement): OutlineItem[] {
  const pages = Array.from(root.querySelectorAll<HTMLElement>('[data-vpage]'))
  const make = (el: HTMLElement, level: number): OutlineItem => {
    const pg = el.closest<HTMLElement>('[data-vpage]')
    return { text: clean(el.textContent ?? '').slice(0, 160), level, page: pg ? pages.indexOf(pg) + 1 : 1, el }
  }
  const styled: OutlineItem[] = []
  const guessed: OutlineItem[] = []
  for (const el of root.querySelectorAll<HTMLElement>('h1, h2, h3, h4, p')) {
    const text = clean(el.textContent ?? '')
    if (text.length < 2 || el.closest('header, footer')) continue
    if (el.tagName !== 'P') {
      styled.push(make(el, Number(el.tagName[1])))
      continue
    }
    // Word tiếng Anh: Heading1; Word tiếng Việt: u1
    const st = /(?:^|\s)docx_(?:heading|u)(\d)(?:\s|$)/i.exec(el.className)
    if (st) {
      styled.push(make(el, Number(st[1])))
      continue
    }
    if (!el.closest('.viewer-docx') || el.closest('table') || text.length > 250) continue
    const n = numberedLevel(text)
    if (n && isBold(el, true)) guessed.push(make(el, n))
    else if (text.length >= 4 && text.length <= 120 && isBold(el, false)) guessed.push(make(el, 2))
  }
  return compact(styled.length >= 2 ? styled : guessed)
}

interface Line {
  text: string
  size: number
  font: string
  page: number
  top: number
}

/** PDF thật: bookmark của tệp; không có thì dò dòng chữ to hơn thân bài hoặc có đánh số. PDF ảnh quét không có chữ nên trả về rỗng. */
export async function outlineFromPdf(file: File): Promise<OutlineItem[]> {
  const { task, pdf } = await openPdf(file)
  try {
    const marks: OutlineItem[] = []
    type Node = Awaited<ReturnType<typeof pdf.getOutline>>[number]
    const walk = async (nodes: Node[], level: number): Promise<void> => {
      for (const n of nodes) {
        try {
          const dest = typeof n.dest === 'string' ? await pdf.getDestination(n.dest) : n.dest
          if (dest && clean(n.title)) {
            const page = (typeof dest[0] === 'number' ? dest[0] : await pdf.getPageIndex(dest[0])) + 1
            const y = dest[1]?.name === 'XYZ' ? dest[3] : dest[1]?.name === 'FitH' ? dest[2] : null
            const view = (await pdf.getPage(page)).view
            marks.push({ text: clean(n.title), level, page, top: typeof y === 'number' ? Math.max(0, view[3] - y) : 0 })
          }
        } catch {
          /* bookmark hỏng: bỏ qua mục đó */
        }
        await walk(n.items as Node[], level + 1)
      }
    }
    await walk((await pdf.getOutline()) ?? [], 1)
    if (marks.length >= 2) return compact(marks)

    const lines: Line[] = []
    const sizes = new Map<number, number>()
    const fonts = new Map<string, number>()
    for (let p = 1; p <= Math.min(pdf.numPages, 150); p++) {
      const page = await pdf.getPage(p)
      const height = page.view[3]
      let cur: (Line & { y: number }) | null = null
      for (const it of (await page.getTextContent()).items) {
        if (!('str' in it) || !it.str) continue
        const y = it.transform[5] as number
        const size = Math.round(Math.hypot(it.transform[2], it.transform[3]) * 2) / 2
        if (!cur || Math.abs(cur.y - y) > 3) {
          cur = { text: '', size, font: it.fontName, page: p, top: Math.max(0, height - y - size * 1.5), y }
          lines.push(cur)
        }
        cur.text += it.str
        if (it.str.trim()) {
          cur.size = Math.max(cur.size, size)
          sizes.set(size, (sizes.get(size) ?? 0) + it.str.length)
          const f = `${p}|${it.fontName}`
          fonts.set(f, (fonts.get(f) ?? 0) + it.str.length)
        }
      }
    }
    const body = [...sizes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0
    const bodyFont = new Map<number, string>()
    for (const [k] of [...fonts].sort((a, b) => a[1] - b[1])) bodyFont.set(Number(k.split('|')[0]), k.split('|')[1])
    const found: OutlineItem[] = []
    for (const l of lines) {
      const text = clean(l.text)
      if (text.length < 4 || text.length > 160 || !/\p{L}{2}/u.test(text) || /\.{4,}/.test(text)) continue
      const n = numberedLevel(text)
      if (n && (l.font !== bodyFont.get(l.page) || l.size > body)) found.push({ text, level: n, page: l.page, top: l.top })
      else if (l.size >= body * 1.15) found.push({ text, level: 1, page: l.page, top: l.top })
    }
    // Đầu trang, chân trang lặp lại không phải tiêu đề.
    const count = new Map<string, number>()
    for (const x of found) count.set(x.text, (count.get(x.text) ?? 0) + 1)
    return compact(found.filter((x) => count.get(x.text)! <= 2))
  } finally {
    void task.destroy()
  }
}
