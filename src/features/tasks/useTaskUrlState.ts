import { useCallback, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { GROUP_LABELS, parseLoc, serializeLoc, type Filters, type GroupMode } from './selectors'

export type ViewMode = 'bang' | 'lich' | 'gantt'
export type GanttGroup = 'nguoi' | 'don-vi' | 'du-an'

export const TASKS_PATH = '/giao-viec'

/** Chuỗi query giữ nguyên ":" và "," của `loc` cho dễ đọc (vd `loc=scope:approve,flag:blocked`). */
export const queryString = (p: URLSearchParams): string => p.toString().replace(/%3A/gi, ':').replace(/%2C/gi, ',')

const currentStack = (): string[] =>
  ((window.history.state as { usr?: { stack?: string[] } } | null)?.usr?.stack) ?? []

type Patch = Partial<{ q: string; loc: string; nhom: GroupMode; viec: string | null; tab: string | null; xem: string | null; gom: string | null }>

/** R-10…R-16: đọc/ghi q, loc, nhom, viec và giữ stack "việc trước" trong bộ nhớ. */
export function useTaskUrlState() {
  const navigate = useNavigate()
  const { search, state } = useLocation()

  const params = useMemo(() => new URLSearchParams(search), [search])
  const q = params.get('q') ?? ''
  const loc = params.get('loc') ?? ''
  const nhom: GroupMode = (Object.keys(GROUP_LABELS) as GroupMode[]).find((m) => m === params.get('nhom')) ?? 'du-an'
  const viec = params.get('viec')
  /** Kiểu xem (R-103, R-120): bang | lich | gantt, vắng = Danh sách. */
  const xemRaw = params.get('xem')
  const xem: ViewMode | null = xemRaw === 'bang' || xemRaw === 'lich' || xemRaw === 'gantt' ? xemRaw : null
  /** Nhóm của Gantt (R-122): nguoi | don-vi | du-an. */
  const gomRaw = params.get('gom')
  const gom: GanttGroup = gomRaw === 'don-vi' || gomRaw === 'du-an' ? gomRaw : 'nguoi'
  /** Tab đang chọn của panel (SCR-P-TASK-002): chỉ có giá trị 'trao-doi', vắng = Chi tiết. */
  const tab: 'trao-doi' | null = viec && params.get('tab') === 'trao-doi' ? 'trao-doi' : null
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
      const s = queryString(next)
      navigate(`${TASKS_PATH}${s ? `?${s}` : ''}`, { replace, state: { stack: nextStack ?? currentStack() } })
    },
    [navigate],
  )

  const setQuery = useCallback((value: string) => go({ q: value }, true), [go])
  const setFilters = useCallback((f: Filters) => go({ loc: serializeLoc(f) }, true), [go])
  /** Đổi tab bằng replace, không thêm mục lịch sử. */
  const setTab = useCallback((t: 'trao-doi' | null) => go({ tab: t }, true), [go])
  const setView = useCallback((v: ViewMode | null) => go({ xem: v }, true), [go])
  const setGantt = useCallback((g: GanttGroup) => go({ gom: g === 'nguoi' ? null : g }, true), [go])
  const setGroup = useCallback((m: GroupMode) => go({ nhom: m }, true), [go])
  const clearAll = useCallback(() => go({ q: "", loc: "" }, true), [go])

  /** R-10: push viec. `related` = mở từ trong panel, đẩy việc hiện tại vào stack. */
  const openTask = useCallback(
    (id: string, related = false, tab: 'trao-doi' | null = null) => {
      const current = new URLSearchParams(window.location.search).get('viec')
      const next = related && current && current !== id ? [...currentStack(), current] : related ? currentStack() : []
      go({ viec: id, tab }, false, next)
    },
    [go],
  )

  /** R-14: push URL bỏ viec, không dùng history.back(). */
  const closePanel = useCallback(() => {
    go({ viec: null, tab: null }, false, [])
  }, [go])

  const goBack = useCallback(() => {
    const prev = stack[stack.length - 1]
    if (!prev) return
    go({ viec: prev, tab: null }, false, stack.slice(0, -1))
  }, [go, stack])

  return {
    q,
    loc,
    nhom,
    viec,
    tab,
    setTab,
    xem,
    setView,
    gom,
    setGantt,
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
