import { ChevronRight, MoreHorizontal } from 'lucide-react'
import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export interface MenuItem {
  label: string
  icon?: ReactNode
  onClick?: () => void
  danger?: boolean
  disabled?: boolean
  /** Mục con (hiện ngay bên dưới khi bấm, vd "Đổi vai trò ▸"). */
  sub?: MenuItem[]
}

function Popup({ x, y, items, onClose }: { x: number; y: number; items: MenuItem[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [openSub, setOpenSub] = useState<string | null>(null)
  const [pos, setPos] = useState({ x, y })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    setPos({
      x: Math.max(8, Math.min(x, window.innerWidth - r.width - 8)),
      y: Math.max(8, Math.min(y, window.innerHeight - r.height - 8)),
    })
  }, [x, y, openSub])

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey, true)
    window.addEventListener('blur', onClose)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey, true)
      window.removeEventListener('blur', onClose)
    }
  }, [onClose])

  const row = (it: MenuItem, nested: boolean) => (
    <li key={it.label} role="none">
      <button
        type="button"
        role="menuitem"
        disabled={it.disabled}
        onClick={() => {
          if (it.sub) {
            setOpenSub(openSub === it.label ? null : it.label)
            return
          }
          onClose()
          it.onClick?.()
        }}
        className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-100 disabled:text-slate-400 disabled:hover:bg-transparent ${nested ? 'pl-8' : ''} ${it.danger ? 'text-red-700' : 'text-slate-800'}`}
      >
        {it.icon}
        <span className="flex-1">{it.label}</span>
        {it.sub && <ChevronRight size={14} className={openSub === it.label ? 'rotate-90' : ''} />}
      </button>
      {it.sub && openSub === it.label && <ul role="menu">{it.sub.map((s) => row(s, true))}</ul>}
    </li>
  )

  return createPortal(
    <div
      ref={ref}
      style={{ left: pos.x, top: pos.y }}
      className="fixed z-[80] min-w-[12rem] max-w-[calc(100vw-1rem)] rounded-lg border border-slate-200 bg-white py-1 shadow-xl"
      onContextMenu={(e) => e.preventDefault()}
    >
      <ul role="menu" aria-label="Menu thao tác">{items.map((i) => row(i, false))}</ul>
    </div>,
    document.body,
  )
}

/** R-101: menu thao tác dùng chung. Gắn `onContextMenu` vào đối tượng, `MoreButton` mở cùng menu. */
export function useContextMenu(getItems: () => MenuItem[]) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)
  const close = () => setAt(null)
  return {
    /** Mở tại toạ độ (nhấn giữ trên cảm ứng). */
    openAt: (x: number, y: number) => setAt({ x, y }),
    onContextMenu: (e: ReactMouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setAt({ x: e.clientX, y: e.clientY })
    },
    openFromButton: (e: ReactMouseEvent<HTMLElement>) => {
      e.stopPropagation()
      const r = e.currentTarget.getBoundingClientRect()
      setAt({ x: r.left, y: r.bottom + 2 })
    },
    menu: at ? <Popup x={at.x} y={at.y} items={getItems()} onClose={close} /> : null,
  }
}

type Cm = ReturnType<typeof useContextMenu>

/** Nút "⋯": hiện khi rê chuột (đối tượng có class `group`), luôn hiện trên cảm ứng. */
export function MoreButton({ cm, label = 'Thao tác khác', alwaysVisible = false }: { cm: Cm; label?: string; alwaysVisible?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-haspopup="menu"
      onClick={cm.openFromButton}
      className={`inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded text-slate-500 hover:bg-slate-100 ${
        alwaysVisible ? '' : '[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:transition-opacity [@media(hover:hover)]:focus:opacity-100 [@media(hover:hover)]:group-hover:opacity-100'
      }`}
    >
      <MoreHorizontal size={16} />
    </button>
  )
}
