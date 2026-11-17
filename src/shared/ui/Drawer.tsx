import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { readSession, writeSession } from '../useSessionState'
import { useIsMobile } from '../useMediaQuery'

const WIDTH_KEY = 'sp007.panel.width'
const MIN_W = 480
const KEEP_LEFT = 280

interface Geometry {
  left: number
  top: number
  /** Vùng nội dung (main) để tính giới hạn. */
  contentLeft: number
  contentWidth: number
  /** Bề rộng mặc định theo cột Phụ trách (R-137). */
  defaultWidth: number
}

/** Đo bố cục hiện tại: mép trái cột Phụ trách, đáy nút hành động chính, vùng nội dung. */
function measure(): Geometry {
  const main = document.querySelector('main')?.getBoundingClientRect()
  const contentLeft = main?.left ?? 0
  const contentRight = main?.right ?? window.innerWidth
  const contentWidth = contentRight - contentLeft
  const btn = document.querySelector('[data-primary-action]')?.getBoundingClientRect()
  const top = btn ? Math.round(btn.bottom + 8) : Math.round((main?.top ?? 0) + 8)
  const owner = document.querySelector('[data-col-owner]')?.getBoundingClientRect()
  // Danh sách: mép trái panel = mép trái cột Phụ trách. Bảng/Lịch/Gantt: chừa tối thiểu 360px bên trái.
  const left = owner && owner.width > 0 ? owner.left : contentLeft + 360
  const defaultWidth = Math.min(contentWidth - KEEP_LEFT, Math.max(MIN_W, Math.round(contentRight - left)))
  return { left, top, contentLeft, contentWidth, defaultWidth }
}

/**
 * Panel overlay (R-15, R-137): anh em của danh sách, không bao giờ làm danh sách unmount.
 * Desktop: cố định bên phải vùng nội dung; mép trái mặc định trùng cột Phụ trách; đỉnh cách nút chính 8px, đáy chạm
 * đáy màn hình; kéo mép trái để co giãn (≥ 1024px), nhấp đúp về mặc định, độ rộng nhớ trong phiên.
 * Mobile: sheet gần toàn màn hình, bấm vùng tối để đóng.
 */
export function Drawer({
  expanded,
  onClose,
  children,
  label = 'Chi tiết công việc',
}: {
  expanded: boolean
  onClose: () => void
  children: ReactNode
  label?: string
}) {
  const mobile = useIsMobile()
  const [geo, setGeo] = useState<Geometry | null>(null)
  const [userW, setUserW] = useState<number | null>(() => {
    const v = Number(readSession(WIDTH_KEY))
    return Number.isFinite(v) && v > 0 ? v : null
  })
  const [vw, setVw] = useState(window.innerWidth)
  const dragging = useRef(false)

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
      const g = measure()
      setGeo((p) => (p && p.left === g.left && p.top === g.top && p.contentLeft === g.contentLeft && p.contentWidth === g.contentWidth && p.defaultWidth === g.defaultWidth ? p : g))
      setVw(window.innerWidth)
    }
    read()
    const id = window.setInterval(read, 200)
    window.addEventListener('resize', read)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('resize', read)
    }
  }, [mobile])

  const g = geo ?? { left: 0, top: 0, contentLeft: 0, contentWidth: vw, defaultWidth: 560 }
  const maxW = Math.max(MIN_W, g.contentWidth - KEEP_LEFT)
  const width = expanded ? g.contentWidth : Math.min(maxW, Math.max(MIN_W, userW ?? g.defaultWidth))
  const canResize = !mobile && vw >= 1024 && !expanded

  // Toolbar/thẻ số chừa chỗ bên phải để không điều khiển nào bị panel che (R-137).
  useEffect(() => {
    if (mobile) return
    document.documentElement.style.setProperty('--panel-pad', `${Math.round(width)}px`)
    return () => {
      document.documentElement.style.removeProperty('--panel-pad')
    }
  }, [mobile, width])

  const startDrag = (e: React.MouseEvent) => {
    e.preventDefault()
    dragging.current = true
    const clamp = (x: number) => Math.min(maxW, Math.max(MIN_W, window.innerWidth - x))
    const onMove = (ev: MouseEvent) => setUserW(clamp(ev.clientX))
    const onUp = (ev: MouseEvent) => {
      dragging.current = false
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
      writeSession(WIDTH_KEY, String(Math.round(clamp(ev.clientX))))
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }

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
    <aside
      aria-label={label}
      data-panel
      style={{ top: g.top, width, right: 0, bottom: 0 }}
      className="fixed z-30 flex flex-col border-l border-t border-slate-300 bg-white shadow-2xl"
    >
      {canResize && (
        <div
          data-panel-handle
          role="separator"
          aria-orientation="vertical"
          aria-label="Kéo để đổi độ rộng panel"
          title="Kéo để đổi độ rộng, nhấp đúp để về mặc định"
          onMouseDown={startDrag}
          onDoubleClick={() => {
            setUserW(null)
            writeSession(WIDTH_KEY, '')
          }}
          className="absolute -left-1 top-0 z-10 h-full w-2 cursor-col-resize hover:bg-indigo-300/60"
        />
      )}
      {children}
    </aside>
  )
}
