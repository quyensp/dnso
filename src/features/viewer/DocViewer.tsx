import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  ExternalLink,
  FileOutput,
  Image as ImageIcon,
  Info,
  Minus,
  MoreHorizontal,
  PanelLeft,
  Plus,
  Printer,
  Search,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useDispatch, useStore } from '../../mock/store'
import type { Doc } from '../../mock/types'
import { formatSize } from '../../shared/format'
import { useIsMobile } from '../../shared/useMediaQuery'
import { Button } from '../../shared/ui/Button'
import { useContextMenu, type MenuItem } from '../../shared/ui/ContextMenu'
import { useToast } from '../../shared/ui/Toast'
import { isTopmostModal } from '../../shared/ui/topmost'
import { FileKindIcon } from '../tasks/components/AttachStrip'
import { downloadItem, loadRealFile, openBlobInNewTab, printPdf, saveBlob } from './fileStore'
import { InfoPanel } from './InfoPanel'
import { ViewerTaskActions } from './ViewerTaskActions'
import type { ViewerEntry } from './items'
import { PT } from './pdf'
import { viewKind } from './kinds'
import { outlineFromDom, outlineFromPdf, type OutlineItem } from './outline'
import { Loading, parseSheets, RealDocx, RealImage, RealText } from './renderers/RealRenderers'
import { RealMarkdown } from './renderers/RealMarkdown'
import { RealPdf } from './renderers/RealPdf'
import { SheetGrid } from './renderers/SheetGrid'
import { SynthPage } from './renderers/SynthPages'
import { SynthSlide } from './renderers/SynthSlides'
import { synthPaged, synthSheets, synthSlides, type Sheet } from './synth'
import { useDocSearch } from './useDocSearch'

const ZOOMS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4]
const clampZoom = (z: number) => Math.max(0.1, Math.min(4, z))
const ver = (n: number) => `v${String(n).padStart(2, '0')}`

type Fit = 'auto' | 'width' | 'page' | null
type RealState = { status: 'none' } | { status: 'loading' } | { status: 'ready'; file: File } | { status: 'missing' }

const tb = 'inline-flex h-8 min-w-8 shrink-0 items-center justify-center gap-1.5 rounded px-2 text-sm text-slate-100 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40'

interface FrameProps {
  doc: Doc
  index: number
  total: number
  mobile: boolean
  infoOpen: boolean
  setInfoOpen: (v: boolean) => void
  railOpen: boolean | null
  setRailOpen: (v: boolean) => void
  onIndex: (i: number) => void
  onReplace: (id: string) => void
  onOpenUse: (path: string) => void
  onClose: () => void
  actions: MutableRefObject<FrameActions>
  /** Mục cần nhảy tới khi mở (YK-077). */
  anchor?: string
}

export interface FrameActions {
  openSearch: () => void
  print: () => void
  /** Esc: đóng lớp con (ô tìm, sheet Thông tin); trả về true nếu đã xử lý. */
  escape: () => boolean
}

function Unsupported({ doc, onDownload, text = 'Chưa xem trước được loại tệp này' }: { doc: Doc; onDownload: () => void; text?: string }) {
  return (
    <div data-unsupported className="mx-auto mt-16 flex w-[min(420px,calc(100%-2rem))] flex-col items-center gap-3 rounded-xl bg-white p-8 text-center shadow-lg">
      <FileKindIcon kind={doc.kind} size={48} />
      <p className="max-w-full truncate font-semibold text-slate-900">{doc.name}</p>
      <p className="text-sm text-slate-600">{text}</p>
      <p className="text-xs text-slate-500">{doc.kind} · {formatSize(doc.sizeKb)}</p>
      <Button variant="primary" onClick={onDownload}><Download size={16} /> Tải về</Button>
    </div>
  )
}

function ImagePlaceholder({ doc }: { doc: Doc }) {
  return (
    <div data-vfit data-vimage style={{ width: 960, height: 600 }} className="mx-auto flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-slate-200 to-slate-300 text-slate-500 shadow-md">
      <ImageIcon size={96} strokeWidth={1.25} />
      <p className="text-lg font-medium text-slate-600">{doc.name}</p>
      <p className="text-sm">Ảnh mẫu của bản demo</p>
    </div>
  )
}

/** Nội dung + thanh công cụ của một tệp; mount lại theo mã tệp nên zoom, trang, tìm kiếm về mặc định khi chuyển tệp. */
function ViewerFrame({ doc, index, total, mobile, infoOpen, setInfoOpen, railOpen, setRailOpen, onIndex, onReplace, onOpenUse, onClose, actions, anchor }: FrameProps) {
  const toast = useToast()
  const vk = viewKind(doc.kind)
  const scroller = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const [real, setReal] = useState<RealState>(doc.fileKey ? { status: 'loading' } : { status: 'none' })
  const [realSheets, setRealSheets] = useState<Sheet[] | null>(null)
  const [realError, setRealError] = useState(false)
  const [sheetIdx, setSheetIdx] = useState(0)
  const [zoom, setZoom] = useState(1)
  const zoomRef = useRef(1)
  zoomRef.current = zoom
  const [fit, setFit] = useState<Fit>('auto')
  const [page, setPage] = useState(1)
  const [pageCount, setPageCount] = useState(0)
  const [pageText, setPageText] = useState('1')
  const [tick, setTick] = useState(0)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  // YK-063: mục lục (tiêu đề) của Word/PDF.
  const [outline, setOutline] = useState<OutlineItem[]>([])
  const [activeHead, setActiveHead] = useState(-1)
  const [railTab, setRailTab] = useState<'outline' | 'pages'>('outline')
  const bump = useCallback(() => setTick((t) => t + 1), [])
  const realError_ = useCallback(() => setRealError(true), [])

  useEffect(() => {
    if (!doc.fileKey) return
    let alive = true
    // PowerPoint mẫu: xem bản PDF đã chuyển sẵn, như máy chủ sẽ làm ở bản thật; Tải về vẫn là tệp gốc.
    const slides = vk === 'pptx' && doc.fileKey.startsWith('public:')
    void loadRealFile(slides ? { ...doc, fileKey: `${doc.fileKey}.pdf` } : doc).then((f) => alive && setReal(f ? { status: 'ready', file: f } : { status: 'missing' }))
    return () => {
      alive = false
    }
  }, [doc, vk])

  const file = real.status === 'ready' ? real.file : undefined
  useEffect(() => {
    if (!file || vk !== 'xlsx') return
    let alive = true
    parseSheets(file)
      .then((s) => alive && setRealSheets(s))
      .catch(() => alive && setRealError(true))
    return () => {
      alive = false
    }
  }, [file, vk])

  type Mode = 'loading' | 'synth-paged' | 'synth-slides' | 'synth-sheet' | 'synth-image' | 'unsupported' | 'real-pdf' | 'real-image' | 'real-md' | 'real-text' | 'real-docx' | 'real-sheet' | 'real-pptx' | 'real-error'
  const mode: Mode = useMemo(() => {
    if (real.status === 'loading') return 'loading'
    if (file) {
      if (realError) return 'real-error'
      if (vk === 'pdf') return 'real-pdf'
      if (vk === 'image') return 'real-image'
      if (vk === 'md') return 'real-md'
      if (vk === 'text') return 'real-text'
      if (vk === 'docx') return doc.kind === 'DOCX' ? 'real-docx' : 'real-error'
      if (vk === 'xlsx') return realSheets ? 'real-sheet' : 'loading'
      if (vk === 'pptx') return file.name.endsWith('.pdf') ? 'real-pdf' : 'real-pptx'
      return 'unsupported'
    }
    if (vk === 'pdf' || vk === 'docx') return 'synth-paged'
    if (vk === 'pptx') return 'synth-slides'
    if (vk === 'xlsx') return 'synth-sheet'
    if (vk === 'image') return 'synth-image'
    return 'unsupported'
  }, [real.status, file, realError, vk, doc.kind, realSheets])

  const paged = useMemo(() => (mode === 'synth-paged' ? synthPaged(doc) : null), [mode, doc])
  const slides = useMemo(() => (mode === 'synth-slides' || mode === 'real-pptx' ? synthSlides(doc) : null), [mode, doc])
  const sheets = useMemo(() => (mode === 'synth-sheet' ? synthSheets(doc) : mode === 'real-sheet' ? realSheets : null), [mode, doc, realSheets])

  const hasPages = mode === 'synth-paged' || mode === 'synth-slides' || mode === 'real-docx' || mode === 'real-pdf'
  const hasZoom = !['loading', 'unsupported', 'real-pptx', 'real-error'].includes(mode)
  const hasFit = hasZoom && mode !== 'synth-sheet' && mode !== 'real-sheet' && mode !== 'real-text' && mode !== 'real-md'
  const hasSearch = ['synth-paged', 'synth-slides', 'synth-sheet', 'real-text', 'real-md', 'real-docx', 'real-pdf', 'real-sheet'].includes(mode)
  const hasRail = hasPages || outline.length > 0
  const showRail = hasRail && (railOpen ?? !mobile)
  const showOutline = outline.length > 0 && (railTab === 'outline' || !hasPages)

  const search = useDocSearch(content, scroller, searchOpen ? query : '', tick + sheetIdx)

  useEffect(() => {
    bump()
  }, [mode, sheetIdx, bump])

  // Đếm trang sau mỗi lần vẽ lại.
  useLayoutEffect(() => {
    setPageCount(scroller.current?.querySelectorAll('[data-vpage]').length ?? 0)
  }, [tick, mode])

  useEffect(() => {
    if ((mode === 'synth-paged' || mode === 'real-docx' || mode === 'real-md') && content.current) setOutline(outlineFromDom(content.current))
    else if (mode !== 'real-pdf') setOutline([])
  }, [tick, mode])
  useEffect(() => {
    if (mode !== 'real-pdf' || !file) return
    let alive = true
    outlineFromPdf(file)
      .then((o) => alive && setOutline(o))
      .catch(() => undefined) // không đọc được mục lục thì vẫn xem tệp bình thường
    return () => {
      alive = false
    }
  }, [mode, file])

  /** Vị trí hiện tại của tiêu đề trên màn hình. */
  const headTop = (h: OutlineItem): number => {
    if (h.el) return h.el.getBoundingClientRect().top
    const pg = scroller.current?.querySelectorAll<HTMLElement>('[data-vpage]')[h.page - 1]
    return pg ? pg.getBoundingClientRect().top + (h.top ?? 0) * PT * zoomRef.current : Infinity
  }
  const goHead = (i: number) => {
    const h = outline[i]
    const sc = scroller.current
    if (sc) sc.scrollTop += headTop(h) - sc.getBoundingClientRect().top - 8
    setActiveHead(i)
    if (mobile) setRailOpen(false)
  }

  // YK-077: mở từ tin nhắn kèm vị trí mục thì nhảy tới mục đó một lần, sau khi trang vẽ xong.
  const jumped = useRef(false)
  useEffect(() => {
    if (!anchor || jumped.current) return
    const at = outline.findIndex((h) => h.text === anchor)
    if (at < 0) return
    const t = window.setTimeout(() => {
      jumped.current = true
      goHead(at)
    }, 400)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line
  }, [outline, anchor])

  // Vừa chiều rộng / Vừa trang / tự động (≤100%).
  const recompute = useCallback(() => {
    const sc = scroller.current
    if (!fit || !sc || !hasFit) return
    const target = sc.querySelector<HTMLElement>('[data-vpage], [data-vfit]')
    if (!target) return
    const r = target.getBoundingClientRect()
    const bw = r.width / zoomRef.current
    const bh = r.height / zoomRef.current
    if (!bw || !bh) return
    const pad = mobile ? 16 : 48
    let z = (sc.clientWidth - pad) / bw
    if (fit === 'page') z = Math.min(z, (sc.clientHeight - pad) / bh)
    if (fit === 'auto') z = Math.min(1, z)
    setZoom(clampZoom(Math.round(z * 100) / 100))
  }, [fit, mobile, hasFit])

  useLayoutEffect(() => {
    recompute()
  }, [recompute, tick, showRail, infoOpen])

  useEffect(() => {
    const sc = scroller.current
    if (!sc) return
    const ro = new ResizeObserver(() => recompute())
    ro.observe(sc)
    return () => ro.disconnect()
  }, [recompute])

  // Ctrl + lăn chuột: phóng to / thu nhỏ.
  useEffect(() => {
    const sc = scroller.current
    if (!sc || !hasZoom) return
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      setFit(null)
      setZoom((z) => clampZoom(Math.round(z * (e.deltaY < 0 ? 1.1 : 1 / 1.1) * 100) / 100))
    }
    sc.addEventListener('wheel', onWheel, { passive: false })
    return () => sc.removeEventListener('wheel', onWheel)
  }, [hasZoom])

  const stepZoom = (dir: 1 | -1) => {
    setFit(null)
    setZoom((z) => (dir > 0 ? (ZOOMS.find((x) => x > z + 0.001) ?? 4) : ([...ZOOMS].reverse().find((x) => x < z - 0.001) ?? 0.25)))
  }

  const onScroll = () => {
    const sc = scroller.current
    if (!sc || !hasRail) return
    const top = sc.getBoundingClientRect().top + sc.clientHeight * 0.35
    const pages = Array.from(sc.querySelectorAll<HTMLElement>('[data-vpage]'))
    let cur = 1
    pages.forEach((p, i) => {
      if (p.getBoundingClientRect().top <= top) cur = i + 1
    })
    const line = sc.getBoundingClientRect().top + 80
    let head = -1
    outline.forEach((h, i) => {
      if (headTop(h) <= line) head = i
    })
    setActiveHead(head)
    if (cur !== page) {
      setPage(cur)
      setPageText(String(cur))
    }
  }

  const goPage = (n: number) => {
    const p = Math.max(1, Math.min(pageCount, n))
    scroller.current?.querySelectorAll<HTMLElement>('[data-vpage]')[p - 1]?.scrollIntoView({ block: 'start' })
    setPage(p)
    setPageText(String(p))
  }

  const download = () => void downloadItem(doc, toast)
  // YK-068: .md → Word, chuyển ngay trong trình duyệt.
  const toWord = async () => {
    if (!file) return
    try {
      const { mdToDocx } = await import('./mdToDocx')
      const name = doc.name.replace(/\.[^.]+$/, '') + '.docx'
      saveBlob(await mdToDocx(file), name)
      toast({ title: `Đã lưu thành Word: ${name}` })
    } catch {
      toast({ title: 'Không lưu được tệp này thành Word' })
    }
  }
  const print = () => {
    // PDF: in bản gốc để đủ trang.
    if (mode === 'real-pdf') {
      if (file) printPdf(file)
      return
    }
    if (mode === 'unsupported' || mode === 'real-error' || mode === 'loading') {
      toast({ title: 'Loại tệp này chưa in được trong trình xem', detail: 'Tải về rồi in bằng ứng dụng tương ứng.' })
      return
    }
    window.print()
  }
  const openNewTab = () => {
    if (file) {
      if (!openBlobInNewTab(file)) toast({ title: 'Trình duyệt đã chặn cửa sổ mới' })
      return
    }
    const html = content.current?.innerHTML
    if (!html || mode === 'unsupported') {
      toast({ title: 'Bản demo: tệp mẫu không có nội dung thật' })
      return
    }
    const w = window.open('', '_blank')
    if (!w) {
      toast({ title: 'Trình duyệt đã chặn cửa sổ mới' })
      return
    }
    const styles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
      .map((n) => n.outerHTML)
      .join('')
    w.document.open()
    w.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><base href="${location.origin}/">${styles}<style>body{background:#e2e8f0;margin:0;padding:24px}.viewer-page{margin:0 auto 16px}</style></head><body></body></html>`)
    w.document.close()
    w.document.title = doc.name
    w.document.body.innerHTML = html
  }
  const openSearch = () => {
    if (!hasSearch) return
    setSearchOpen(true)
    window.setTimeout(() => searchInput.current?.select(), 0)
  }
  const closeSearch = () => {
    setSearchOpen(false)
    setQuery('')
  }

  actions.current = {
    openSearch,
    print,
    escape: () => {
      if (searchOpen) {
        closeSearch()
        return true
      }
      if (mobile && infoOpen) {
        setInfoOpen(false)
        return true
      }
      return false
    },
  }

  // R-148: menu "⋯" trên điện thoại (≤ 8 mục cấp đầu, mục ít dùng trong "Thêm").
  const more = useContextMenu(() => {
    const items: MenuItem[] = [
      ...(hasSearch ? [{ label: 'Tìm trong tài liệu', icon: <Search size={14} />, shortcut: 'Ctrl+F', onClick: openSearch }] : []),
      { label: infoOpen ? 'Ẩn thông tin' : 'Thông tin', icon: <Info size={14} />, onClick: () => setInfoOpen(!infoOpen) },
      { separator: true },
      { label: 'Tải về', icon: <Download size={14} />, onClick: download },
      ...(mode === 'real-md' ? [{ label: 'Lưu thành Word', icon: <FileOutput size={14} />, onClick: () => void toWord() }] : []),
      { label: 'In', icon: <Printer size={14} />, onClick: print },
      { label: 'Mở trong tab mới', icon: <ExternalLink size={14} />, onClick: openNewTab },
      ...(hasZoom
        ? [
            { separator: true as const },
            { label: 'Phóng to', icon: <Plus size={14} />, onClick: () => stepZoom(1) },
            { label: 'Thu nhỏ', icon: <Minus size={14} />, onClick: () => stepZoom(-1) },
          ]
        : []),
      ...(hasFit || hasRail
        ? [
            {
              label: 'Thêm',
              sub: [
                ...(hasFit ? [{ label: 'Vừa chiều rộng', onClick: () => setFit('width') }, { label: 'Vừa trang', onClick: () => setFit('page') }] : []),
                ...(hasRail ? [{ label: `${showRail ? 'Ẩn' : 'Hiện'} ${outline.length ? 'mục lục' : 'hình thu nhỏ'}`, onClick: () => setRailOpen(!showRail) }] : []),
              ],
            },
          ]
        : []),
    ]
    return items
  })

  const body = (): ReactNode => {
    switch (mode) {
      case 'loading':
        return <Loading />
      case 'synth-paged':
        return (
          <div className="flex flex-col items-center gap-4">
            {paged!.pages.map((p, i) => <SynthPage key={i} blocks={p} index={i} total={paged!.pages.length} pdf={vk === 'pdf'} title={doc.name} />)}
          </div>
        )
      case 'synth-slides':
        return <div className="flex flex-col items-center gap-4">{slides!.map((s, i) => <SynthSlide key={i} slide={s} index={i} />)}</div>
      case 'synth-sheet':
      case 'real-sheet': {
        const s = sheets?.[Math.min(sheetIdx, (sheets?.length ?? 1) - 1)]
        return s ? <SheetGrid sheet={s} /> : <p className="text-sm text-white">Bảng tính trống.</p>
      }
      case 'synth-image':
        return <ImagePlaceholder doc={doc} />
      case 'real-image':
        return <RealImage file={file!} name={doc.name} onReady={bump} />
      case 'real-md':
        return <RealMarkdown file={file!} onReady={bump} onError={realError_} />
      case 'real-text':
        return <RealText file={file!} kind={doc.kind} onReady={bump} />
      case 'real-docx':
        return <RealDocx file={file!} onReady={bump} onError={realError_} />
      case 'real-pptx':
        return (
          <div className="flex flex-col items-center gap-4">
            <div data-search-skip className="pointer-events-none opacity-90">{slides && <SynthSlide slide={{ ...slides[0], title: doc.name.replace(/\.[^.]+$/, '').replace(/_/g, ' '), sub: 'Trang chiếu đầu (minh hoạ)' }} index={0} />}</div>
            <Unsupported doc={doc} onDownload={download} text="Bản xem trước PowerPoint cần chuyển đổi trên máy chủ ở bản thật" />
          </div>
        )
      case 'real-error':
        return <Unsupported doc={doc} onDownload={download} text="Không đọc được nội dung tệp này để xem trước" />
      case 'unsupported':
        return <Unsupported doc={doc} onDownload={download} />
      case 'real-pdf':
        return <RealPdf file={file!} onReady={bump} onError={realError_} />
    }
  }

  const thumbs = (): ReactNode => {
    if (paged)
      return paged.pages.map((p, i) => (
        <div key={i} aria-hidden style={{ zoom: 0.16 }}>
          <SynthPage blocks={p} index={i} total={paged.pages.length} pdf={vk === 'pdf'} title={doc.name} />
        </div>
      ))
    if (slides && mode === 'synth-slides')
      return slides.map((s, i) => (
        <div key={i} aria-hidden style={{ zoom: 0.135 }}>
          <SynthSlide slide={s} index={i} />
        </div>
      ))
    return Array.from({ length: pageCount }, (_, i) => (
      <div key={i} aria-hidden className="flex h-[168px] w-[120px] items-center justify-center bg-white text-sm text-slate-500 shadow">{i + 1}</div>
    ))
  }

  const railItems = (thumbs() as ReactNode[]) ?? []

  const topActions = (
    <>
      {mode === 'real-md' && <button type="button" data-to-word className={`${tb} bg-[#2B579A] hover:bg-[#3a6ab5]`} onClick={() => void toWord()} title="Lưu tệp này thành Word (.docx)"><FileOutput size={16} /> Lưu thành Word</button>}
      <button type="button" className={tb} onClick={download} aria-label="Tải về" title="Tải về"><Download size={16} /> <span className="hidden lg:inline">Tải về</span></button>
      <button type="button" className={tb} onClick={print} aria-label="In" title="In (Ctrl+P)"><Printer size={16} /> <span className="hidden lg:inline">In</span></button>
      <button type="button" className={tb} onClick={openNewTab} aria-label="Mở trong tab mới" title="Mở trong tab mới"><ExternalLink size={16} /> <span className="hidden lg:inline">Mở trong tab mới</span></button>
      <button type="button" className={`${tb} ${infoOpen ? 'bg-white/15' : ''}`} aria-pressed={infoOpen} onClick={() => setInfoOpen(!infoOpen)} aria-label="Thông tin" title="Thông tin"><Info size={16} /> <span className="hidden lg:inline">Thông tin</span></button>
    </>
  )

  const showToolbar = hasZoom || hasRail || hasSearch
  const pct = `${Math.round(zoom * 100)}%`

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-print-flow>
      {/* Thanh trên */}
      <div data-viewer-chrome className="flex h-12 shrink-0 items-center gap-1 bg-slate-900 px-2 text-slate-100 md:gap-2 md:px-3">
        <FileKindIcon kind={doc.kind} size={20} />
        <h2 data-viewer-title className="min-w-0 truncate text-sm font-semibold md:text-base" title={doc.name}>{doc.name}</h2>
        <span data-viewer-version className="shrink-0 rounded bg-white/15 px-1.5 py-0.5 text-xs font-semibold">{ver(doc.version)}</span>
        <span className="flex-1" />
        <ViewerTaskActions doc={doc} heading={outline[activeHead]?.text} />
        {mobile ? (
          <button type="button" className={tb} aria-label="Thao tác khác" aria-haspopup="menu" onClick={more.openFromButton}><MoreHorizontal size={18} /></button>
        ) : (
          topActions
        )}
        <button type="button" className={tb} onClick={onClose} aria-label="Đóng trình xem" title="Đóng (Esc)"><X size={20} /></button>
      </div>

      {/* Thanh công cụ */}
      {showToolbar && (
        <div data-viewer-chrome data-viewer-toolbar className="flex h-11 shrink-0 items-center gap-1 overflow-hidden border-t border-white/10 bg-slate-800 px-2 text-slate-100">
          {searchOpen ? (
            <div data-viewer-search className="flex min-w-0 flex-1 items-center gap-1">
              <Search size={16} className="shrink-0 text-slate-300" />
              <input
                ref={searchInput}
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    if (e.shiftKey) search.prev()
                    else search.next()
                  }
                }}
                placeholder="Tìm trong tài liệu"
                aria-label="Tìm trong tài liệu"
                className="h-8 min-w-0 flex-1 rounded border border-white/20 bg-slate-900 px-2 text-sm text-white placeholder:text-slate-400 md:max-w-xs"
              />
              <span data-search-count aria-live="polite" className="shrink-0 px-1 text-xs tabular-nums text-slate-300">
                {query.trim() ? (search.count ? `${search.current + 1}/${search.count}` : '0 kết quả') : ''}
              </span>
              <button type="button" className={tb} disabled={!search.count} onClick={search.prev} aria-label="Kết quả trước"><ChevronUp size={16} /></button>
              <button type="button" className={tb} disabled={!search.count} onClick={search.next} aria-label="Kết quả sau"><ChevronDown size={16} /></button>
              <button type="button" className={tb} onClick={closeSearch} aria-label="Đóng tìm kiếm"><X size={16} /></button>
            </div>
          ) : (
            <>
              {hasRail && !mobile && (
                <button type="button" className={`${tb} ${showRail ? 'bg-white/15' : ''}`} aria-pressed={showRail} onClick={() => setRailOpen(!showRail)} aria-label={`${showRail ? 'Ẩn' : 'Hiện'} ${outline.length ? 'mục lục' : 'hình thu nhỏ'}`} title={outline.length ? 'Mục lục' : 'Hình thu nhỏ'}>
                  <PanelLeft size={16} /> {outline.length > 0 && <span className="hidden lg:inline">Mục lục</span>}
                </button>
              )}
              {hasPages && pageCount > 0 && (
                <form
                  data-page-indicator
                  className="flex shrink-0 items-center gap-1 text-sm"
                  onSubmit={(e) => {
                    e.preventDefault()
                    const n = Number(pageText)
                    if (Number.isFinite(n)) goPage(n)
                  }}
                >
                  <span className="hidden sm:inline">Trang</span>
                  <input
                    value={pageText}
                    onChange={(e) => setPageText(e.target.value.replace(/\D/g, ''))}
                    onBlur={() => setPageText(String(page))}
                    inputMode="numeric"
                    aria-label={`Trang hiện tại, tổng ${pageCount} trang`}
                    className="h-7 w-10 rounded border border-white/20 bg-slate-900 text-center text-sm text-white"
                  />
                  <span>/{pageCount}</span>
                </form>
              )}
              <span className="flex-1" />
              {hasZoom && (
                <div className="flex shrink-0 items-center" role="group" aria-label="Thu phóng">
                  <button type="button" className={tb} onClick={() => stepZoom(-1)} aria-label="Thu nhỏ" title="Thu nhỏ (Ctrl+lăn chuột)"><Minus size={16} /></button>
                  <span data-zoom className="w-12 text-center text-sm tabular-nums">{pct}</span>
                  <button type="button" className={tb} onClick={() => stepZoom(1)} aria-label="Phóng to" title="Phóng to (Ctrl+lăn chuột)"><Plus size={16} /></button>
                </div>
              )}
              {hasFit && !mobile && (
                <>
                  <button type="button" className={`${tb} ${fit === 'width' ? 'bg-white/15' : ''}`} aria-pressed={fit === 'width'} onClick={() => setFit('width')}>Vừa chiều rộng</button>
                  <button type="button" className={`${tb} ${fit === 'page' ? 'bg-white/15' : ''}`} aria-pressed={fit === 'page'} onClick={() => setFit('page')}>Vừa trang</button>
                </>
              )}
              <span className="flex-1" />
              {hasSearch && (
                <button type="button" className={tb} onClick={openSearch} aria-label="Tìm trong tài liệu" title="Tìm (Ctrl+F)"><Search size={16} /> <span className="hidden lg:inline">Tìm</span></button>
              )}
            </>
          )}
        </div>
      )}

      {/* Thân */}
      <div className="relative flex min-h-0 flex-1" data-print-flow>
        {showRail && (
          <nav data-viewer-chrome data-viewer-rail aria-label={showOutline ? 'Mục lục' : 'Hình thu nhỏ các trang'} className={`flex shrink-0 flex-col ${mobile ? 'absolute inset-y-0 left-0 z-10 bg-slate-800 shadow-xl' : 'bg-slate-800/90'} ${showOutline ? 'w-64' : mobile ? 'w-40' : 'w-44'}`}>
            {outline.length > 0 && hasPages && (
              <div role="tablist" aria-label="Kiểu điều hướng" className="flex shrink-0 gap-1 border-b border-white/10 p-1.5">
                {([['outline', 'Mục lục'], ['pages', 'Trang']] as const).map(([k, label]) => (
                  <button key={k} type="button" role="tab" aria-selected={railTab === k} onClick={() => setRailTab(k)} className={`h-7 flex-1 rounded text-sm ${railTab === k ? 'bg-white/15 font-semibold text-white' : 'text-slate-300 hover:bg-white/10'}`}>{label}</button>
                ))}
              </div>
            )}
            {showOutline ? (
              <ol data-viewer-outline className="min-h-0 flex-1 overflow-y-auto p-1.5">
                {outline.map((h, i) => (
                  <li key={i}>
                    <button type="button" aria-current={i === activeHead ? 'location' : undefined} title={h.text} onClick={() => goHead(i)} style={{ paddingLeft: 8 + (h.level - 1) * 14 }} className={`flex w-full items-baseline gap-2 rounded py-1 pr-2 text-left text-[13px] leading-snug ${i === activeHead ? 'bg-indigo-500/40 text-white' : 'text-slate-200 hover:bg-white/10'} ${h.level === 1 ? 'font-semibold' : ''}`}>
                      <span className="line-clamp-2 min-w-0 flex-1">{h.text}</span>
                      {(pageCount > 1 || !h.el) && <span className="shrink-0 text-xs font-normal tabular-nums text-slate-400">{h.page}</span>}
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
            <ol className="flex min-h-0 flex-1 overflow-y-auto p-3 flex-col items-center gap-3">
              {railItems.map((t, i) => (
                <li key={i}>
                  <button
                    type="button"
                    data-thumb={i + 1}
                    aria-label={`Trang ${i + 1}`}
                    aria-current={page === i + 1 ? 'page' : undefined}
                    onClick={() => goPage(i + 1)}
                    className={`block overflow-hidden rounded-sm outline-offset-2 ${page === i + 1 ? 'ring-2 ring-indigo-400' : 'ring-1 ring-white/10 hover:ring-white/40'}`}
                  >
                    {t}
                  </button>
                  <span className="mt-1 block text-center text-xs text-slate-300">{i + 1}</span>
                </li>
              ))}
            </ol>
            )}
          </nav>
        )}

        <div className="relative flex min-w-0 flex-1 flex-col" data-print-flow>
          {real.status === 'missing' && (
            <p data-viewer-chrome role="status" className="bg-amber-100 px-3 py-1.5 text-center text-xs text-amber-900">Không tìm thấy nội dung tệp đã tải trong trình duyệt này; đang hiện bản mẫu.</p>
          )}
            <div ref={scroller} data-viewer-scroll onScroll={onScroll} className={`min-h-0 flex-1 overflow-auto overscroll-contain p-2 md:p-6 ${total > 1 ? 'px-12 md:px-20' : ''}`}>
              <div ref={content} data-viewer-content data-mode={mode} style={{ zoom: hasZoom ? zoom : 1 }} className={mode === 'synth-sheet' || mode === 'real-sheet' ? 'w-fit' : 'mx-auto w-fit'}>
                {body()}
              </div>
            </div>

          {sheets && sheets.length > 0 && (
            <div data-viewer-chrome role="tablist" aria-label="Các trang tính" className="flex h-9 shrink-0 items-end gap-0.5 overflow-x-auto border-t border-slate-300 bg-slate-100 px-2">
              {sheets.map((s, i) => (
                <button
                  key={s.name + i}
                  type="button"
                  role="tab"
                  aria-selected={i === sheetIdx}
                  data-sheet-tab={s.name}
                  onClick={() => setSheetIdx(i)}
                  className={`h-8 shrink-0 rounded-t px-3 text-sm ${i === sheetIdx ? 'border-b-2 border-emerald-600 bg-white font-semibold text-emerald-800' : 'text-slate-600 hover:bg-slate-200'}`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          )}

          {total > 1 && (
            <>
              <button type="button" data-viewer-chrome aria-label="Tệp trước" title="Tệp trước (←)" disabled={index === 0} onClick={() => onIndex(index - 1)} className="absolute left-2 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/15 p-2 text-white shadow-lg hover:bg-white/30 disabled:opacity-30 md:left-4 md:p-3">
                <ChevronLeft size={22} />
              </button>
              <button type="button" data-viewer-chrome aria-label="Tệp sau" title="Tệp sau (→)" disabled={index === total - 1} onClick={() => onIndex(index + 1)} className="absolute right-2 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/15 p-2 text-white shadow-lg hover:bg-white/30 disabled:opacity-30 md:right-4 md:p-3">
                <ChevronRight size={22} />
              </button>
              <span data-viewer-chrome data-viewer-count className={`pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 rounded-full bg-slate-900/80 px-3 py-1 text-xs font-medium tabular-nums text-white ${sheets ? 'bottom-12' : 'bottom-3'}`}>
                {index + 1}/{total}
              </span>
            </>
          )}
        </div>

        {infoOpen && !mobile && (
          <aside data-viewer-chrome data-viewer-info aria-label="Thông tin tệp" className="w-80 shrink-0 border-l border-slate-200">
            <InfoPanel doc={doc} real={!!file} onPickVersion={onReplace} onOpenUse={onOpenUse} onClose={() => setInfoOpen(false)} />
          </aside>
        )}
      </div>

      {infoOpen && mobile && (
        <div data-viewer-chrome className="absolute inset-0 z-20 flex flex-col justify-end bg-slate-900/40" onMouseDown={() => setInfoOpen(false)}>
          <aside data-viewer-info data-sheet aria-label="Thông tin tệp" className="max-h-[75dvh] overflow-hidden rounded-t-xl" onMouseDown={(e) => e.stopPropagation()}>
            <InfoPanel doc={doc} real={!!file} onPickVersion={onReplace} onOpenUse={onOpenUse} onClose={() => setInfoOpen(false)} />
          </aside>
        </div>
      )}
      {more.menu}
    </div>
  )
}

const NATIVE_TARGET = 'input, textarea, select, [contenteditable="true"]'

/**
 * R-149: trình xem tài liệu toàn màn hình (kiểu Google Drive / Microsoft 365 / Bitrix24). Esc chỉ đóng trình xem
 * (hoặc lớp con của nó), ←/→ sang tệp khác cùng ngữ cảnh, tiêu điểm về lại chỗ mở.
 */
export function DocViewer({ entries, index, anchor, onIndex, onReplace, onOpenUse, onClose }: { entries: ViewerEntry[]; index: number; anchor?: string; onIndex: (i: number) => void; onReplace: (i: number, id: string) => void; onOpenUse: (path: string) => void; onClose: () => void }) {
  const { docs } = useStore()
  const mobile = useIsMobile()
  const root = useRef<HTMLDivElement>(null)
  const [infoOpen, setInfoOpen] = useState(false)
  const [railOpen, setRailOpen] = useState<boolean | null>(null)
  const actions = useRef<FrameActions>({ openSearch: () => {}, print: () => {}, escape: () => false })
  const items = useMemo(() => entries.map((e) => (typeof e === 'string' ? docs.find((d) => d.id === e) : e)).filter((d): d is Doc => !!d), [entries, docs])
  const i = Math.max(0, Math.min(index, items.length - 1))
  const doc = items[i]
  const dispatch = useDispatch()
  const docId = doc?.id
  useEffect(() => {
    if (docId) dispatch({ type: 'DOC_SEEN', docId })
  }, [docId, dispatch])

  useEffect(() => {
    root.current?.focus()
    document.documentElement.dataset.viewerOpen = 'true'
    return () => {
      delete document.documentElement.dataset.viewerOpen
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = root.current
      if (!el || document.querySelector('[data-context-menu], [data-dt-popup]') || !isTopmostModal(el)) return
      const t = e.target as HTMLElement | null
      const inField = !!t?.closest?.(NATIVE_TARGET)
      const mod = e.ctrlKey || e.metaKey
      if (e.key === 'Escape') {
        e.stopPropagation()
        e.preventDefault()
        if (!actions.current.escape()) onClose()
      } else if (mod && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault()
        e.stopPropagation()
        actions.current.openSearch()
      } else if (mod && (e.key === 'p' || e.key === 'P')) {
        e.preventDefault()
        e.stopPropagation()
        actions.current.print()
      } else if (!inField && !mod && !e.altKey && e.key === 'ArrowLeft' && i > 0) {
        e.preventDefault()
        onIndex(i - 1)
      } else if (!inField && !mod && !e.altKey && e.key === 'ArrowRight' && i < items.length - 1) {
        e.preventDefault()
        onIndex(i + 1)
      } else if (e.key === 'Tab' && el.contains(t)) {
        // Giữ tiêu điểm trong trình xem.
        const f = Array.from(el.querySelectorAll<HTMLElement>('button:not([disabled]), input, [href], iframe, [tabindex]:not([tabindex="-1"])')).filter((x) => x.offsetParent !== null || x.tagName === 'IFRAME')
        if (f.length === 0) return
        const first = f[0]
        const last = f[f.length - 1]
        if (e.shiftKey && (t === first || t === el)) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && t === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [i, items.length, onClose, onIndex])

  if (!doc) return null
  return createPortal(
    <div data-doc-viewer data-print-flow className="fixed inset-0 z-[58] flex bg-slate-900">
      <div ref={root} role="dialog" aria-modal="true" aria-label={`Xem tệp ${doc.name}`} tabIndex={-1} data-print-flow className="relative flex min-w-0 flex-1 flex-col outline-none">
        <ViewerFrame
          key={doc.id}
          doc={doc}
          index={i}
          total={items.length}
          mobile={mobile}
          infoOpen={infoOpen}
          setInfoOpen={setInfoOpen}
          railOpen={railOpen}
          setRailOpen={setRailOpen}
          onIndex={onIndex}
          onReplace={(id) => onReplace(i, id)}
          onOpenUse={onOpenUse}
          onClose={onClose}
          actions={actions}
          anchor={anchor}
        />
      </div>
    </div>,
    document.body,
  )
}
