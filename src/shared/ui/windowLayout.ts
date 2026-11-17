import { useSyncExternalStore } from 'react'
import type { Rect } from './FloatingWindow'

/**
 * Ghép cặp panel việc (R-137) và khung chat đang hoạt động (R-119): khi cùng hiện, chat luôn nằm bên phải
 * (cách mép phải 16px, cao bằng panel, rộng 380px), panel dồn sang trái cách chat 12px. Kéo/co giãn một trong hai
 * thì tách rời; lần sau cùng hiện lại thì ghép lại.
 */
interface LayoutState {
  panelBase: Rect | null
  chatCount: number
  /** Số bong bóng chat đang chờ; khi ghép cặp, chừa một cột bong bóng giữa panel và khung chat. */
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

/** Hình học khi ghép cặp: chat bên phải, panel co lại (tối thiểu 480) hoặc dời trái, không bao giờ chồng chat. */
export const BUBBLE_SLOT = 56

export function pairedRects(base: Rect, vw: number, minPanelW = 480, bubbles = 0): { panel: Rect; chat: Rect } {
  const chat: Rect = { x: vw - PAIR_EDGE - PAIR_CHAT_W, y: base.y, w: PAIR_CHAT_W, h: base.h }
  const right = chat.x - PAIR_GAP - (bubbles > 0 ? BUBBLE_SLOT : 0)
  let w = Math.min(base.w, right - base.x)
  let x = base.x
  if (w < minPanelW) {
    w = minPanelW
    x = right - w
  }
  return { panel: { x, y: base.y, w, h: base.h }, chat }
}
