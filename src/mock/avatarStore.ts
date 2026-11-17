import { useSyncExternalStore } from 'react'

/** R-139: ảnh đại diện do người dùng hiện tại tự chọn, chỉ giữ trong bộ nhớ; Reset/tải lại trang xoá. */
const images = new Map<string, string>()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function setAvatarImage(personId: string, url: string) {
  const old = images.get(personId)
  if (old) URL.revokeObjectURL(old)
  images.set(personId, url)
  emit()
}

export function clearAvatarImages() {
  images.forEach((u) => URL.revokeObjectURL(u))
  images.clear()
  emit()
}

export function useAvatarImage(personId?: string): string | undefined {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => (personId ? images.get(personId) : undefined),
  )
}
