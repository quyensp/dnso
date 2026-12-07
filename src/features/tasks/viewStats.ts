import type { StatusCode } from '../../mock/types'
import { countFilters, matchesFilters, type DataCtx, type Filters, type Flag } from './selectors'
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
 * Quy tắc đếm duy nhất: số trên đầu trang và trên thẻ = số việc khớp mà kiểu xem hiển thị thật.
 * Danh sách: chưa lọc chỉ hiện việc gốc (việc nhỏ gập); đang lọc thì việc nhỏ khớp mở sẵn thành dòng nên tính cả việc nhỏ.
 * Bảng, Lịch, Gantt: mọi việc khớp (kể cả việc nhỏ) đều là một thẻ / một thanh.
 */
export function displayedCount(view: ViewMode | null, ctx: DataCtx, f: Filters, q: string, cancelledShown = true, flat = false): number {
  const all = view !== null || flat || countFilters(f) > 0 || q.trim().length > 0
  // Bảng: cột Đã huỷ thu gọn mặc định nên không có thẻ nào của cột này được vẽ.
  const hide = view === 'bang' && !cancelledShown
  return ctx.tasks.filter((t) => (all || !t.parentId) && !(hide && t.status === 'DA_HUY') && matchesFilters(t, f, q, ctx)).length
}

/**
 * R-120: hàng 3 thẻ số của mỗi kiểu xem. Bấm thẻ = bật/tắt lọc tương ứng.
 * Danh sách · Bảng · Lịch: Đang mở · Bị chặn · Quá hạn. Gantt: Việc trong khoảng · Nhóm · Đang quá hạn.
 * Số trên thẻ = số việc khớp nếu bật thẻ đó cùng với lọc và tìm hiện tại.
 */
export function statCards(view: ViewMode | null, ctx: DataCtx, f: Filters, q: string, ganttGroups: number, cancelledShown = true, flat = false): StatCard[] {
  const count = (flt: Filters) => displayedCount(view, ctx, flt, q, cancelledShown, flat)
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
  return [open(), flag('bi-chan', 'Điểm nghẽn', 'blocked'), flag('qua-han', 'Quá hạn', 'overdue')]
}
