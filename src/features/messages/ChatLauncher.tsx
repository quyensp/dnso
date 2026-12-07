import { MessageCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { LAUNCHER_EDGE, LAUNCHER_SIZE } from '../../shared/ui/windowLayout'

/**
 * YK-047: nút chat nổi tròn góc dưới–phải (kiểu Bitrix24 / Messenger), số tin chưa đọc trên nút.
 * Bấm mở cùng danh sách hội thoại nhanh như nút "Tin nhắn" trên thanh trên, neo phía trên nút.
 * Desktop: cố định phải 16 / đáy 16, giữ riêng cột bên phải (windowLayout.RIGHT_RESERVE).
 * Mobile: nằm trên thanh điều hướng dưới (hoặc trên thanh chat thu nhỏ).
 */
export function ChatLauncher({
  count,
  open,
  onToggle,
  bottom = LAUNCHER_EDGE,
  children,
}: {
  count: number
  open: boolean
  onToggle: () => void
  /** Khoảng cách tới đáy màn hình (px). */
  bottom?: number
  /** Danh sách hội thoại khi đang mở (desktop). */
  children?: ReactNode
}) {
  return (
    <div data-chat-launcher-wrap className="fixed z-[46]" style={{ right: LAUNCHER_EDGE, bottom }}>
      <button
        type="button"
        data-chat-launcher
        aria-label={count > 0 ? `Mở tin nhắn, ${count} tin chưa đọc` : 'Mở tin nhắn'}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Tin nhắn"
        onClick={onToggle}
        style={{ width: LAUNCHER_SIZE, height: LAUNCHER_SIZE }}
        className="relative inline-flex items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg ring-1 ring-black/5 hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
      >
        <MessageCircle size={26} />
        {count > 0 && (
          <span data-launcher-count className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white ring-2 ring-white">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>
      {children}
    </div>
  )
}
