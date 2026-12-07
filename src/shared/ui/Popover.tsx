import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/**
 * Popover tối giản: bấm ngoài hoặc Esc để đóng. `children` nhận hàm đóng.
 * Hộp nổi được portal ra body và định vị `fixed` theo nút, nên không bị cắt bởi thanh công cụ cuộn ngang
 * và luôn nằm gọn trong màn hình.
 */
export function Popover({
  trigger,
  children,
  align = 'left',
  width = 288,
}: {
  trigger: (props: { open: boolean; toggle: () => void }) => ReactNode
  children: (close: () => void) => ReactNode
  align?: 'left' | 'right'
  width?: number
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number; max: number } | null>(null)

  const place = () => {
    const r = ref.current?.getBoundingClientRect()
    if (!r) return
    const w = Math.min(width, window.innerWidth - 16)
    let left = align === 'right' ? r.right - w : r.left
    left = Math.max(8, Math.min(left, window.innerWidth - w - 8))
    // Thiếu chỗ bên dưới thì mở lên trên.
    const below = window.innerHeight - r.bottom - 12
    const above = r.top - 12
    setPos(below < 300 && above > below ? { left, bottom: window.innerHeight - r.top + 4, max: above } : { left, top: r.bottom + 4, max: below })
  }

  useLayoutEffect(() => {
    if (open) place()
    else setPos(null)
    // eslint-disable-next-line
  }, [open])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      const t = e.target as HTMLElement
      if (ref.current?.contains(t) || panel.current?.contains(t) || t.closest?.('[data-dt-popup]')) return
      setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[data-dt-popup]')) {
        e.stopPropagation()
        setOpen(false)
      }
    }
    window.addEventListener('resize', place)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('resize', place)
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey, true)
    }
    // eslint-disable-next-line
  }, [open])

  return (
    <div ref={ref} className="relative inline-block">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open &&
        pos &&
        createPortal(
          <div
            ref={panel}
            data-popover-panel
            style={{ width: Math.min(width, window.innerWidth - 16), left: pos.left, top: pos.top, bottom: pos.bottom, maxHeight: pos.max }}
            className="fixed z-[70] overflow-y-auto rounded-lg border border-slate-200 bg-white p-3 shadow-lg"
          >
            {children(() => setOpen(false))}
          </div>,
          document.body,
        )}
    </div>
  )
}
