import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

/** Popover tối giản: bấm ngoài hoặc Esc để đóng. `children` nhận hàm đóng. */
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
  const [dx, setDx] = useState(0)

  // Giữ popover trong màn hình khi nút nằm sát mép (mobile, thanh công cụ xuống dòng).
  useLayoutEffect(() => {
    if (!open || !panel.current) return
    const r = panel.current.getBoundingClientRect()
    const shift = Math.max(0, 8 - (r.left - dx)) - Math.max(0, r.right - dx - (window.innerWidth - 8))
    if (Math.abs(shift - dx) > 0.5) setDx(shift)
  })
  useEffect(() => {
    if (!open) setDx(0)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node) && !(e.target as HTMLElement).closest?.('[data-dt-popup]')) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[data-dt-popup]')) {
        e.stopPropagation()
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  return (
    <div ref={ref} className="relative inline-block">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && (
        <div
          ref={panel}
          style={{ width, transform: dx ? `translateX(${dx}px)` : undefined }}
          className={`absolute top-full z-40 mt-1 max-w-[calc(100vw-2rem)] rounded-lg border border-slate-200 bg-white p-3 shadow-lg ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}
