import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { readSession, writeSession } from '../useSessionState'
import { focusWindow, forgetWindow, useWindowZ } from './windowOrder'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

const BAR_KEEP = 48

/** Đáy thanh trên cùng: cửa sổ nổi không được kéo lên dưới thanh này. */
const topLimit = () => document.querySelector('header')?.getBoundingClientRect().bottom ?? 0

/** Giữ ≥ 48px thanh tiêu đề trong màn hình (R-119, R-137). */
export function clampRect(r: Rect, minW: number, minH: number): Rect {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const w = Math.max(minW, Math.min(r.w, vw))
  const h = Math.max(minH, Math.min(r.h, vh - topLimit()))
  const x = Math.min(vw - BAR_KEEP, Math.max(BAR_KEEP - w, r.x))
  const y = Math.min(vh - BAR_KEEP, Math.max(topLimit(), r.y))
  return { x, y, w, h }
}

const parse = (s: string | null): Rect | null => {
  if (!s) return null
  try {
    const v = JSON.parse(s)
    return typeof v.x === 'number' && typeof v.y === 'number' && typeof v.w === 'number' && typeof v.h === 'number' ? v : null
  } catch {
    return null
  }
}

/** Vị trí và kích thước do người dùng đặt, nhớ trong phiên; null = dùng mặc định. */
export function useStoredRect(key: string): [Rect | null, (r: Rect) => void, () => void] {
  const [rect, setRect] = useState<Rect | null>(() => parse(readSession(key)))
  const save = useCallback(
    (r: Rect) => {
      setRect(r)
      writeSession(key, JSON.stringify(r))
    },
    [key],
  )
  const reset = useCallback(() => {
    setRect(null)
    writeSession(key, '')
  }, [key])
  return [rect, save, reset]
}

type Edge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'
const CURSORS: Record<Edge, string> = { n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', ne: 'nesw-resize', sw: 'nesw-resize', nw: 'nwse-resize', se: 'nwse-resize' }
const HANDLE_CLASS: Record<Edge, string> = {
  n: 'left-2 right-2 -top-1 h-2',
  s: 'left-2 right-2 -bottom-1 h-2',
  e: 'top-2 bottom-2 -right-1 w-2',
  w: 'top-2 bottom-2 -left-1 w-2',
  ne: '-right-1 -top-1 h-3 w-3',
  nw: '-left-1 -top-1 h-3 w-3',
  se: '-right-1 -bottom-1 h-3 w-3',
  sw: '-left-1 -bottom-1 h-3 w-3',
}

/**
 * Cửa sổ nổi dùng chung (panel việc R-137, khung chat R-119): kéo bằng vùng có `data-drag-handle`,
 * co giãn 4 cạnh + 4 góc, nhấp đúp thanh tiêu đề = về mặc định, bấm vào là nổi lên trên cùng.
 * `rect` là hình học đang hiển thị; `onChange` nhận hình học mới (đã kẹp trong màn hình).
 */
export function FloatingWindow({
  id,
  rect,
  onChange,
  onReset,
  minW,
  minH,
  resizable = true,
  as: Tag = 'section',
  role: roleProp,
  label,
  className = '',
  dataAttrs,
  onKeyDown,
  children,
}: {
  id: string
  rect: Rect
  onChange: (r: Rect) => void
  onReset: () => void
  minW: number
  minH: number
  resizable?: boolean
  as?: 'section' | 'aside'
  /** undefined = dialog; null = không đặt role. */
  role?: string | null
  label: string
  className?: string
  dataAttrs?: Record<string, string>
  onKeyDown?: (e: ReactKeyboardEvent<HTMLElement>) => void
  children: ReactNode
}) {
  const role = roleProp === undefined ? 'dialog' : (roleProp ?? undefined)
  const z = useWindowZ(id)
  const live = useRef(rect)
  live.current = rect

  useEffect(() => {
    focusWindow(id)
    return () => forgetWindow(id)
  }, [id])

  const startDrag = (e: React.MouseEvent) => {
    const t = e.target as HTMLElement
    if (!t.closest('[data-drag-handle]') || t.closest('[data-no-drag], input, select, textarea, a')) return
    e.preventDefault()
    const sx = e.clientX
    const sy = e.clientY
    const start = live.current
    let moved = false
    const move = (ev: MouseEvent) => {
      // Rung tay khi bấm thanh tiêu đề không tính là kéo.
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return
      moved = true
      onChange(clampRect({ ...start, x: start.x + ev.clientX - sx, y: start.y + ev.clientY - sy }, minW, minH))
    }
    const up = () => {
      document.removeEventListener('mousemove', move)
      document.removeEventListener('mouseup', up)
    }
    document.addEventListener('mousemove', move)
    document.addEventListener('mouseup', up)
  }

  const startResize = (edge: Edge) => (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    focusWindow(id)
    const sx = e.clientX
    const sy = e.clientY
    const s = live.current
    const move = (ev: MouseEvent) => {
      const dx = ev.clientX - sx
      const dy = ev.clientY - sy
      let { x, y, w, h } = s
      if (edge.includes('e')) w = Math.max(minW, s.w + dx)
      if (edge.includes('s')) h = Math.max(minH, s.h + dy)
      if (edge.includes('w')) {
        w = Math.max(minW, s.w - dx)
        x = s.x + (s.w - w)
      }
      if (edge.includes('n')) {
        h = Math.max(minH, s.h - dy)
        y = s.y + (s.h - h)
      }
      onChange(clampRect({ x, y, w, h }, minW, minH))
    }
    const up = () => {
      document.removeEventListener('mousemove', move)
      document.removeEventListener('mouseup', up)
    }
    document.addEventListener('mousemove', move)
    document.addEventListener('mouseup', up)
  }

  return (
    <Tag
      role={role}
      aria-label={label}
      {...dataAttrs}
      data-floating
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, zIndex: z }}
      className={`fixed flex flex-col rounded-xl border border-slate-300 bg-white shadow-2xl ${className}`}
      onMouseDownCapture={() => focusWindow(id)}
      onMouseDown={startDrag}
      onDoubleClick={(e) => {
        const t = e.target as HTMLElement
        if (t.closest('[data-drag-handle]') && !t.closest('[data-no-drag], input, select, textarea, a')) onReset()
      }}
      onKeyDown={onKeyDown}
    >
      {resizable &&
        (Object.keys(HANDLE_CLASS) as Edge[]).map((edge) => (
          <div key={edge} data-resize={edge} onMouseDown={startResize(edge)} style={{ cursor: CURSORS[edge] }} className={`absolute z-20 ${HANDLE_CLASS[edge]}`} />
        ))}
      {children}
    </Tag>
  )
}
