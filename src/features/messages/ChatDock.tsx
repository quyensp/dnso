import { Maximize2, Minus, Users, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { personName } from '../../mock/directory'
import { useStore } from '../../mock/store'
import type { Conversation } from '../../mock/types'
import { Avatar } from '../../shared/ui/Avatar'
import { FloatingWindow, clampRect, useStoredRect, type Rect } from '../../shared/ui/FloatingWindow'
import { useIsMobile } from '../../shared/useMediaQuery'
import { splitDock, type DockAction, type DockState } from './dockState'
import { ConversationView } from './ConversationView'
import { FloatingChat } from './FloatingChat'

const NAV_SELECTOR = 'nav[aria-label="Điều hướng chính"]'
const WIN_W = 328
const WIN_H = 455
const GAP = 12
const EDGE = 16
const BUBBLE_COL = 56
const MIN_W = 300
const MIN_H = 360
const BAR_H = 48

function ConvAvatar({ conv, size }: { conv: Conversation; size: number }) {
  return conv.kind === 'NHOM' ? (
    <span style={{ width: size, height: size }} className="inline-flex shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600">
      <Users size={size * 0.5} />
    </span>
  ) : (
    <Avatar name={conv.name} id={conv.memberIds.find((m) => personName(m) === conv.name)} size={size} />
  )
}

/** Mép phải của sidebar (desktop): vị trí mặc định của khung chat nằm sau mép này + 16px. */
function useNavRight(): number {
  const [right, setRight] = useState(0)
  useEffect(() => {
    const read = () => {
      const el = document.querySelector(NAV_SELECTOR)
      const r = el ? Math.round(el.getBoundingClientRect().right) : 0
      setRight(r > 0 && r < window.innerWidth / 2 ? r : 0)
    }
    read()
    const id = window.setInterval(read, 250)
    window.addEventListener('resize', read)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('resize', read)
    }
  }, [])
  return right
}

/** Cửa sổ chat nổi (R-119): kéo, co giãn, thu nhỏ tại chỗ, nhấp đúp tiêu đề về ô mặc định. */
function ChatWindow({
  conv,
  slot,
  slotLeft,
  minimized,
  dispatch,
  onExpand,
}: {
  conv: Conversation
  slot: number
  slotLeft: number
  minimized: boolean
  dispatch: (a: DockAction) => void
  onExpand: (id: string) => void
}) {
  const [stored, save, reset] = useStoredRect(`sp007.win.chat.${conv.id}`)
  const vh = window.innerHeight
  const h = Math.min(WIN_H, vh - 80)
  const def: Rect = { x: slotLeft + slot * (WIN_W + GAP), y: vh - EDGE - h, w: WIN_W, h }
  const base = stored ? clampRect(stored, MIN_W, MIN_H) : def
  // Thu nhỏ tại chỗ: giữ đáy cửa sổ, chỉ còn thanh tiêu đề 48px.
  const shown: Rect = minimized ? clampRect({ x: base.x, y: base.y + base.h - BAR_H, w: base.w, h: BAR_H }, MIN_W, BAR_H) : base
  const btn = 'rounded p-1.5 text-slate-600 hover:bg-slate-200'

  const header = (
    <div data-drag-handle className="flex h-12 shrink-0 cursor-grab items-center gap-2 border-b border-slate-200 bg-slate-50 px-2 active:cursor-grabbing">
      <button
        type="button"
        aria-label={minimized ? `Mở lại chat ${conv.name}` : `Chat ${conv.name}`}
        onClick={() => minimized && dispatch({ type: 'RESTORE', id: conv.id })}
        className="flex min-w-0 flex-1 items-center gap-2 text-left"
      >
        <ConvAvatar conv={conv} size={30} />
        <span className="truncate text-sm font-semibold">{conv.name}</span>
        {conv.unread > 0 && <span data-unread-dot aria-label="Chưa đọc" className="h-2.5 w-2.5 shrink-0 rounded-full bg-indigo-600" />}
      </button>
      <button type="button" data-no-drag aria-label={minimized ? 'Mở lại' : 'Thu nhỏ'} title="Thu nhỏ" onClick={() => dispatch({ type: minimized ? 'RESTORE' : 'MINIMISE', id: conv.id })} className={btn}>
        <Minus size={16} />
      </button>
      <button type="button" aria-label="Mở rộng" title="Mở rộng" onClick={() => onExpand(conv.id)} data-no-drag className={btn}>
        <Maximize2 size={16} />
      </button>
      <button type="button" aria-label="Đóng khung chat" title="Đóng" onClick={() => dispatch({ type: 'CLOSE', id: conv.id })} data-no-drag className={btn}>
        <X size={16} />
      </button>
    </div>
  )

  return (
    <FloatingWindow
      id={`chat:${conv.id}`}
      label={`Chat: ${conv.name}`}
      rect={shown}
      minW={MIN_W}
      minH={minimized ? BAR_H : MIN_H}
      resizable={!minimized}
      onChange={(r) => save(minimized ? { ...base, x: r.x, y: r.y - (base.h - BAR_H) } : r)}
      onReset={reset}
      dataAttrs={{ 'data-chat-win': conv.id, ...(minimized ? { 'data-min': 'true' } : {}) }}
      // Esc chỉ đóng khung đang có tiêu điểm; modal/menu mở trên cùng tự bắt Esc trước ở pha capture.
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !e.defaultPrevented) {
          e.stopPropagation()
          dispatch({ type: 'CLOSE', id: conv.id })
        }
      }}
      className="overflow-hidden"
    >
      <div className={minimized ? 'flex min-h-0 flex-1 flex-col [&>div>*:not(:first-child)]:hidden' : 'flex min-h-0 flex-1 flex-col'}>
        <ConversationView conv={conv} header={header} />
      </div>
    </FloatingWindow>
  )
}

/**
 * R-119: các cửa sổ chat nổi. Mặc định dưới–trái vùng nội dung (sau sidebar + 16px, đáy cách 16px), khung thứ 2, 3 xếp
 * tiếp sang phải cách 12px; khung thứ 4 đẩy khung cũ nhất thành bong bóng avatar ở góc dưới–trái.
 * Mobile: một sheet toàn màn.
 */
export function ChatDock({ dock, dispatch, onExpand }: { dock: DockState; dispatch: (a: DockAction) => void; onExpand: (id: string) => void }) {
  const { conversations } = useStore()
  const mobile = useIsMobile()
  const navRight = useNavRight()
  const byId = useMemo(() => new Map(conversations.map((c) => [c.id, c])), [conversations])
  const chats = dock.chats.filter((id) => byId.has(id))
  const { windows, bubbles } = splitDock(chats, mobile ? 1 : 3)
  const anyOpen = windows.some((id) => !dock.min.includes(id))

  // Toast mobile tránh sheet chat; desktop toast nằm trên cửa sổ nổi nhờ z-index.
  useEffect(() => {
    document.body.dataset.float = chats.length === 0 || !mobile ? '' : anyOpen ? 'open-m' : 'min-m'
    return () => {
      document.body.dataset.float = ''
    }
  }, [chats.length, mobile, anyOpen])

  if (chats.length === 0) return null

  if (mobile) {
    const conv = byId.get(chats[chats.length - 1])!
    return (
      <FloatingChat
        conv={conv}
        minimized={dock.min.includes(conv.id)}
        onMinimize={() => dispatch({ type: 'MINIMISE', id: conv.id })}
        onRestore={() => dispatch({ type: 'RESTORE', id: conv.id })}
        onClose={() => dispatch({ type: 'CLOSE', id: conv.id })}
        onExpand={() => onExpand(conv.id)}
      />
    )
  }

  const left = navRight + EDGE
  const slotLeft = left + (bubbles.length > 0 ? BUBBLE_COL : 0)
  const shownBubbles = bubbles.length > 3 ? bubbles.slice(-2) : bubbles

  return (
    <>
      {windows.map((id, i) => (
        <ChatWindow key={id} conv={byId.get(id)!} slot={i} slotLeft={slotLeft} minimized={dock.min.includes(id)} dispatch={dispatch} onExpand={onExpand} />
      ))}
      {bubbles.length > 0 && (
        <div data-chat-bubbles className="fixed z-[44] flex flex-col-reverse items-center gap-2" style={{ left, bottom: EDGE }}>
          {shownBubbles.map((id) => {
            const conv = byId.get(id)!
            return (
              <button key={id} type="button" data-chat-bubble={id} title={conv.name} aria-label={`Mở lại chat ${conv.name}`} onClick={() => dispatch({ type: 'RESTORE', id })} className="relative rounded-full shadow-lg ring-2 ring-white">
                <ConvAvatar conv={conv} size={44} />
                {conv.unread > 0 && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-indigo-600 ring-2 ring-white" />}
              </button>
            )
          })}
          {bubbles.length > 3 && (
            <button
              type="button"
              data-chat-bubble="more"
              aria-label={`Còn ${bubbles.length - 2} hội thoại khác, mở lại cái cũ nhất`}
              onClick={() => dispatch({ type: 'RESTORE', id: bubbles[0] })}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-slate-700 text-sm font-semibold text-white shadow-lg ring-2 ring-white"
            >
              +{bubbles.length - 2}
            </button>
          )}
        </div>
      )}
    </>
  )
}
