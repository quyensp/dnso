import { Maximize2, Minus, X } from 'lucide-react'
import { useEffect } from 'react'
import type { Conversation } from '../../mock/types'
import { useIsMobile } from '../../shared/useMediaQuery'
import { ConversationView } from './ConversationView'

/** Esc chỉ đóng lớp trên cùng: nhường cho modal/menu đang mở (chúng tự xử lý Esc). */
const hasHigherLayer = () => !!document.querySelector('[aria-modal="true"], [role="menu"], [role="listbox"]')

/**
 * R-119: khung chat nổi 400×560 góc phải dưới (mobile: sheet toàn màn). Dùng lại ConversationView,
 * không điều hướng; Thu nhỏ / Đóng / Mở rộng (→ /nhan-tin đúng hội thoại).
 */
export function FloatingChat({
  conv,
  minimized,
  onMinimize,
  onRestore,
  onClose,
  onExpand,
}: {
  conv: Conversation
  minimized: boolean
  onMinimize: () => void
  onRestore: () => void
  onClose: () => void
  onExpand: () => void
}) {
  const mobile = useIsMobile()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || hasHigherLayer()) return
      e.stopPropagation()
      onClose()
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [onClose])

  const btn = 'rounded p-1.5 text-slate-600 hover:bg-slate-100'

  if (minimized) {
    return (
      <div
        data-float-chat="min"
        className={`fixed right-4 z-[47] flex h-10 w-[min(400px,calc(100vw-2rem))] items-center gap-1 rounded-t-lg border border-slate-300 bg-white px-3 shadow-xl ${mobile ? 'bottom-16' : 'bottom-0'}`}
      >
        <button type="button" onClick={onRestore} aria-label="Mở lại khung chat" className="min-w-0 flex-1 truncate text-left text-sm font-semibold">
          {conv.name}
        </button>
        <button type="button" aria-label="Đóng khung chat" onClick={onClose} className={btn}><X size={16} /></button>
      </div>
    )
  }

  return (
    <section
      role="dialog"
      aria-label={`Chat: ${conv.name}`}
      data-float-chat="open"
      className={`fixed z-[47] flex flex-col overflow-hidden border border-slate-300 bg-white shadow-2xl ${
        mobile ? 'inset-x-0 bottom-14 top-24 rounded-t-xl' : 'bottom-4 right-4 h-[560px] w-[400px] rounded-xl'
      }`}
    >
      <ConversationView
        key={conv.id}
        conv={conv}
        actions={
          <span className="flex shrink-0 items-center">
            <button type="button" aria-label="Thu nhỏ" title="Thu nhỏ" onClick={onMinimize} className={btn}><Minus size={16} /></button>
            <button type="button" aria-label="Mở rộng" title="Mở rộng" onClick={onExpand} className={btn}><Maximize2 size={16} /></button>
            <button type="button" aria-label="Đóng khung chat" title="Đóng" onClick={onClose} className={btn}><X size={16} /></button>
          </span>
        }
      />
    </section>
  )
}
