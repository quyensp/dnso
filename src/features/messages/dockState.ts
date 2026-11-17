/** Trạng thái các khung chat đóng dưới đáy (R-119). Hàm thuần, không React. */

export interface DockState {
  /** Hội thoại đang mở, cũ nhất trước. Mới nhất nằm bên phải. */
  chats: string[]
  /** Khung đã thu nhỏ thành tab chỉ có tiêu đề. */
  min: string[]
  /** Bong bóng được giữ nguyên là bong bóng (không tự lấp chỗ khi khung ghép cặp đóng, R-119). */
  held: string[]
}

export const EMPTY_DOCK: DockState = { chats: [], min: [], held: [] }

export type DockAction =
  | { type: 'OPEN'; id: string }
  /** `hold`: các bong bóng còn lại giữ nguyên là bong bóng. */
  | { type: 'CLOSE'; id: string; hold?: boolean }
  | { type: 'MINIMISE'; id: string }
  | { type: 'RESTORE'; id: string }
  | { type: 'CLEAR' }

const touch = (chats: string[], id: string) => [...chats.filter((c) => c !== id), id]

export function dockReducer(s: DockState, a: DockAction): DockState {
  switch (a.type) {
    case 'OPEN':
    case 'RESTORE':
      // Mở/khôi phục = thành "mới nhất"; khung cũ nhất bị đẩy thành bong bóng nếu hết chỗ.
      return { chats: touch(s.chats, a.id), min: s.min.filter((m) => m !== a.id), held: s.held.filter((h) => h !== a.id) }
    case 'CLOSE':
    {
      const chats = s.chats.filter((c) => c !== a.id)
      return { chats, min: s.min.filter((m) => m !== a.id), held: a.hold ? chats : s.held.filter((h) => h !== a.id) }
    }
    case 'MINIMISE':
      return s.chats.includes(a.id) && !s.min.includes(a.id) ? { ...s, min: [...s.min, a.id] } : s
    case 'CLEAR':
      return EMPTY_DOCK
  }
}

export const WINDOW_W = 328
export const WINDOW_GAP = 8
export const BUBBLE_COL_W = 56
export const MAX_WINDOWS = 3

/** Số khung đủ chỗ trong bề rộng `avail`, chừa cột bong bóng nếu còn hội thoại bị thu gọn. */
export function windowCapacity(avail: number, total: number): number {
  for (let n = Math.min(MAX_WINDOWS, total); n > 0; n--) {
    const need = n * (WINDOW_W + WINDOW_GAP) + (total > n ? BUBBLE_COL_W : 0)
    if (need <= avail) return n
  }
  return 0
}

/** Tách thành khung (mới nhất) và bong bóng (cũ hơn). */
export function splitDock(chats: string[], cap: number, held: string[] = []): { windows: string[]; bubbles: string[] } {
  const free = chats.filter((c) => !held.includes(c))
  const n = Math.max(0, Math.min(cap, free.length))
  const windows = free.slice(free.length - n)
  return { windows, bubbles: chats.filter((c) => !windows.includes(c)) }
}
