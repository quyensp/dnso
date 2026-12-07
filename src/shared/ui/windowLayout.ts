import { useSyncExternalStore } from 'react'
import type { Rect } from './FloatingWindow'

/**
 * Ghép cặp panel việc (R-137) và khung chat đang hoạt động (R-119): khi cùng hiện, chat luôn nằm bên phải
 * (sát trái cột nút chat nổi, cao bằng panel, rộng 380px, màn hẹp 328px), panel giữ nguyên cỡ, dời sang trái cách chat 12px (YK-073). Kéo/co giãn một trong hai
 * thì tách rời; mở chat khác, bấm Mở rộng hoặc lần sau cùng hiện thì ghép lại (YK-071).
 */
interface LayoutState {
  panelBase: Rect | null
  chatCount: number
  /** Số bong bóng chat đang chờ (xếp trong cột nút chat nổi, không ảnh hưởng hình học panel/chat). */
  bubbles: number
  detached: boolean
}

let state: LayoutState = { panelBase: null, chatCount: 0, bubbles: 0, detached: false }
const listeners = new Set<() => void>()

const sameRect = (a: Rect | null, b: Rect | null) => (a === b) || (!!a && !!b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h)

function set(next: Partial<LayoutState>) {
  const merged = { ...state, ...next }
  if (!(merged.panelBase && merged.chatCount > 0)) merged.detached = false
  if (merged.chatCount === state.chatCount && merged.bubbles === state.bubbles && merged.detached === state.detached && sameRect(merged.panelBase, state.panelBase)) return
  state = merged
  listeners.forEach((l) => l())
}

export const setPanelBase = (r: Rect | null) => set({ panelBase: r })
export const setChatCount = (n: number) => set({ chatCount: n })
export const setBubbleCount = (n: number) => set({ bubbles: n })
export const markDetached = () => set({ detached: true })
/** YK-071: ghép lại (mở chat khác, hoặc bấm Mở rộng panel). */
export const redock = () => set({ detached: false })

export function useWindowLayout(): LayoutState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
  )
}

export const isPaired = (s: LayoutState) => !!s.panelBase && s.chatCount > 0 && !s.detached

export const PAIR_CHAT_W = 380
export const PAIR_CHAT_W_MIN = 328
export const PAIR_GAP = 12
export const PAIR_EDGE = 16

/**
 * YK-047: nút chat nổi tròn 52px ở góc dưới–phải (cách mép 16px) giữ riêng một cột bên phải.
 * Mọi cửa sổ nổi mặc định (khung chat, panel việc, ghép cặp) kết thúc trước cột này: mép phải = vw − RIGHT_RESERVE.
 * Bong bóng chat thu nhỏ xếp trong cùng cột, ngay trên nút (kiểu Messenger).
 */
export const LAUNCHER_SIZE = 52
export const LAUNCHER_EDGE = 16
export const RIGHT_RESERVE = LAUNCHER_EDGE + LAUNCHER_SIZE + PAIR_GAP

/** Hình học khi ghép cặp: chat bên phải (trái cột nút chat), panel giữ nguyên bề rộng và dời trái; màn quá hẹp mới co (tối thiểu 480). Không bao giờ chồng chat (YK-073). */
export function pairedRects(base: Rect, vw: number, minPanelW = 480): { panel: Rect; chat: Rect } {
  // Chat rộng 380 nếu panel không phải lấn lên thanh bên, không thì 328.
  const mainLeft = document.querySelector('main')?.getBoundingClientRect().left ?? 0
  const chatW = vw - RIGHT_RESERVE - PAIR_CHAT_W - PAIR_GAP - base.w >= mainLeft ? PAIR_CHAT_W : PAIR_CHAT_W_MIN
  const chat: Rect = { x: vw - RIGHT_RESERVE - chatW, y: base.y, w: chatW, h: base.h }
  const right = chat.x - PAIR_GAP
  const w = Math.max(minPanelW, Math.min(base.w, right - PAIR_EDGE))
  const x = Math.min(base.x, right - w)
  return { panel: { x, y: base.y, w, h: base.h }, chat }
}
