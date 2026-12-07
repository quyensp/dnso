import { useSyncExternalStore } from 'react'
import type { Rect } from './FloatingWindow'

/**
 * Ghép cặp panel việc (R-137) và khung chat đang hoạt động (R-119): khi cùng hiện, chat luôn nằm bên phải
 * (sát trái cột nút chat nổi, cao bằng panel, rộng 380px), panel dồn sang trái cách chat 12px. Kéo/co giãn một trong hai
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

/** Hình học khi ghép cặp: chat bên phải (trái cột nút chat), panel co lại (tối thiểu 480) hoặc dời trái, không bao giờ chồng chat. */
export function pairedRects(base: Rect, vw: number, minPanelW = 480): { panel: Rect; chat: Rect } {
  const chat: Rect = { x: vw - RIGHT_RESERVE - PAIR_CHAT_W, y: base.y, w: PAIR_CHAT_W, h: base.h }
  const right = chat.x - PAIR_GAP
  let w = Math.min(base.w, right - base.x)
  let x = base.x
  if (w < minPanelW) {
    w = minPanelW
    x = right - w
  }
  return { panel: { x, y: base.y, w, h: base.h }, chat }
}
