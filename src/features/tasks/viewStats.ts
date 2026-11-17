import type { StatusCode } from '../../mock/types'
import { matchesFilters, type DataCtx, type Filters, type Flag } from './selectors'
import type { ViewMode } from './useTaskUrlState'

export interface StatCard {
  key: string
  label: string
  count: number
  on: boolean
  /** Bộ lọc mới khi bấm thẻ (R-120); null = thẻ chỉ để xem. */
  next: Filters | null
}

export const OPEN_STATUSES: StatusCode[] = ['MOI', 'DANG_LAM', 'CHO_DUYET']

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))
const toggleFlag = (f: Filters, flag: Flag): Filters => ({
  ...f,
  flags: f.flags.includes(flag) ? f.flags.filter((x) => x !== flag) : [...f.flags, flag],
})

/**
 * R-120: hàng 3 thẻ số của mỗi kiểu xem. Bấm thẻ = bật/tắt lọc tương ứng.
 * Danh sách · Bảng · Lịch: Đang mở · Bị chặn · Quá hạn. Gantt: Việc trong khoảng · Nhóm · Đang quá hạn.
 * Số trên thẻ = số việc khớp nếu bật thẻ đó cùng với lọc và tìm hiện tại.
 */
export function statCards(view: ViewMode | null, ctx: DataCtx, f: Filters, q: string, ganttGroups: number): StatCard[] {
  const count = (flt: Filters) => ctx.tasks.filter((t) => !t.parentId && matchesFilters(t, flt, q, ctx)).length
  const open = (): StatCard => {
    const on = sameSet(f.statuses, OPEN_STATUSES)
    const next = { ...f, statuses: on ? [] : OPEN_STATUSES }
    return { key: 'mo', label: 'Đang mở', count: count(on ? f : next), on, next }
  }
  const flag = (key: string, label: string, fl: Flag): StatCard => {
    const on = f.flags.includes(fl)
    const next = toggleFlag(f, fl)
    return { key, label, count: count(on ? f : next), on, next }
  }
  if (view === 'gantt') {
    return [
      { key: 'khoang', label: 'Việc trong khoảng', count: count(f), on: false, next: null },
      { key: 'nhom', label: 'Nhóm', count: ganttGroups, on: false, next: null },
      flag('qua-han', 'Đang quá hạn', 'overdue'),
    ]
  }
  return [open(), flag('bi-chan', 'Bị chặn', 'blocked'), flag('qua-han', 'Quá hạn', 'overdue')]
}
