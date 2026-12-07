import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { DEMO_NOW } from '../../../mock/demoToday'
import type { Task } from '../../../mock/types'
import { personName } from '../../../mock/directory'
import { useDispatch, useStore } from '../../../mock/store'
import { dayNumber, dayParts, formatDate, fromInputValue, toInputValue } from '../../../shared/format'
import { Button } from '../../../shared/ui/Button'
import { EmptyState } from '../../../shared/ui/EmptyState'
import { Popover } from '../../../shared/ui/Popover'
import { useToast } from '../../../shared/ui/Toast'
import { useIsMobile } from '../../../shared/useMediaQuery'
import { useSessionState } from '../../../shared/useSessionState'
import { BAR_TONE, STATUS_LABELS } from '../labels'
import { dayLabel, dueDay, monthDayEvents, monthGrid, shiftMonth, weekBars, weekdayIndex } from '../calendar'
import { leaveOnDay } from '../../hr/leaveRules'
import { isClosed } from '../rules'
import { isOverdue, type DataCtx } from '../selectors'
import { TaskFacts } from './TaskFacts'
import { useTaskMenu } from '../taskMenu'
import type { TaskUrlState } from '../useTaskUrlState'

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const DOT: Record<Task['status'], string> = { MOI: 'bg-slate-400', DANG_LAM: 'bg-blue-500', CHO_DUYET: 'bg-amber-500', HOAN_THANH: 'bg-emerald-500', DA_HUY: 'bg-slate-300' }

const today = dayNumber(DEMO_NOW)

type Mode = 'han' | 'khoang'
type Span = 'tuan' | 'thang'

/** Hạn mới khi kéo chip sang ngày khác: đổi ngày, giữ giờ cũ (R-138). */
export function dueOnDay(oldDue: string, dn: number): string {
  const p = dayParts(dn)
  const time = toInputValue(oldDue).slice(11)
  return fromInputValue(`${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}T${time}`)
}

/** Bấm ô trống: hạn = ngày đó 17:00 (R-138). */
export const dueAt17 = (dn: number): string => dueOnDay(fromInputValue('2000-01-01T17:00'), dn)

/**
 * R-138: Lịch là công cụ. Hai chế độ: Theo hạn (mặc định, chip ở ngày hạn, kéo để đổi hạn) và Khoảng thời gian (thanh
 * startDate → due). Tuần (mặc định) / Tháng. Bấm ô trống → Giao việc với hạn ngày đó 17:00.
 */
export function TaskCalendar({ tasks: allTasks, ctx, url, onNewTask }: { tasks: Task[]; ctx: DataCtx; url: TaskUrlState; onNewTask: (dueIso: string) => void }) {
  const tm = useTaskMenu()
  // Việc chưa có hạn không nằm trên lịch (YK-054).
  const tasks = useMemo(() => allTasks.filter((t) => t.due), [allTasks])
  const noDue = allTasks.length - tasks.length
  const mobile = useIsMobile()
  const dispatch = useDispatch()
  const toast = useToast()
  const { leaveRequests } = useStore()
  const owners = useMemo(() => [...new Set(tasks.map((t) => t.ownerId))], [tasks])
  /** R-144b: người (phụ trách việc đang hiện) có đơn nghỉ đã duyệt phủ ngày `dn`. */
  const onLeave = (dn: number) => owners.map((o) => ({ o, r: leaveOnDay(leaveRequests, o, dn) })).filter((x) => x.r)
  const [mode, setMode] = useSessionState<Mode>('sp007.cal.mode', 'han')
  const [span, setSpan] = useSessionState<Span>('sp007.cal.span', 'tuan')
  const [anchor, setAnchor] = useState(today)
  const [dropDay, setDropDay] = useState<number | null>(null)
  const ap = dayParts(anchor)
  const grid = monthGrid(ap.y, ap.m)
  const weekStart = anchor - weekdayIndex(anchor)
  const weeks = span === 'tuan' ? [weekStart] : grid.weekStarts
  const limit = span === 'tuan' ? 8 : 3

  const byDay = useMemo(() => {
    const m = new Map<number, Task[]>()
    for (const t of tasks) m.set(dueDay(t), [...(m.get(dueDay(t)) ?? []), t])
    for (const list of m.values()) list.sort((a, b) => Date.parse(a.due) - Date.parse(b.due) || a.id.localeCompare(b.id))
    return m
  }, [tasks])

  const move = (d: number) => {
    if (span === 'tuan') {
      setAnchor(anchor + 7 * d)
      return
    }
    const n = shiftMonth(ap.y, ap.m, d)
    const g = monthGrid(n.year, n.month)
    setAnchor(today >= g.firstDay && today <= g.lastDay ? today : g.firstDay)
  }
  const label = span === 'tuan' ? `Tuần ${dayLabel(weekStart)} – ${dayLabel(weekStart + 6)}/${dayParts(weekStart + 6).y}` : `Tháng ${ap.m}/${ap.y}`

  const drop = (dn: number, id: string) => {
    const t = tasks.find((x) => x.id === id)
    setDropDay(null)
    if (!t || dueDay(t) === dn) return
    const prev = t.due
    dispatch({ type: 'UPDATE_TASK', id, patch: { due: dueOnDay(prev, dn) } })
    toast({ title: `Đã đổi hạn ${id} sang ${dayLabel(dn)}`, action: { label: 'Hoàn tác', onClick: () => dispatch({ type: 'UPDATE_TASK', id, patch: { due: prev } }) } })
  }

  const seg = <T extends string>(value: T, set: (v: T) => void, opts: [T, string][], name: string) => (
    <span role="group" aria-label={name} className="inline-flex overflow-hidden rounded-md border border-slate-300">
      {opts.map(([k, l]) => (
        <button key={k} type="button" data-cal-opt={k} aria-pressed={value === k} onClick={() => set(k)} className={`h-8 px-2.5 text-sm font-medium ${value === k ? 'bg-indigo-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'}`}>
          {l}
        </button>
      ))}
    </span>
  )

  const header = (
    <div data-cal-header className="flex flex-wrap items-center gap-2 px-3 py-2 md:px-5">
      <Button size="sm" aria-label={span === 'tuan' ? 'Tuần trước' : 'Tháng trước'} onClick={() => move(-1)}><ChevronLeft size={15} /></Button>
      <h2 data-cal-label className="min-w-[8rem] text-center text-base font-semibold">{label}</h2>
      <Button size="sm" aria-label={span === 'tuan' ? 'Tuần sau' : 'Tháng sau'} onClick={() => move(1)}><ChevronRight size={15} /></Button>
      <Button size="sm" onClick={() => setAnchor(today)}>Hôm nay</Button>
      {noDue > 0 && <span data-no-due className="text-xs text-slate-500">{noDue} việc chưa có hạn không hiện trên lịch</span>}
      <span className="ml-auto flex flex-wrap items-center gap-2">
        {seg<Mode>(mode, setMode, [['han', 'Theo hạn'], ['khoang', 'Khoảng thời gian']], 'Chế độ lịch')}
        {seg<Span>(span, setSpan, [['tuan', 'Tuần'], ['thang', 'Tháng']], 'Khoảng xem')}
      </span>
    </div>
  )

  const chip = (t: Task) => (
    <button
      key={t.id}
      type="button"
      data-chip={t.id}
      draggable={mode === 'han' && !mobile && !isClosed(t.status)}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', t.id)
        e.dataTransfer.effectAllowed = 'move'
      }}
      title={`${t.id} · ${t.name} — ${personName(t.ownerId)}, hạn ${formatDate(t.due)}, ${STATUS_LABELS[t.status]}`}
      {...tm.hostProps(t.id)}
      onClick={() => url.openTask(t.id)}
      className={`flex w-full items-center gap-1 rounded border bg-white px-1.5 py-0.5 text-left text-xs shadow-sm hover:bg-slate-50 ${isOverdue(t) ? 'border-red-500' : 'border-slate-200'} ${isClosed(t.status) ? 'opacity-50' : ''}`}
    >
      <span className={`h-2 w-2 shrink-0 rounded-full ${DOT[t.status]}`} aria-hidden />
      <span className="shrink-0 font-semibold text-slate-600">{t.id}</span>
      <span className="min-w-0 flex-1 truncate">{t.name}</span>
    </button>
  )

  if (mobile) {
    // Mobile: danh sách theo ngày, nhóm theo tuần.
    const first = span === 'tuan' ? weekStart : grid.firstDay
    const last = span === 'tuan' ? weekStart + 6 : grid.lastDay
    const days =
      mode === 'han'
        ? [...byDay.entries()]
            .filter(([d]) => d >= first && d <= last)
            .sort((a, b) => a[0] - b[0])
            .map(([day, ts]) => ({ day, events: ts.map((task) => ({ task, kind: 'due' as const })) }))
        : monthDayEvents(tasks, { ...grid, firstDay: first, lastDay: last })
    const groups = new Map<number, typeof days>()
    for (const d of days) groups.set(d.day - weekdayIndex(d.day), [...(groups.get(d.day - weekdayIndex(d.day)) ?? []), d])
    return (
      <div data-calendar="list" data-cal-mode={mode} data-cal-span={span}>
        {header}
        {days.length === 0 && <EmptyState title={span === 'tuan' ? 'Không có việc trong tuần này' : 'Không có việc trong tháng này'} />}
        <div className="space-y-3 px-3 pb-4">
          {[...groups.entries()].map(([ws, list]) => (
            <section key={ws} data-week-group={ws} aria-label={`Tuần ${dayLabel(ws)} – ${dayLabel(ws + 6)}`}>
              <h3 className="mb-1 text-xs font-semibold uppercase text-slate-500">Tuần {dayLabel(ws)} – {dayLabel(ws + 6)}</h3>
              <ul className="space-y-2">
                {list.map(({ day, events }) => (
                  <li key={day} className="rounded-lg border border-slate-200 bg-white">
                    <p className={`border-b border-slate-100 px-3 py-1.5 text-xs font-semibold ${day === today ? 'text-indigo-700' : 'text-slate-500'}`}>
                      {WEEKDAYS[weekdayIndex(day)]}, {dayLabel(day)}{day === today ? ' · Hôm nay' : ''}
                      {onLeave(day).length > 0 && <span data-leave-day={day} className="ml-2 rounded bg-slate-200/70 px-1 font-medium text-slate-500">Nghỉ · {onLeave(day).map((x) => personName(x.o).split(' ').slice(-1)[0]).join(', ')}</span>}
                    </p>
                    <ul>
                      {events.map((e) => (
                        <li key={e.task.id + e.kind}>
                          <button type="button" {...tm.hostProps(e.task.id)} onClick={() => url.openTask(e.task.id)} className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-50">
                            <span className="flex items-center gap-2">
                              {mode === 'khoang' && <span className="w-14 shrink-0 text-xs font-medium text-slate-500">{e.kind === 'start' ? 'Bắt đầu' : 'Hạn'}</span>}
                              <span className="min-w-0 flex-1 truncate">{e.task.id} · {e.task.name}</span>
                            </span>
                            <span className={`mt-1 block ${mode === 'khoang' ? 'pl-16' : ''}`}><TaskFacts task={e.task} ctx={ctx} interactive={false} /></span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div data-calendar="grid" data-cal-mode={mode} data-cal-span={span} className="pb-4">
      {header}
      <div className="mx-3 overflow-hidden rounded-lg border border-slate-200 bg-white md:mx-5">
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-semibold text-slate-500">
          {WEEKDAYS.map((w, i) => <div key={w} className={`py-1.5 ${i >= 5 ? 'bg-slate-100' : ''}`}>{w}</div>)}
        </div>
        {weeks.map((ws) => {
          const { bars, lanes } = mode === 'khoang' ? weekBars(tasks, ws) : { bars: [], lanes: 0 }
          return (
            <div key={ws} data-week={ws} className="relative border-b border-slate-100 last:border-b-0">
              <div className="grid grid-cols-7">
                {Array.from({ length: 7 }, (_, i) => {
                  const dn = ws + i
                  const inMonth = span === 'tuan' || (dn >= grid.firstDay && dn <= grid.lastDay)
                  const list = mode === 'han' ? (byDay.get(dn) ?? []) : []
                  const shown = list.slice(0, limit)
                  const rest = list.slice(limit)
                  return (
                    <div
                      key={dn}
                      data-day={dn}
                      data-today={dn === today ? 'true' : undefined}
                      data-weekend={i >= 5 ? 'true' : undefined}
                      data-drop={dropDay === dn ? 'true' : undefined}
                      title="Bấm ô trống để giao việc có hạn ngày này"
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest('button,a')) return
                        onNewTask(dueAt17(dn))
                      }}
                      onDragOver={(e) => {
                        if (mode !== 'han') return
                        e.preventDefault()
                        setDropDay(dn)
                      }}
                      onDragLeave={() => setDropDay((d) => (d === dn ? null : d))}
                      onDrop={(e) => {
                        if (mode !== 'han') return
                        e.preventDefault()
                        drop(dn, e.dataTransfer.getData('text/plain'))
                      }}
                      className={`cursor-pointer border-r border-slate-100 px-1 pt-1 last:border-r-0 ${dn === today ? 'bg-indigo-50' : i >= 5 ? 'bg-slate-50' : ''} ${inMonth ? '' : 'text-slate-300'} ${dropDay === dn ? 'ring-2 ring-inset ring-indigo-400' : ''}`}
                      style={{ minHeight: mode === 'han' ? (span === 'tuan' ? 200 : 104) : 40 + lanes * 24 }}
                    >
                      <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs ${dn === today ? 'bg-indigo-600 font-bold text-white' : ''}`}>
                        {dayParts(dn).d}
                      </span>
                      {onLeave(dn).length > 0 && (
                        <p data-leave-day={dn} title={onLeave(dn).map((x) => `${personName(x.o)} nghỉ (${x.r!.id})`).join('; ')} className="mt-0.5 truncate rounded bg-slate-200/70 px-1 text-[10px] font-medium text-slate-500">
                          Nghỉ · {onLeave(dn).map((x) => personName(x.o).split(' ').slice(-1)[0]).join(', ')}
                        </p>
                      )}
                      {mode === 'han' && (
                        <div className="mt-0.5 space-y-0.5">
                          {shown.map(chip)}
                          {rest.length > 0 && (
                            <Popover
                              width={300}
                              trigger={({ toggle }) => (
                                <button type="button" data-more={dn} onClick={toggle} className="w-full rounded px-1.5 py-0.5 text-left text-xs font-medium text-indigo-700 hover:bg-indigo-50">
                                  +{rest.length} việc
                                </button>
                              )}
                            >
                              {(close) => (
                                <div data-more-popover={dn}>
                                  <p className="mb-1 text-xs font-semibold text-slate-500">{WEEKDAYS[weekdayIndex(dn)]}, {dayLabel(dn)} · {list.length} việc</p>
                                  <ul className="space-y-0.5">
                                    {list.map((t) => (
                                      <li key={t.id}>
                                        <button type="button" data-more-row={t.id} {...tm.hostProps(t.id)} onClick={() => { close(); url.openTask(t.id) }} className="flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-left text-sm hover:bg-slate-100">
                                          <span className={`h-2 w-2 shrink-0 rounded-full ${DOT[t.status]}`} aria-hidden />
                                          <span className="shrink-0 font-semibold text-slate-600">{t.id}</span>
                                          <span className="min-w-0 flex-1 truncate">{t.name}</span>
                                        </button>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </Popover>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
              {mode === 'khoang' && (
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
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
