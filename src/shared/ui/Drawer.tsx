import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useIsMobile } from '../useMediaQuery'
import { FloatingWindow, clampRect, useStoredRect, type Rect } from './FloatingWindow'
import { RIGHT_RESERVE, isPaired, markDetached, pairedRects, redock, setPanelBase, useWindowLayout } from './windowLayout'

const MIN_W = 480
const MIN_H = 360
const BOTTOM = 6
/** YK-074: bề rộng mặc định, đo trên việc mẫu: 780 là mức nhỏ nhất để hàng thuộc tính nằm một dòng; rộng hơn 880 không bớt cuộn. */
const DEF_W = 780
const DEF_W_WIDE = 880
const WIDE_VW = 1600
/** Phần danh sách luôn chừa lại bên trái. */
const LIST_KEEP = 240

interface Layout {
  /** Vùng nội dung (main). */
  main: Rect
  /** Hình học mặc định (R-137). */
  def: Rect
  /** Đáy thẻ số/thanh công cụ, để biết panel có che toolbar không. */
  toolbarBottom: number
}

/** Đo bố cục: đáy nút hành động chính, vùng nội dung. */
function measure(): Layout {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const m = document.querySelector('main')?.getBoundingClientRect()
  const main: Rect = { x: m?.left ?? 0, y: m?.top ?? 0, w: m?.width ?? vw, h: m?.height ?? vh }
  const btn = document.querySelector('[data-primary-action]')?.getBoundingClientRect()
  const top = btn ? Math.round(btn.bottom + 8) : Math.round(main.y + 8)
  // YK-047: mép phải dừng trước cột nút chat nổi, thẳng hàng với khung chat; nút không che nút đáy panel.
  const room = vw - RIGHT_RESERVE - main.x - LIST_KEEP
  const left = vw - RIGHT_RESERVE - Math.max(MIN_W, Math.min(vw >= WIDE_VW ? DEF_W_WIDE : DEF_W, room))
  const def: Rect = { x: Math.round(left), y: top, w: Math.round(vw - RIGHT_RESERVE - left), h: Math.max(MIN_H, Math.round(vh - BOTTOM - top)) }
  const stats = document.querySelector('[data-view-stats]')?.getBoundingClientRect()
  return { main, def, toolbarBottom: stats?.bottom ?? top }
}

/**
 * Panel 002 (R-137). Desktop: cửa sổ nổi kéo bằng thanh tiêu đề (`data-drag-handle`), co giãn 4 cạnh + 4 góc,
 * nhấp đúp thanh tiêu đề về mặc định, nhớ trong phiên, không có lớp phủ nên danh sách phía sau vẫn bấm được.
 * "Mở rộng" phóng hết vùng nội dung, bấm lại trả về. Mobile: sheet toàn màn, bấm vùng tối để đóng.
 */
export function Drawer({
  expanded,
  onClose,
  children,
  label = 'Chi tiết công việc',
  storeKey = 'sp007.win.panel.v2',
}: {
  expanded: boolean
  onClose: () => void
  children: ReactNode
  label?: string
  storeKey?: string
}) {
  const mobile = useIsMobile()
  const [layout, setLayout] = useState<Layout | null>(null)
  const [stored, saveRect, resetRect] = useStoredRect(storeKey)
  const [vw, setVw] = useState(window.innerWidth)
  const fallback = useRef<Rect>({ x: 0, y: 0, w: 560, h: 600 })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Đo lại khi bố cục đổi (đổi cột, đổi kiểu xem, đổi cỡ cửa sổ).
  useLayoutEffect(() => {
    if (mobile) return
    const read = () => {
      const l = measure()
      setLayout((p) => (p && JSON.stringify(p) === JSON.stringify(l) ? p : l))
      setVw(window.innerWidth)
    }
    read()
    const id = window.setInterval(read, 250)
    window.addEventListener('resize', read)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('resize', read)
    }
  }, [mobile])

  const def = layout?.def ?? fallback.current
  const base = stored ? clampRect(stored, MIN_W, MIN_H) : def
  // YK-071: panel đang Mở rộng cũng ghép cặp với chat, không để chat đè lên.
  const base0: Rect = expanded && layout ? { x: layout.main.x, y: def.y, w: Math.max(MIN_W, vw - RIGHT_RESERVE - layout.main.x), h: Math.max(MIN_H, window.innerHeight - def.y) } : base
  const lay = useWindowLayout()
  const paired = isPaired(lay)
  useEffect(() => {
    if (expanded) redock()
  }, [expanded])
  const rect: Rect = paired ? pairedRects(base0, vw, MIN_W).panel : base0

  // Công bố hình học gốc của panel để khung chat ghép cặp tính vị trí.
  useEffect(() => {
    if (mobile) return
    setPanelBase(base0)
    // eslint-disable-next-line
  }, [mobile, base0.x, base0.y, base0.w, base0.h])
  useEffect(() => () => setPanelBase(null), [])

  // Toolbar/thẻ số chừa chỗ bên phải khi panel che chúng (R-137): không điều khiển nào bị che mất.
  const covers = !!layout && !expanded && rect.y < layout.toolbarBottom
  useEffect(() => {
    if (mobile) return
    const pad = expanded ? 0 : covers ? Math.max(0, vw - rect.x) : 0
    document.documentElement.style.setProperty('--panel-pad', `${Math.round(pad)}px`)
    return () => {
      document.documentElement.style.removeProperty('--panel-pad')
    }
  }, [mobile, covers, rect.x, vw, expanded])

  if (mobile) {
    return (
      <div className="fixed inset-0 z-40 bg-slate-900/40" onMouseDown={onClose}>
        <aside
          aria-label={label}
          className="absolute inset-x-0 bottom-0 top-24 flex flex-col rounded-t-xl bg-white shadow-xl"
          onMouseDown={(e) => e.stopPropagation()}
        >
          {children}
        </aside>
      </div>
    )
  }

  return (
    <FloatingWindow
      id={storeKey}
      as="aside"
      role={null}
      label={label}
      rect={rect}
      minW={MIN_W}
      minH={MIN_H}
      resizable={!expanded}
      onChange={(r) => {
        if (expanded) return // đang Mở rộng thì không kéo
        if (paired) markDetached()
        saveRect(r)
      }}
      onReset={resetRect}
      dataAttrs={{ 'data-panel': '' }}
      className="overflow-hidden"
    >
      {children}
    </FloatingWindow>
  )
}
