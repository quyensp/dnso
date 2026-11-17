import { Maximize2, Minus, Users, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { personName } from '../../mock/directory'
import { useStore } from '../../mock/store'
import type { Conversation } from '../../mock/types'
import { Avatar } from '../../shared/ui/Avatar'
import { useIsMobile } from '../../shared/useMediaQuery'
import { BUBBLE_COL_W, WINDOW_GAP, WINDOW_W, splitDock, windowCapacity, type DockAction, type DockState } from './dockState'
import { ConversationView } from './ConversationView'
import { FloatingChat } from './FloatingChat'

const EDGE = 12
const PANEL_SELECTOR = 'aside[aria-label="Chi tiết công việc"]'
const NAV_SELECTOR = 'nav[aria-label="Điều hướng chính"]'

function ConvAvatar({ conv, size }: { conv: Conversation; size: number }) {
  return conv.kind === 'NHOM' ? (
    <span style={{ width: size, height: size }} className="inline-flex shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600">
      <Users size={size * 0.5} />
    </span>
  ) : (
    <Avatar name={conv.name} id={conv.memberIds.find((m) => personName(m) === conv.name)} size={size} />
  )
}

/** Mép trái của panel 002 (nếu đang mở trên desktop), để khung chat luôn nằm bên trái panel (R-119). */
/** Mép phải của sidebar (desktop): dock không được lấn vào sidebar. */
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

function usePanelLeft(): number | null {
  const [left, setLeft] = useState<number | null>(null)
  useEffect(() => {
    const read = () => {
      const el = document.querySelector(PANEL_SELECTOR)
      setLeft(el ? Math.round(el.getBoundingClientRect().left) : null)
    }
    read()
    const id = window.setInterval(read, 150)
    window.addEventListener('resize', read)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('resize', read)
    }
  }, [])
  return left
}

/**
 * R-119: các khung chat đóng dưới đáy như Facebook, tối đa 3 khung cạnh nhau (mới nhất bên phải),
 * hội thoại cũ hơn thu thành bong bóng ở mép phải. Khi panel 002 mở, mép phải của dock trùng mép trái
 * của panel nên không đè lên panel. Mobile: một sheet toàn màn, không dock.
 */
export function ChatDock({ dock, dispatch, onExpand }: { dock: DockState; dispatch: (a: DockAction) => void; onExpand: (id: string) => void }) {
  const { conversations } = useStore()
  const mobile = useIsMobile()
  const panelLeft = usePanelLeft()
  const navRight = useNavRight()
  const [vw, setVw] = useState(window.innerWidth)
  const [vh, setVh] = useState(window.innerHeight)
  useEffect(() => {
    const on = () => {
      setVw(window.innerWidth)
      setVh(window.innerHeight)
    }
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])

  const byId = useMemo(() => new Map(conversations.map((c) => [c.id, c])), [conversations])
  const chats = dock.chats.filter((id) => byId.has(id))

  const rightEdge = panelLeft ?? vw
  const avail = rightEdge - navRight - EDGE * 2
  const cap = mobile ? 1 : windowCapacity(avail, chats.length)
  const { windows, bubbles } = splitDock(chats, cap)
  const anyOpen = windows.some((id) => !dock.min.includes(id))

  // Toast tránh dock: dock sát mép phải màn hình thì nâng toast lên; panel mở thì dock đã lệch trái.
  useEffect(() => {
    const atEdge = !mobile && panelLeft === null
    document.body.dataset.float = chats.length === 0 ? '' : mobile ? (anyOpen ? 'open-m' : 'min-m') : atEdge ? (anyOpen ? 'open' : 'min') : ''
    return () => {
      document.body.dataset.float = ''
    }
  }, [chats.length, mobile, anyOpen, panelLeft])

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

  const winH = Math.max(320, Math.min(455, vh - 270))
  const btn = 'rounded p-1.5 text-slate-600 hover:bg-slate-200'

  return (
    <div data-chat-dock className="pointer-events-none fixed bottom-0 z-[47] flex items-end gap-2" style={{ right: vw - rightEdge + EDGE }}>
      {windows.map((id) => {
        const conv = byId.get(id)!
        const min = dock.min.includes(id)
        const header = (
          <div className="flex h-12 shrink-0 items-center gap-2 border-b border-slate-200 bg-slate-50 px-2">
            <button
              type="button"
              aria-label={min ? `Mở lại chat ${conv.name}` : `Chat ${conv.name}`}
              onClick={() => min && dispatch({ type: 'RESTORE', id })}
              className="flex min-w-0 flex-1 items-center gap-2 text-left"
            >
              <ConvAvatar conv={conv} size={30} />
              <span className="truncate text-sm font-semibold">{conv.name}</span>
              {conv.unread > 0 && <span data-unread-dot aria-label="Chưa đọc" className="h-2.5 w-2.5 shrink-0 rounded-full bg-indigo-600" />}
            </button>
            <button type="button" aria-label={min ? 'Mở lại' : 'Thu nhỏ'} title="Thu nhỏ" onClick={() => dispatch({ type: min ? 'RESTORE' : 'MINIMISE', id })} className={btn}>
              <Minus size={16} />
            </button>
            <button type="button" aria-label="Mở rộng" title="Mở rộng" onClick={() => onExpand(id)} className={btn}>
              <Maximize2 size={16} />
            </button>
            <button type="button" aria-label="Đóng khung chat" title="Đóng" onClick={() => dispatch({ type: 'CLOSE', id })} className={btn}>
              <X size={16} />
            </button>
          </div>
        )
        return (
          <section
            key={id}
            data-chat-win={id}
            data-min={min ? 'true' : undefined}
            aria-label={`Chat: ${conv.name}`}
            style={{ width: WINDOW_W, height: min ? 48 : winH }}
            // Esc chỉ đóng khung đang có tiêu điểm; modal/menu mở trên cùng tự bắt Esc trước ở pha capture.
            onKeyDown={(e) => {
              if (e.key === 'Escape' && !e.defaultPrevented) {
                e.stopPropagation()
                dispatch({ type: 'CLOSE', id })
              }
            }}
            className="pointer-events-auto flex flex-col overflow-hidden rounded-t-xl border border-b-0 border-slate-300 bg-white shadow-2xl"
          >
            <div className={min ? 'flex min-h-0 flex-1 flex-col [&>div>*:not(:first-child)]:hidden' : 'flex min-h-0 flex-1 flex-col'}>
              <ConversationView conv={conv} header={header} />
            </div>
          </section>
        )
      })}
      {bubbles.length > 0 && (
        <div className="pointer-events-auto flex flex-col-reverse items-center gap-2 pb-2" style={{ width: BUBBLE_COL_W - WINDOW_GAP }}>
          {(bubbles.length > 3 ? bubbles.slice(-2) : bubbles).map((id) => {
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
    </div>
  )
}
