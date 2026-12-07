import { dayNumber, dayNumberOf, dayParts } from '../../shared/format'
import { DEMO_NOW } from '../../mock/demoToday'
import type { Task } from '../../mock/types'

/** Thứ Hai = 0 … Chủ nhật = 6. 1970-01-01 là thứ Năm. */
export const weekdayIndex = (dn: number): number => (((dn + 3) % 7) + 7) % 7

export interface MonthGrid {
  year: number
  month: number
  firstDay: number
  lastDay: number
  /** Số ngày đầu mỗi tuần (thứ Hai) hiển thị. */
  weekStarts: number[]
}

/** R-103: lưới tháng, tuần bắt đầu thứ Hai. */
export function monthGrid(year: number, month: number): MonthGrid {
  const firstDay = dayNumberOf(year, month, 1)
  const next = month === 12 ? dayNumberOf(year + 1, 1, 1) : dayNumberOf(year, month + 1, 1)
  const lastDay = next - 1
  const gridStart = firstDay - weekdayIndex(firstDay)
  const weekStarts: number[] = []
  for (let d = gridStart; d <= lastDay; d += 7) weekStarts.push(d)
  return { year, month, firstDay, lastDay, weekStarts }
}

export const shiftMonth = (year: number, month: number, delta: number): { year: number; month: number } => {
  const idx = year * 12 + (month - 1) + delta
  return { year: Math.floor(idx / 12), month: (idx % 12) + 1 }
}

/** Ngày hạn (số ngày theo giờ VN) của một việc: chip Lịch "Theo hạn" nằm ở ô này (R-138). */
export const dueDay = (t: Task): number => dayNumber(t.due)

/** Khoảng ngày của một việc: từ startDate tới due (đảo lại nếu bắt đầu sau hạn). */
export function taskSpan(t: Task): { start: number; end: number } {
  const s = dayNumber(t.startDate)
  // Chưa có hạn (YK-054): kéo tới hôm nay.
  if (!t.due) return { start: s, end: Math.max(s, dayNumber(DEMO_NOW)) }
  const e = dayNumber(t.due)
  return s <= e ? { start: s, end: e } : { start: e, end: e }
}

export interface Bar {
  task: Task
  /** Cột 0..6 trong tuần. */
  from: number
  to: number
  lane: number
  /** Thanh tiếp tục từ tuần trước / sang tuần sau. */
  contLeft: boolean
  contRight: boolean
}

/** Cắt mỗi việc thành các đoạn theo tuần và xếp làn không chồng nhau. */
export function weekBars(tasks: Task[], weekStart: number): { bars: Bar[]; lanes: number } {
  const weekEnd = weekStart + 6
  const items = tasks
    .map((task) => ({ task, ...taskSpan(task) }))
    .filter((x) => x.start <= weekEnd && x.end >= weekStart)
    .sort((a, b) => a.start - b.start || a.end - b.end || a.task.id.localeCompare(b.task.id))
  const laneEnds: number[] = []
  const bars: Bar[] = items.map((x) => {
    const from = Math.max(x.start, weekStart) - weekStart
    const to = Math.min(x.end, weekEnd) - weekStart
    let lane = laneEnds.findIndex((end) => end < from)
    if (lane === -1) lane = laneEnds.length
    laneEnds[lane] = to
    return { task: x.task, from, to, lane, contLeft: x.start < weekStart, contRight: x.end > weekEnd }
  })
  return { bars, lanes: laneEnds.length }
}

export interface DayEvent {
  task: Task
  kind: 'start' | 'due'
}

/** R-103 mobile: danh sách theo ngày; mỗi ngày có việc bắt đầu hoặc đến hạn trong tháng. */
export function monthDayEvents(tasks: Task[], g: MonthGrid): { day: number; events: DayEvent[] }[] {
  const out: { day: number; events: DayEvent[] }[] = []
  for (let dn = g.firstDay; dn <= g.lastDay; dn++) {
    const events: DayEvent[] = []
    for (const t of tasks) {
      const { start, end } = taskSpan(t)
      if (start === dn && start !== end) events.push({ task: t, kind: 'start' })
      if (end === dn) events.push({ task: t, kind: 'due' })
    }
    if (events.length) out.push({ day: dn, events })
  }
  return out
}

export const dayLabel = (dn: number): string => {
  const p = dayParts(dn)
  return `${String(p.d).padStart(2, '0')}/${String(p.m).padStart(2, '0')}`
}
