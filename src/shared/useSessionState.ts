import { useCallback, useState } from 'react'

export function readSession(key: string): string | null {
  try {
    return sessionStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeSession(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value)
  } catch {
    /* bỏ qua: trình duyệt chặn lưu */
  }
}

/** State nhớ trong phiên (sessionStorage, bọc try/catch). */
export function useSessionState<T extends string>(key: string, initial: T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => (readSession(key) as T | null) ?? initial)
  const set = useCallback(
    (v: T) => {
      setValue(v)
      writeSession(key, v)
    },
    [key],
  )
  return [value, set]
}
