import { useTaskMenu } from '../taskMenu'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { DEMO_NOW } from '../../../mock/demoToday'
import type { Task } from '../../../mock/types'
import { personName } from '../../../mock/directory'
import { dayNumber, dayParts, formatDate } from '../../../shared/format'
import { Button } from '../../../shared/ui/Button'
import { EmptyState } from '../../../shared/ui/EmptyState'
import { useIsMobile } from '../../../shared/useMediaQuery'
import { BAR_TONE, STATUS_LABELS } from '../labels'
import { dayLabel, monthDayEvents, monthGrid, shiftMonth, weekBars } from '../calendar'
import { isOverdue, type DataCtx } from '../selectors'
import { TaskFacts } from './TaskFacts'
import type { TaskUrlState } from '../useTaskUrlState'

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']


const today = dayNumber(DEMO_NOW)
const todayParts = dayParts(today)

/** R-103: Lịch tháng; thanh từ ngày bắt đầu tới hạn, cắt theo tuần. Mobile: danh sách theo ngày. */
export function TaskCalendar({ tasks, ctx, url }: { tasks: Task[]; ctx: DataCtx; url: TaskUrlState }) {
  const tm = useTaskMenu()
  const mobile = useIsMobile()
  const [cur, setCur] = useState({ year: todayParts.y, month: todayParts.m })
  const grid = monthGrid(cur.year, cur.month)
  const move = (d: number) => setCur(shiftMonth(cur.year, cur.month, d))

  const header = (
    <div className="flex items-center gap-2 px-3 py-2 md:px-5">
      <Button size="sm" aria-label="Tháng trước" onClick={() => move(-1)}><ChevronLeft size={15} /></Button>
      <h2 className="min-w-[8rem] text-center text-base font-semibold">Tháng {cur.month}/{cur.year}</h2>
      <Button size="sm" aria-label="Tháng sau" onClick={() => move(1)}><ChevronRight size={15} /></Button>
      <Button size="sm" onClick={() => setCur({ year: todayParts.y, month: todayParts.m })}>Hôm nay</Button>
    </div>
  )

  if (mobile) {
    const days = monthDayEvents(tasks, grid)
    return (
      <div data-calendar="list">
        {header}
        {days.length === 0 && <EmptyState title="Không có việc trong tháng này" />}
        <ul className="space-y-2 px-3 pb-4">
          {days.map(({ day, events }) => (
            <li key={day} className="rounded-lg border border-slate-200 bg-white">
              <p className={`border-b border-slate-100 px-3 py-1.5 text-xs font-semibold ${day === today ? 'text-indigo-700' : 'text-slate-500'}`}>
                {WEEKDAYS[(((day + 3) % 7) + 7) % 7]}, {dayLabel(day)}{day === today ? ' · Hôm nay' : ''}
              </p>
              <ul>
                {events.map((e) => (
                  <li key={e.task.id + e.kind}>
                    <button type="button" {...tm.hostProps(e.task.id)} onClick={() => url.openTask(e.task.id)} className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-50">
                      <span className="flex items-center gap-2">
                        <span className="w-14 shrink-0 text-xs font-medium text-slate-500">{e.kind === 'start' ? 'Bắt đầu' : 'Hạn'}</span>
                        <span className="min-w-0 flex-1 truncate">{e.task.id} · {e.task.name}</span>
                      </span>
                      <span className="mt-1 block pl-16"><TaskFacts task={e.task} ctx={ctx} interactive={false} /></span>
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </div>
    )
  }

  return (
    <div data-calendar="grid" className="pb-4">
      {header}
      <div className="mx-3 overflow-hidden rounded-lg border border-slate-200 bg-white md:mx-5">
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-semibold text-slate-500">
          {WEEKDAYS.map((w) => <div key={w} className="py-1.5">{w}</div>)}
        </div>
        {grid.weekStarts.map((ws) => {
          const { bars, lanes } = weekBars(tasks, ws)
          return (
            <div key={ws} data-week={ws} className="relative border-b border-slate-100 last:border-b-0">
              <div className="grid grid-cols-7">
                {Array.from({ length: 7 }, (_, i) => {
                  const dn = ws + i
                  const inMonth = dn >= grid.firstDay && dn <= grid.lastDay
                  return (
                    <div
                      key={dn}
                      data-day={dn}
                      data-today={dn === today ? 'true' : undefined}
                      className={`border-r border-slate-100 px-1.5 pt-1 last:border-r-0 ${inMonth ? '' : 'bg-slate-50 text-slate-300'}`}
                      style={{ minHeight: 40 + lanes * 24 }}
                    >
                      <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs ${dn === today ? 'bg-indigo-600 font-bold text-white' : ''}`}>
                        {dayParts(dn).d}
                      </span>
                    </div>
                  )
                })}
              </div>
              <div className="pointer-events-none absolute inset-x-0 top-7 grid grid-cols-7 gap-y-0.5" style={{ gridAutoRows: 22 }}>
                {bars.map((b) => (
                  <button
                    key={b.task.id}
                    type="button"
                    data-bar={b.task.id}
                    title={`${b.task.id} · ${b.task.name} — ${personName(b.task.ownerId)}, hạn ${formatDate(b.task.due)}, ${STATUS_LABELS[b.task.status]}`}
                    {...tm.hostProps(b.task.id)}
                    onClick={() => url.openTask(b.task.id)}
                    style={{ gridColumn: `${b.from + 1} / ${b.to + 2}`, gridRow: b.lane + 1 }}
                    className={`pointer-events-auto mx-0.5 truncate px-1.5 text-left text-xs font-medium ${BAR_TONE[b.task.status]} ${b.contLeft ? 'rounded-l-none' : 'rounded-l'} ${b.contRight ? 'rounded-r-none' : 'rounded-r'} ${isOverdue(b.task) ? 'border border-red-500' : ''}`}
                  >
                    {b.contLeft ? '‹ ' : ''}{b.task.id} {b.task.name}{b.contRight ? ' ›' : ''}
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
