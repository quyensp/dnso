import { Pin, Search, Users, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { personName } from '../../mock/directory'
import { useStore } from '../../mock/store'
import type { Conversation } from '../../mock/types'
import { Avatar } from '../../shared/ui/Avatar'
import { useIsMobile } from '../../shared/useMediaQuery'
import { conversationRows, rowTime } from './conversations'
import { ConvMenuLi } from './ConvMenuLi'

/** Tổng số tin chưa đọc của mọi hội thoại (chấm trên nút Tin nhắn). */
export function useUnreadMessageCount(): number {
  const { conversations } = useStore()
  return conversations.reduce((n, c) => n + c.unread, 0)
}

/** R-119: panel 380px neo dưới nút Tin nhắn: tìm, 8 hội thoại gần nhất (R-110), "Mở trang Nhắn tin". */
export function MessagePopover({
  onClose,
  onPick,
  onOpenPage,
  placement = 'below',
}: {
  onClose: () => void
  onPick: (c: Conversation) => void
  onOpenPage: () => void
  /** 'above': neo phía trên nút chat nổi góc dưới–phải (YK-047). */
  placement?: 'below' | 'above'
}) {
  const { conversations, messages } = useStore()
  const mobile = useIsMobile()
  const [q, setQ] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const rows = useMemo(() => conversationRows(conversations, messages, 'tat-ca', q).slice(0, 8), [conversations, messages, q])

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const el = ref.current
      const t = e.target as HTMLElement
      if (el && !el.contains(t) && !t.closest?.('[data-msg-btn], [data-chat-launcher]')) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[aria-modal="true"], [role="menu"]')) {
        e.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [onClose])

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Tin nhắn"
      className={
        mobile
          ? 'fixed inset-x-0 bottom-0 top-24 z-[46] flex flex-col rounded-t-xl border border-slate-200 bg-white shadow-2xl'
          : placement === 'above'
            ? 'absolute bottom-full right-0 z-[46] mb-3 flex max-h-[min(70vh,calc(100dvh-10rem))] w-[380px] flex-col rounded-lg border border-slate-200 bg-white shadow-xl'
            : 'absolute right-0 top-full z-[46] mt-1 flex max-h-[70vh] w-[380px] flex-col rounded-lg border border-slate-200 bg-white shadow-xl'
      }
    >
      <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2">
        <h2 className="mr-auto text-base font-semibold">Tin nhắn</h2>
        {mobile && (
          <button type="button" aria-label="Đóng danh sách tin nhắn" onClick={onClose} className="rounded p-1.5 text-slate-600 hover:bg-slate-100">
            <X size={18} />
          </button>
        )}
      </div>
      <div className="relative px-3 pt-2">
        <Search size={16} className="absolute left-5 top-4.5 text-slate-400" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm hội thoại" aria-label="Tìm trong tin nhắn" className="h-9 w-full rounded-md border border-slate-300 pl-8 pr-2 text-sm" />
      </div>
      <ul aria-label="Hội thoại gần nhất" className="min-h-0 flex-1 overflow-y-auto py-1">
        {rows.length === 0 && <li className="p-4 text-center text-sm text-slate-500">Không có hội thoại</li>}
        {rows.map(({ conv, last }) => (
          <ConvMenuLi key={conv.id} conv={conv} onOpen={() => onPick(conv)}>
            <button type="button" data-pop-conv={conv.id} onClick={() => onPick(conv)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-slate-50">
              {conv.kind === 'NHOM' ? (
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600"><Users size={18} /></span>
              ) : (
                <Avatar name={conv.name} id={conv.memberIds.find((m) => personName(m) === conv.name)} size={36} />
              )}
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1">
                  {conv.pinned && <Pin size={12} className="shrink-0 text-indigo-600" />}
                  <span className={`truncate text-sm ${conv.unread ? 'font-bold' : 'font-medium'}`}>{conv.name}</span>
                  <span className="ml-auto shrink-0 text-xs text-slate-400">{last ? rowTime(last.at) : ''}</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="truncate text-xs text-slate-500">{last ? `${personName(last.authorId)}: ${last.recalled ? 'Tin đã được thu hồi' : last.text}` : 'Chưa có tin'}</span>
                  {conv.unread > 0 && <span className="ml-auto shrink-0 rounded-full bg-indigo-600 px-1.5 text-xs font-semibold text-white">{conv.unread}</span>}
                </span>
              </span>
            </button>
          </ConvMenuLi>
        ))}
      </ul>
      <div className="border-t border-slate-200 px-3 py-2 text-right">
        <button type="button" onClick={onOpenPage} className="text-sm font-medium text-indigo-700 hover:underline">Mở trang Nhắn tin</button>
      </div>
    </div>
  )
}
