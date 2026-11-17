import { useCallback, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { parseLoc, serializeLoc, type Filters, type GroupMode } from './selectors'

export const TASKS_PATH = '/giao-viec'

const currentStack = (): string[] =>
  ((window.history.state as { usr?: { stack?: string[] } } | null)?.usr?.stack) ?? []

type Patch = Partial<{ q: string; loc: string; nhom: GroupMode; viec: string | null }>

/** R-10…R-16: đọc/ghi q, loc, nhom, viec và giữ stack "việc trước" trong bộ nhớ. */
export function useTaskUrlState() {
  const navigate = useNavigate()
  const { search, state } = useLocation()

  const params = useMemo(() => new URLSearchParams(search), [search])
  const q = params.get('q') ?? ''
  const loc = params.get('loc') ?? ''
  const nhom: GroupMode = params.get('nhom') === 'khong' ? 'khong' : 'du-an'
  const viec = params.get('viec')
  const filters = useMemo(() => parseLoc(loc), [loc])

  // R-12: stack "việc trước" nằm trong history.state của từng mục lịch sử, nên Back/Forward của
  // trình duyệt luôn khôi phục đúng stack; Reset điều hướng không kèm state nên xoá sạch.
  const stack: string[] = viec ? ((state as { stack?: string[] } | null)?.stack ?? []) : []

  /** Đọc URL hiện tại tại thời điểm gọi để callback cũ (toast) không ghi đè lọc mới. */
  const go = useCallback(
    (patch: Patch, replace: boolean, nextStack?: string[]) => {
      const next = new URLSearchParams(window.location.search)
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === '' || (k === 'nhom' && v === 'du-an')) next.delete(k)
        else next.set(k, v)
      }
      const s = next.toString()
      navigate(`${TASKS_PATH}${s ? `?${s}` : ''}`, { replace, state: { stack: nextStack ?? currentStack() } })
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
      const next = related && current && current !== id ? [...currentStack(), current] : related ? currentStack() : []
      go({ viec: id }, false, next)
    },
    [go],
  )

  /** R-14: push URL bỏ viec, không dùng history.back(). */
  const closePanel = useCallback(() => {
    go({ viec: null }, false, [])
  }, [go])

  const goBack = useCallback(() => {
    const prev = stack[stack.length - 1]
    if (!prev) return
    go({ viec: prev }, false, stack.slice(0, -1))
  }, [go, stack])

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
  }
}

export type TaskUrlState = ReturnType<typeof useTaskUrlState>
