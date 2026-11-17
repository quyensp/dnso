import { useSyncExternalStore } from 'react'

/**
 * Thứ tự lớp của các cửa sổ nổi (panel việc R-137 và khung chat R-119): cái được bấm sau cùng nằm trên cùng.
 * z nằm trong 30…44, dưới thanh trên (45), modal (50) và toast (60).
 */
let order: string[] = []
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function focusWindow(id: string) {
  if (order[order.length - 1] === id) return
  order = [...order.filter((x) => x !== id), id]
  emit()
}

export function forgetWindow(id: string) {
  if (!order.includes(id)) return
  order = order.filter((x) => x !== id)
  emit()
}

const zOf = (id: string) => Math.min(44, 30 + Math.max(0, order.indexOf(id)))

export function useWindowZ(id: string): number {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => zOf(id),
  )
}
