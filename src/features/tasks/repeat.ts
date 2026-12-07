import type { RepeatEvery, Task } from '../../mock/types'
import { addMinutes, dayNumber, fromInputValue, toInputValue } from '../../shared/format'

/** YK-053 (ASSUMED_FOR_DEMO): xong kỳ này thì sinh kỳ sau, như Asana. */
export const REPEAT_LABELS: Record<RepeatEvery, string> = { NGAY: 'Hằng ngày', TUAN: 'Hằng tuần', THANG: 'Hằng tháng' }

/** Hạn kỳ sau. `anchorDay` giữ ngày gốc trong tháng (31 → 28/02 → 31/03). */
export function nextDue(due: string, every: RepeatEvery, anchorDay?: number): string {
  if (every === 'NGAY') return addMinutes(due, 1440)
  if (every === 'TUAN') return addMinutes(due, 7 * 1440)
  const v = toInputValue(due)
  const [y, m, d] = [Number(v.slice(0, 4)), Number(v.slice(5, 7)), anchorDay ?? Number(v.slice(8, 10))]
  const ny = m === 12 ? y + 1 : y
  const nm = m === 12 ? 1 : m + 1
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate()
  const p = (n: number) => String(n).padStart(2, '0')
  return fromInputValue(`${ny}-${p(nm)}-${p(Math.min(d, last))}T${v.slice(11, 16)}`)
}

/** Việc của kỳ sau, hoặc null nếu hết lặp. */
export function nextOccurrence(t: Task, id: string): Task | null {
  if (!t.repeat || !t.due) return null
  // Hạn vào ngày cuối tháng thì các kỳ sau cũng vào ngày cuối tháng.
  const monthEnd = toInputValue(addMinutes(t.due, 1440)).slice(8, 10) === '01'
  const anchorDay = t.repeat.anchorDay ?? (monthEnd ? 31 : Number(toInputValue(t.due).slice(8, 10)))
  const due = nextDue(t.due, t.repeat.every, anchorDay)
  if (t.repeat.until && dayNumber(due) > dayNumber(t.repeat.until)) return null
  const shift = (Date.parse(due) - Date.parse(t.due)) / 60_000
  return {
    ...t,
    id,
    status: 'MOI',
    due,
    startDate: addMinutes(t.startDate, shift),
    checklist: t.checklist.map((c, i) => ({ id: `c-${id.slice(2)}-${i + 1}`, text: c.text, done: false })),
    viewedBy: [],
    outputAcceptance: 'CHUA',
    stuck: undefined,
    repeat: { ...t.repeat, anchorDay },
    repeatNextId: undefined,
    fromMessageId: undefined,
    fromChecklistItemId: undefined,
  }
}
