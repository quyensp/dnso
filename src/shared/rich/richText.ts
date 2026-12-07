/** Mô tả có định dạng (YK-056): chuỗi bắt đầu bằng RICH là HTML đã làm sạch; còn lại là chữ thường. */
export const RICH = '<!--rt-->'
export const isRich = (s: string): boolean => s.startsWith(RICH)

const KEEP = new Set(['P', 'DIV', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'UL', 'OL', 'LI', 'A', 'IMG', 'H3', 'BLOCKQUOTE', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH'])
const DROP = new Set(['SCRIPT', 'STYLE', 'META', 'LINK', 'TITLE', 'HEAD', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'TEMPLATE', 'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'NOSCRIPT', 'XML'])
const HEADINGS = new Set(['H1', 'H2', 'H4', 'H5', 'H6'])

function copy(from: Node, to: Node, doc: Document) {
  for (const n of Array.from(from.childNodes)) {
    if (n.nodeType === Node.TEXT_NODE) {
      to.appendChild(doc.createTextNode(n.textContent ?? ''))
      continue
    }
    if (n.nodeType !== Node.ELEMENT_NODE) continue
    const el = n as HTMLElement
    const tag = el.tagName.toUpperCase()
    if (DROP.has(tag)) continue
    const mention = tag === 'SPAN' ? el.getAttribute('data-mention') : null
    if (mention && /^P-\d+$/.test(mention)) {
      const s = doc.createElement('span')
      s.setAttribute('data-mention', mention)
      s.setAttribute('contenteditable', 'false')
      s.textContent = el.textContent
      to.appendChild(s)
      continue
    }
    const name = HEADINGS.has(tag) ? 'H3' : tag === 'STRIKE' || tag === 'DEL' ? 'S' : tag
    if (!KEEP.has(name)) {
      // Google Docs, Word: chữ đậm, nghiêng nằm ở style của span.
      const weight = el.style.fontWeight
      let target: Node = to
      if (tag === 'SPAN' && (weight === 'bold' || Number(weight) >= 600)) target = target.appendChild(doc.createElement('b'))
      if (tag === 'SPAN' && el.style.fontStyle === 'italic') target = target.appendChild(doc.createElement('i'))
      copy(el, target, doc)
      continue
    }
    // Google Docs bọc cả đoạn dán trong <b style="font-weight:normal">.
    if (name === 'B' && el.style.fontWeight === 'normal') {
      copy(el, to, doc)
      continue
    }
    const out = doc.createElement(name)
    if (name === 'A') {
      const href = el.getAttribute('href') ?? ''
      if (/^(https?:|mailto:)/i.test(href)) {
        out.setAttribute('href', href)
        out.setAttribute('target', '_blank')
        out.setAttribute('rel', 'noopener noreferrer')
      }
    }
    if (name === 'IMG') {
      const src = el.getAttribute('src') ?? ''
      if (!/^data:image\/(png|jpeg|gif|webp);base64,/i.test(src)) continue
      out.setAttribute('src', src)
      out.setAttribute('alt', 'Ảnh trong mô tả')
    }
    if (name === 'TD' || name === 'TH') {
      for (const a of ['colspan', 'rowspan']) {
        const v = el.getAttribute(a)
        if (v && /^\d{1,2}$/.test(v)) out.setAttribute(a, v)
      }
    }
    to.appendChild(out)
    copy(el, out, doc)
  }
}

/** Chỉ giữ thẻ trong danh sách cho phép; DOMParser không chạy script, không tải ảnh. */
export function sanitizeHtml(html: string): string {
  const src = new DOMParser().parseFromString(html, 'text/html')
  const doc = document.implementation.createHTMLDocument('')
  copy(src.body, doc.body, doc)
  return doc.body.innerHTML
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** HTML an toàn để hiển thị hoặc đưa vào ô soạn. */
export const richHtml = (value: string): string => (isRich(value) ? sanitizeHtml(value.slice(RICH.length)) : escapeHtml(value).replace(/\r?\n/g, '<br>'))

/** Chuỗi lưu từ ô soạn; rỗng nếu không có chữ, ảnh hay bảng. */
export function richValue(html: string): string {
  const clean = sanitizeHtml(html)
  const box = document.implementation.createHTMLDocument('').createElement('div')
  box.innerHTML = clean
  if (!(box.textContent ?? '').trim() && !box.querySelector('img, table')) return ''
  return RICH + clean
}

export const mentionsPerson = (value: string, personId: string): boolean => isRich(value) && value.includes(`data-mention="${personId}"`)

/** Thu nhỏ ảnh dán vào để vừa bộ nhớ phiên của bản demo. */
export async function imageDataUrl(file: File): Promise<string | null> {
  try {
    const bmp = await createImageBitmap(file)
    const k = Math.min(1, 1000 / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(bmp.width * k))
    c.height = Math.max(1, Math.round(bmp.height * k))
    const g = c.getContext('2d')!
    g.fillStyle = '#fff'
    g.fillRect(0, 0, c.width, c.height)
    g.drawImage(bmp, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.8)
  } catch {
    return null
  }
}
