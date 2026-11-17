import { useCallback, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { parseLoc, serializeLoc, type Filters, type GroupMode } from './selectors'

export const TASKS_PATH = '/giao-viec'

type Patch = Partial<{ q: string; loc: string; nhom: GroupMode; viec: string | null }>

/** R-10…R-16: đọc/ghi q, loc, nhom, viec và giữ stack "việc trước" trong bộ nhớ. */
export function useTaskUrlState() {
  const navigate = useNavigate()
  const { search } = useLocation()
  const [rawStack, setStack] = useState<string[]>([])

  const params = useMemo(() => new URLSearchParams(search), [search])
  const q = params.get('q') ?? ''
  const loc = params.get('loc') ?? ''
  const nhom: GroupMode = params.get('nhom') === 'khong' ? 'khong' : 'du-an'
  const viec = params.get('viec')
  const filters = useMemo(() => parseLoc(loc), [loc])

  // R-12: panel đóng thì stack coi như rỗng (closePanel và mở từ danh sách cũng xoá hẳn).
  const stack = viec ? rawStack : []

  /** Đọc URL hiện tại tại thời điểm gọi để callback cũ (toast) không ghi đè lọc mới. */
  const go = useCallback(
    (patch: Patch, replace: boolean) => {
      const next = new URLSearchParams(window.location.search)
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === '' || (k === 'nhom' && v === 'du-an')) next.delete(k)
        else next.set(k, v)
      }
      const s = next.toString()
      navigate(`${TASKS_PATH}${s ? `?${s}` : ''}`, { replace })
    },
    [navigate],
  )

  const setQuery = useCallback((value: string) => go({ q: value }, true), [go])
  const setFilters = useCallback((f: Filters) => go({ loc: serializeLoc(f) }, true), [go])
  const setGroup = useCallback((m: GroupMode) => go({ nhom: m }, true), [go])
  const clearAll = useCallback(() => go({ q: "", loc: "" }, true), [go])

  /** R-10: push viec. `related` = mở từ trong panel, đẩy việc hiện tại vào stack. */
  const openTask = useCallback(
    (id: string, related = false) => {
      const current = new URLSearchParams(window.location.search).get('viec')
      if (related && current && current !== id) setStack((s) => [...s, current])
      else if (!related) setStack([])
      go({ viec: id }, false)
    },
    [go],
  )

  /** R-14: push URL bỏ viec, không dùng history.back(). */
  const closePanel = useCallback(() => {
    setStack([])
    go({ viec: null }, false)
  }, [go])

  const goBack = useCallback(() => {
    const prev = stack[stack.length - 1]
    if (!prev) return
    setStack((s) => s.slice(0, -1))
    go({ viec: prev }, false)
  }, [go, stack])

  const clearStack = useCallback(() => setStack([]), [])

  return {
    q,
    loc,
    nhom,
    viec,
    filters,
    stack,
    previous: stack[stack.length - 1] ?? null,
    setQuery,
    setFilters,
    setGroup,
    clearAll,
    openTask,
    closePanel,
    goBack,
    clearStack,
  }
}

export type TaskUrlState = ReturnType<typeof useTaskUrlState>
