import { Bold, Heading, ImageIcon, Italic, Link2, List, ListOrdered, Quote, Redo2, Strikethrough, Table, Undo2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '../../../shared/ui/Button'
import { imageDataUrl, richHtml, richValue, sanitizeHtml } from '../../../shared/rich/richText'
import { activeMention } from '../rules'
import { mentionCandidates, type MentionCandidate } from '../selectors'
import { MentionPicker } from './MentionPicker'

/** YK-045, YK-056: ô Mô tả có định dạng. Thanh công cụ đủ nút như dnso (YK-060); gõ @ để nhắc tên; dán Word, Excel giữ định dạng. */
export function RichEditor({ id, value, onChange, relatedIds, label, autoFocus = false }: { id?: string; value: string; onChange: (v: string) => void; relatedIds: string[]; label: string; autoFocus?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const saved = useRef<Range | null>(null)
  const [blank, setBlank] = useState(!value)
  const [state, setState] = useState<Record<string, boolean>>({})
  const [linking, setLinking] = useState(false)
  const [href, setHref] = useState('')
  const [query, setQuery] = useState<string | null>(null)
  const [index, setIndex] = useState(0)

  // Ô soạn tự giữ nội dung; chỉ nạp một lần khi mở.
  useEffect(() => {
    const el = ref.current!
    el.innerHTML = richHtml(value)
    if (autoFocus) {
      el.focus()
      const s = window.getSelection()
      s?.selectAllChildren(el)
      s?.collapseToEnd()
    }
    // eslint-disable-next-line
  }, [])

  const emit = () => {
    const el = ref.current!
    setBlank(!(el.textContent ?? '').trim() && !el.querySelector('img, table, li, h3, blockquote'))
    onChange(richValue(el.innerHTML))
    readState()
  }

  /** Nút nào đang bật ở vị trí con trỏ. */
  const readState = () => {
    const s = window.getSelection()
    const n = s?.anchorNode
    if (!n || !ref.current?.contains(n)) return
    const el = n instanceof Element ? n : n.parentElement
    const next: Record<string, boolean> = { h3: !!el?.closest('[contenteditable=true] h3'), blockquote: !!el?.closest('[contenteditable=true] blockquote') }
    for (const c of ['bold', 'italic', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList']) next[c] = document.queryCommandState(c)
    for (const c of ['undo', 'redo']) next[c] = document.queryCommandEnabled(c)
    setState((p) => (JSON.stringify(p) === JSON.stringify(next) ? p : next))
  }
  useEffect(() => {
    document.addEventListener('selectionchange', readState)
    return () => document.removeEventListener('selectionchange', readState)
  }, [])

  const caretMention = () => {
    const s = window.getSelection()
    const n = s?.anchorNode
    if (!s?.isCollapsed || !n || n.nodeType !== Node.TEXT_NODE || !ref.current?.contains(n)) return null
    const m = activeMention((n.textContent ?? '').replace(/ /g, ' '), s.anchorOffset)
    return m ? { ...m, node: n as Text, end: s.anchorOffset } : null
  }
  const track = () => {
    const m = caretMention()
    setQuery(m ? m.query : null)
  }
  const candidates = query === null ? [] : mentionCandidates(relatedIds, query)
  const at = Math.min(index, candidates.length - 1)

  const pick = (c: MentionCandidate) => {
    const m = caretMention()
    if (!m) return
    const r = document.createRange()
    r.setStart(m.node, m.start)
    r.setEnd(m.node, m.end)
    r.deleteContents()
    const tag = document.createElement('span')
    tag.dataset.mention = c.id
    tag.contentEditable = 'false'
    tag.textContent = `@${c.name}`
    const space = document.createTextNode(' ')
    r.insertNode(space)
    r.insertNode(tag)
    const s = window.getSelection()!
    s.collapse(space, 1)
    setQuery(null)
    setIndex(0)
    emit()
  }

  const exec = (cmd: string, arg?: string) => {
    ref.current?.focus()
    document.execCommand(cmd, false, arg)
    emit()
  }
  const keep = () => {
    const s = window.getSelection()
    if (s?.rangeCount && ref.current?.contains(s.anchorNode)) saved.current = s.getRangeAt(0).cloneRange()
  }
  const restore = () => {
    ref.current?.focus()
    const s = window.getSelection()!
    s.removeAllRanges()
    if (saved.current) s.addRange(saved.current)
    else {
      s.selectAllChildren(ref.current!)
      s.collapseToEnd()
    }
  }
  const addImages = async (files: File[]) => {
    keep()
    for (const f of files) {
      const url = await imageDataUrl(f)
      if (!url || !ref.current) continue
      restore()
      document.execCommand('insertImage', false, url)
      keep()
    }
    if (ref.current) emit()
  }
  const addLink = () => {
    const raw = href.trim()
    setLinking(false)
    setHref('')
    if (!raw) return
    const url = /^(https?:|mailto:)/i.test(raw) ? raw : `https://${raw}`
    restore()
    if (window.getSelection()?.isCollapsed) {
      const a = document.createElement('a')
      a.href = url
      a.textContent = raw
      document.execCommand('insertHTML', false, a.outerHTML)
    } else document.execCommand('createLink', false, url)
    emit()
  }

  const block = (tag: 'h3' | 'blockquote') => exec('formatBlock', state[tag] ? 'div' : tag)
  const addTable = () => {
    const row = `<tr>${'<td><br></td>'.repeat(3)}</tr>`
    exec('insertHTML', `<table><tbody>${row.repeat(3)}</tbody></table><div><br></div>`)
    // Đưa con trỏ vào ô đầu của bảng vừa chèn.
    const all = ref.current?.querySelectorAll('table') ?? []
    const at = window.getSelection()?.anchorNode
    const made = [...all].filter((t) => at && t.compareDocumentPosition(at) & Node.DOCUMENT_POSITION_FOLLOWING).pop() ?? all[all.length - 1]
    const cell = made?.querySelector('td')
    if (cell) window.getSelection()?.collapse(cell, 0)
  }
  /** Tab, Shift+Tab: sang ô kế tiếp, ô trước trong bảng. */
  const moveCell = (back: boolean): boolean => {
    const n = window.getSelection()?.anchorNode
    const cell = (n instanceof Element ? n : n?.parentElement)?.closest('td, th')
    if (!cell || !ref.current?.contains(cell)) return false
    const cells = [...cell.closest('table')!.querySelectorAll('td, th')]
    const next = cells[cells.indexOf(cell) + (back ? -1 : 1)]
    if (!next) return false
    window.getSelection()!.selectAllChildren(next)
    return true
  }
  const tools: ({ label: string; tip?: string; icon: typeof Bold; on?: boolean; off?: boolean; run: () => void } | null)[] = [
    { label: 'Đậm', tip: 'Đậm (Ctrl+B)', icon: Bold, on: state.bold, run: () => exec('bold') },
    { label: 'Nghiêng', tip: 'Nghiêng (Ctrl+I)', icon: Italic, on: state.italic, run: () => exec('italic') },
    { label: 'Gạch ngang', icon: Strikethrough, on: state.strikeThrough, run: () => exec('strikeThrough') },
    null,
    { label: 'Tiêu đề', icon: Heading, on: state.h3, run: () => block('h3') },
    { label: 'Danh sách', icon: List, on: state.insertUnorderedList, run: () => exec('insertUnorderedList') },
    { label: 'Danh sách số', icon: ListOrdered, on: state.insertOrderedList, run: () => exec('insertOrderedList') },
    { label: 'Trích dẫn', icon: Quote, on: state.blockquote, run: () => block('blockquote') },
    { label: 'Liên kết', icon: Link2, on: linking, run: () => { keep(); setLinking(!linking) } },
    { label: 'Ảnh', icon: ImageIcon, run: () => { keep(); file.current?.click() } },
    { label: 'Bảng', icon: Table, run: addTable },
    null,
    { label: 'Hoàn tác', tip: 'Hoàn tác (Ctrl+Z)', icon: Undo2, off: !state.undo, run: () => exec('undo') },
    { label: 'Làm lại', tip: 'Làm lại (Ctrl+Y)', icon: Redo2, off: !state.redo, run: () => exec('redo') },
  ]
  return (
    <div
      data-rich-editor
      className="relative rounded-md border border-slate-300 bg-white focus-within:border-indigo-500"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setState({})
          setLinking(false)
          setQuery(null)
        }
      }}
    >
      <div data-rich-toolbar role="toolbar" aria-label="Định dạng" className="flex flex-wrap items-center gap-0.5 border-b border-slate-200 px-1 py-0.5" onMouseDown={(e) => { if (!(e.target as HTMLElement).closest('input')) e.preventDefault() }}>
          {tools.map((t, n) =>
            t ? (
              <button key={t.label} type="button" title={t.tip ?? t.label} aria-label={t.label} aria-pressed={t.on} disabled={t.off} onClick={t.run} className={`rounded p-1.5 disabled:text-slate-300 ${t.on ? 'bg-slate-900 text-white' : 'text-slate-600 enabled:hover:bg-slate-100'}`}>
                <t.icon size={15} />
              </button>
            ) : (
              <span key={n} className="mx-1 h-4 w-px bg-slate-200" />
            ),
          )}
          {linking && (
            <>
              <input
                autoFocus
                value={href}
                onChange={(e) => setHref(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addLink()
                  }
                }}
                aria-label="Địa chỉ liên kết"
                placeholder="Dán địa chỉ liên kết"
                className="h-7 min-w-0 flex-1 rounded border border-slate-300 px-2 text-sm"
              />
              <Button size="sm" onClick={addLink}>Gắn</Button>
            </>
          )}
      </div>
      <input
        ref={file}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          e.target.value = ''
          void addImages(files)
        }}
      />
      <div className="relative">
        {candidates.length > 0 && (
          <div data-mention-open>
            <MentionPicker items={candidates} index={at} onPick={pick} onHover={setIndex} />
          </div>
        )}
        {blank && <span aria-hidden className="pointer-events-none absolute left-2 top-2 text-sm text-slate-400">Dán ảnh chụp màn hình được. Gõ @ để nhắc tên</span>}
        <div
          ref={ref}
          id={id}
          role="textbox"
          aria-multiline="true"
          aria-label={label}
          contentEditable
          suppressContentEditableWarning
          className="rich max-h-64 min-h-[76px] overflow-y-auto p-2 text-sm outline-none"
          onInput={() => {
            emit()
            setIndex(0)
            track()
          }}
          onKeyUp={(e) => {
            if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) track()
          }}
          onClick={track}
          onKeyDown={(e) => {
            if (e.key === 'Tab' && candidates.length === 0 && moveCell(e.shiftKey)) e.preventDefault()
            if (e.nativeEvent.isComposing || candidates.length === 0) return
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              setIndex((at + (e.key === 'ArrowDown' ? 1 : candidates.length - 1)) % candidates.length)
            } else if (e.key === 'Enter' || e.key === 'Tab') {
              e.preventDefault()
              pick(candidates[at])
            } else if (e.key === 'Escape') {
              e.preventDefault()
              e.stopPropagation()
              setQuery(null)
            }
          }}
          onPaste={(e) => {
            e.stopPropagation()
            const html = e.clipboardData.getData('text/html')
            const imgs = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith('image/'))
            // Excel, Word kèm cả ảnh chụp vùng chọn: ưu tiên nội dung có định dạng.
            const clean = html ? sanitizeHtml(html) : ''
            if (clean.replace(/<(?!img)[^>]*>|\s|&nbsp;/g, '')) {
              e.preventDefault()
              document.execCommand('insertHTML', false, clean)
              emit()
            } else if (imgs.length) {
              e.preventDefault()
              void addImages(imgs)
            }
          }}
        />
      </div>
    </div>
  )
}

export function RichView({ value, className = '' }: { value: string; className?: string }) {
  // richHtml chỉ trả về HTML đã làm sạch theo danh sách thẻ cho phép.
  return <div className={`rich ${className}`} dangerouslySetInnerHTML={{ __html: richHtml(value) }} />
}
