import { useEffect, useRef, useState, type RefObject } from 'react'

/** Gập chữ từng ký tự (bỏ dấu, đ→d, chữ thường), giữ nguyên độ dài để ánh xạ vị trí. */
function foldChar(ch: string): string {
  if (ch === 'đ' || ch === 'Đ') return 'd'
  const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, '')
  return (base.length === 1 ? base : ch).toLowerCase().slice(0, 1) || ch
}
const fold = (s: string) => Array.from(s, foldChar).join('')

type HighlightRegistry = { set: (name: string, h: unknown) => void; delete: (name: string) => void }
const registry = (): HighlightRegistry | undefined => (globalThis.CSS as unknown as { highlights?: HighlightRegistry } | undefined)?.highlights
const HighlightCtor = (globalThis as unknown as { Highlight?: new (...r: Range[]) => unknown }).Highlight

const MAX_HITS = 2000

/**
 * R-149: tìm chữ trong tài liệu đang xem (không phân biệt hoa thường, bỏ dấu). Tô bằng CSS Custom Highlight API nên
 * không sửa DOM của bộ hiển thị (kể cả docx-preview). `tick` đổi khi nội dung vẽ lại.
 */
export function useDocSearch(root: RefObject<HTMLElement | null>, scroller: RefObject<HTMLElement | null>, query: string, tick: number) {
  const [ranges, setRanges] = useState<Range[]>([])
  const [current, setCurrent] = useState(0)
  const lastQuery = useRef('')

  useEffect(() => {
    const el = root.current
    const q = fold(query.trim())
    if (!el || !q) {
      setRanges([])
      return
    }
    const out: Range[] = []
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => ((n.parentElement?.closest('[data-search-skip], style, script') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)),
    })
    let node: Node | null
    while ((node = walker.nextNode()) && out.length < MAX_HITS) {
      const text = fold(node.nodeValue ?? '')
      let i = text.indexOf(q)
      while (i !== -1 && out.length < MAX_HITS) {
        const r = document.createRange()
        r.setStart(node, i)
        r.setEnd(node, i + q.length)
        out.push(r)
        i = text.indexOf(q, i + q.length)
      }
    }
    setRanges(out)
    if (lastQuery.current !== query) setCurrent(0)
    lastQuery.current = query
  }, [root, query, tick])

  useEffect(() => {
    const reg = registry()
    if (!reg || !HighlightCtor) return
    const cur = ranges[current]
    reg.set('viewer-hit', new HighlightCtor(...ranges.filter((r) => r !== cur)))
    if (cur) reg.set('viewer-hit-current', new HighlightCtor(cur))
    else reg.delete('viewer-hit-current')
    return () => {
      reg.delete('viewer-hit')
      reg.delete('viewer-hit-current')
    }
  }, [ranges, current])

  // Cuộn tới kết quả hiện tại.
  useEffect(() => {
    const cur = ranges[current]
    const sc = scroller.current
    if (!cur || !sc) return
    const rr = cur.getBoundingClientRect()
    const sr = sc.getBoundingClientRect()
    if (rr.top < sr.top + 40 || rr.bottom > sr.bottom - 40) sc.scrollBy({ top: rr.top - sr.top - sr.height / 3 })
    if (rr.left < sr.left || rr.right > sr.right) sc.scrollBy({ left: rr.left - sr.left - sr.width / 3 })
  }, [ranges, current, scroller])

  const count = ranges.length
  return {
    count,
    current: count ? Math.min(current, count - 1) : 0,
    next: () => count && setCurrent((c) => (c + 1) % count),
    prev: () => count && setCurrent((c) => (c - 1 + count) % count),
  }
}
