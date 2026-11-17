import { useEffect, type ReactNode } from 'react'
import { useIsMobile } from '../useMediaQuery'

/**
 * Panel overlay (R-15): là anh em của danh sách, không bao giờ làm danh sách unmount.
 * Desktop: bám mép phải vùng nội dung, danh sách phía trái vẫn tương tác được.
 * Mobile: sheet gần toàn màn hình, bấm vùng tối để đóng.
 */
export function Drawer({
  expanded,
  onClose,
  children,
}: {
  expanded: boolean
  onClose: () => void
  children: ReactNode
}) {
  const mobile = useIsMobile()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  if (mobile) {
    return (
      <div className="fixed inset-0 z-40 bg-slate-900/40" onMouseDown={onClose}>
        <aside
          aria-label="Chi tiết công việc"
          className="absolute inset-x-0 bottom-0 top-24 flex flex-col rounded-t-xl bg-white shadow-xl"
          onMouseDown={(e) => e.stopPropagation()}
        >
          {children}
        </aside>
      </div>
    )
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-30">
      <aside
        aria-label="Chi tiết công việc"
        className={`pointer-events-auto absolute bottom-0 right-0 top-0 flex flex-col border-l border-slate-300 bg-white shadow-2xl ${
          expanded ? 'left-0 w-full' : 'w-[560px] max-w-full'
        }`}
      >
        {children}
      </aside>
    </div>
  )
}
