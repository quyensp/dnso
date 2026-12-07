import { useTaskMenu } from '../taskMenu'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { DEMO_NOW } from '../../../mock/demoToday'
import { personName, projectById, unitById } from '../../../mock/directory'
import { useStore } from '../../../mock/store'
import type { Task } from '../../../mock/types'
import { isLeaveAbsence } from '../../hr/leaveRules'
import { dayNumber, dayParts } from '../../../shared/format'
import { Button } from '../../../shared/ui/Button'
import { EmptyState } from '../../../shared/ui/EmptyState'
import { useIsMobile } from '../../../shared/useMediaQuery'
import { weekdayIndex, taskSpan } from '../calendar'
import { BAR_TONE } from '../labels'
import { isActiveBlocking, isClosed } from '../rules'
import { isOverdue, taskUnit, type DataCtx } from '../selectors'
import type { GanttGroup, TaskUrlState } from '../useTaskUrlState'
import { TaskFacts } from './TaskFacts'

export const GANTT_GROUP_LABELS: Record<GanttGroup, string> = {
  nguoi: 'Người phụ trách',
  'don-vi': 'Đơn vị',
  'du-an': 'Dự án',
}

type Zoom = 'tuan' | 'thang'
const PX: Record<Zoom, number> = { tuan: 40, thang: 12 }
const HEAD_H = 40
const GROUP_H = 28
const ROW_H = 56
const BAR_H = 22

interface Row {
  kind: 'group' | 'task'
  key: string
  label: string
  task?: Task
  count?: number
}

/** Nhóm các việc theo Người phụ trách / Đơn vị / Dự án (R-122). */
export function ganttGroups(tasks: Task[], by: GanttGroup): { key: string; label: string; tasks: Task[] }[] {
  const keyOf = (t: Task): [string, string] => {
    if (by === 'nguoi') return [t.ownerId, personName(t.ownerId)]
    if (by === 'don-vi') {
      const u = taskUnit(t) ?? ''
      return [u, unitById.get(u)?.name ?? u]
    }
    return [t.projectId ?? '-', t.projectId ? (projectById.get(t.projectId)?.name ?? t.projectId) : 'Không thuộc dự án']
  }
  const map = new Map<string, { key: string; label: string; tasks: Task[] }>()
  for (const t of tasks) {
    const [k, label] = keyOf(t)
    const g = map.get(k) ?? { key: k, label, tasks: [] }
    g.tasks.push(t)
    map.set(k, g)
  }
  return [...map.values()]
    .map((g) => ({ ...g, tasks: [...g.tasks].sort((a, b) => taskSpan(a).start - taskSpan(b).start || a.id.localeCompare(b.id)) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'vi'))
}

/**
 * R-122: Sơ đồ Gantt bằng SVG/CSS thuần. Cột trái là danh sách nhóm, cột phải là trục thời gian; thanh từ
 * startDate tới due, vạch hôm nay, mũi tên phụ thuộc (đặc = Chặn cứng, nét đứt = Mốc, đỏ nếu đang chặn).
 */
export function TaskGantt({ tasks, ctx, url, groups }: { tasks: Task[]; ctx: DataCtx; url: TaskUrlState; groups: ReturnType<typeof ganttGroups> }) {
  const tm = useTaskMenu()
  const { leaveRequests } = useStore()
  const mobile = useIsMobile()
  const [zoom, setZoom] = useState<Zoom>('tuan')
  const px = PX[zoom]
  const leftW = mobile ? 76 : 280
  const today = dayNumber(DEMO_NOW)

  const { rows, y, minDay, maxDay } = useMemo(() => {
    const rows: Row[] = []
    const y = new Map<string, number>()
    let top = 0
    for (const g of groups) {
      rows.push({ kind: 'group', key: `g-${g.key}`, label: g.label, count: g.tasks.length })
      top += GROUP_H
      for (const t of g.tasks) {
        rows.push({ kind: 'task', key: t.id, label: t.name, task: t })
        y.set(t.id, top + ROW_H / 2)
        top += ROW_H
      }
    }
    const spans = tasks.map(taskSpan)
    const minDay = Math.min(today, ...spans.map((s) => s.start)) - 2
    const maxDay = Math.max(today, ...spans.map((s) => s.end)) + 3
    return { rows, y, minDay, maxDay }
  }, [groups, tasks, today])

  // Khi mở và khi đổi mức thu phóng: cuộn để hôm nay nằm khoảng 1/3 từ trái của vùng trục thời gian.
  const scroller = useRef<HTMLDivElement>(null)
  const empty = tasks.length === 0
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    const visible = el.clientWidth - leftW
    el.scrollLeft = Math.max(0, (today - minDay) * px + px / 2 - visible / 3)
  }, [zoom, mobile, empty, px, leftW, today, minDay])

  if (tasks.length === 0) return <EmptyState title="Không có việc để vẽ" description="Thử xoá bớt bộ lọc." />

  const days = maxDay - minDay + 1
  const timelineW = days * px
  const bodyH = rows.reduce((n, r) => n + (r.kind === 'group' ? GROUP_H : ROW_H), 0)
  const xOf = (dn: number) => (dn - minDay) * px
  const present = new Set(tasks.map((t) => t.id))
  const deps = ctx.deps.filter((d) => (d.type === 'CHAN_CUNG' || d.type === 'MOC') && present.has(d.blockerId) && present.has(d.waitingId))

  // Trục: mức Tuần ghi từng ngày; mức Tháng chỉ ghi ngày đầu tuần (không chồng chữ).
  const ticks = Array.from({ length: days }, (_, i) => minDay + i)
  const labelled = zoom === 'tuan' ? ticks : ticks.filter((d) => weekdayIndex(d) === 0)
  const WD = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

  return (
    <div data-gantt data-zoom={zoom} className="pb-24">
      <div className="flex items-center gap-2 px-3 py-2 md:px-5">
        <span className="text-xs font-semibold uppercase text-slate-500">Thu phóng</span>
        {(['tuan', 'thang'] as const).map((z) => (
          <Button key={z} size="sm" aria-pressed={zoom === z} variant={zoom === z ? 'primary' : 'secondary'} onClick={() => setZoom(z)}>
            {z === 'tuan' ? 'Tuần' : 'Tháng'}
          </Button>
        ))}
        <span className="ml-auto flex items-center gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1"><svg width="22" height="8"><line x1="0" y1="4" x2="22" y2="4" stroke="#64748b" strokeWidth="2" /></svg>Chặn cứng</span>
          <span className="inline-flex items-center gap-1"><svg width="22" height="8"><line x1="0" y1="4" x2="22" y2="4" stroke="#64748b" strokeWidth="2" strokeDasharray="4 3" /></svg>Mốc</span>
          <span className="inline-flex items-center gap-1"><svg width="22" height="8"><line x1="0" y1="4" x2="22" y2="4" stroke="#dc2626" strokeWidth="2" /></svg>Đang chặn</span>
        </span>
      </div>
      <div ref={scroller} className="mx-3 overflow-auto rounded-lg border border-slate-200 bg-white md:mx-5" style={{ maxHeight: 'calc(100dvh - 24rem)' }}>
        <div className="relative" style={{ width: leftW + timelineW }}>
          {/* Hàng trục (dính trên) */}
          <div className="sticky top-0 z-20 flex border-b border-slate-200 bg-slate-50" style={{ height: HEAD_H }}>
            <div className="sticky left-0 z-30 shrink-0 border-r border-slate-200 bg-slate-50 px-2 py-2 text-xs font-semibold text-slate-500" style={{ width: leftW }}>
              {mobile ? 'Việc' : GANTT_GROUP_LABELS[url.gom]}
            </div>
            <div className="relative shrink-0" style={{ width: timelineW }}>
              {labelled.map((d) => {
                const p = dayParts(d)
                return (
                  <span
                    key={d}
                    data-axis={d}
                    className="absolute top-0 flex h-full flex-col items-center justify-center text-[11px] leading-tight text-slate-600"
                    style={{ left: xOf(d), width: zoom === 'tuan' ? px : px * 7 }}
                  >
                    {zoom === 'tuan' ? (
                      <>
                        <span className="text-[10px] text-slate-400">{WD[weekdayIndex(d)]}</span>
                        <span className={d === today ? 'font-bold text-red-600' : ''}>{p.d}</span>
                      </>
                    ) : (
                      <span className="self-start pl-1">{String(p.d).padStart(2, '0')}/{String(p.m).padStart(2, '0')}</span>
                    )}
                  </span>
                )
              })}
            </div>
          </div>
          {/* Lưới, hàng và thanh */}
          <div className="relative" style={{ height: bodyH }}>
            {rows.map((r, idx) => {
              const top = rows.slice(0, idx).reduce((n, x) => n + (x.kind === 'group' ? GROUP_H : ROW_H), 0)
              if (r.kind === 'group') {
                return (
                  <div key={r.key} data-gantt-group className="absolute inset-x-0 flex border-b border-slate-200 bg-slate-100" style={{ top, height: GROUP_H }}>
                    <div className="sticky left-0 z-10 flex shrink-0 items-center gap-2 bg-slate-100 px-2 text-xs font-semibold" style={{ width: leftW }}>
                      <span className="truncate">{r.label}</span>
                      <span className="text-slate-500">({r.count})</span>
                    </div>
                  </div>
                )
              }
              const t = r.task!
              const { start, end } = taskSpan(t)
              const x1 = xOf(start)
              const w = Math.max(px * 0.8, (end - start + 1) * px)
              return (
                <div key={r.key} data-gantt-row={t.id} className="absolute inset-x-0 flex border-b border-slate-100" style={{ top, height: ROW_H }}>
                  <div data-gantt-label={t.id} {...tm.hostProps(t.id)} className="sticky left-0 z-10 flex shrink-0 flex-col justify-center overflow-hidden border-r border-slate-200 bg-white px-2" style={{ width: leftW }}>
                    {mobile ? (
                      <button type="button" onClick={() => url.openTask(t.id)} className="text-left text-xs font-semibold text-indigo-700">{t.id}</button>
                    ) : (
                      <>
                        <button type="button" onClick={() => url.openTask(t.id)} className="truncate text-left text-xs font-medium hover:text-indigo-700">
                          <span className="text-slate-500">{t.id}</span> {t.name}
                        </button>
                        <TaskFacts task={t} ctx={ctx} showStatus oneLine />
                      </>
                    )}
                  </div>
                  <div className="relative shrink-0" style={{ width: timelineW }}>
                    {/* R-144b: vệt mờ "Nghỉ" trên hàng của người đang có đơn nghỉ đã duyệt */}
                    {leaveRequests
                      .filter((r) => r.senderId === t.ownerId && isLeaveAbsence(r) && dayNumber(r.to!) >= minDay && dayNumber(r.from!) <= maxDay)
                      .map((r) => {
                        const s = Math.max(dayNumber(r.from!), minDay)
                        const e = Math.min(dayNumber(r.to!), maxDay)
                        return (
                          <span
                            key={r.id}
                            data-gantt-leave={t.ownerId}
                            title={`${personName(t.ownerId)} nghỉ (${r.id})`}
                            className="pointer-events-none absolute inset-y-0 flex items-start justify-center bg-slate-300/40 text-[10px] font-medium text-slate-500"
                            style={{ left: xOf(s), width: (e - s + 1) * px, backgroundImage: 'repeating-linear-gradient(135deg, transparent 0 5px, rgba(100,116,139,.18) 5px 7px)' }}
                          >
                            Nghỉ
                          </span>
                        )
                      })}
                    <button
                      type="button"
                      data-gantt-bar={t.id}
                      title={`${t.id} · ${t.name}${t.due ? '' : ' · chưa có hạn'}`}
                      {...tm.hostProps(t.id)}
                      onClick={() => url.openTask(t.id)}
                      className={`absolute truncate rounded px-1.5 text-left text-[11px] font-medium ${BAR_TONE[t.status]} ${isOverdue(t) ? 'border border-red-500' : ''} ${t.due ? '' : 'border border-dashed border-slate-500 opacity-70'}`}
                      style={{ left: x1, width: w, top: (ROW_H - BAR_H) / 2, height: BAR_H }}
                    >
                      {t.id}
                    </button>
                  </div>
                </div>
              )
            })}
            {/* Vạch hôm nay */}
            <div data-today-line className="pointer-events-none absolute top-0 z-[5] w-px bg-red-500" style={{ left: leftW + xOf(today) + px / 2, height: bodyH }}>
              <span className="absolute -top-0 left-1 rounded bg-red-500 px-1 text-[10px] font-semibold text-white">Hôm nay</span>
            </div>
            {/* Mũi tên phụ thuộc (SVG) */}
            <svg className="pointer-events-none absolute z-[6]" style={{ left: leftW, top: 0 }} width={timelineW} height={bodyH} aria-label="Mũi tên phụ thuộc">
              <defs>
                <marker id="gantt-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L8 4 L0 8 z" fill="#64748b" /></marker>
                <marker id="gantt-arrow-red" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L8 4 L0 8 z" fill="#dc2626" /></marker>
              </defs>
              {deps.map((d) => {
                const a = ctx.byId.get(d.blockerId)!
                const b = ctx.byId.get(d.waitingId)!
                const x1 = xOf(taskSpan(a).end + 1)
                const x2 = xOf(taskSpan(b).start)
                const y1 = y.get(a.id)!
                const y2 = y.get(b.id)!
                const active = isActiveBlocking(d, ctx.byId) && !isClosed(b.status)
                const color = active ? '#dc2626' : '#64748b'
                const c = Math.max(18, Math.abs(x2 - x1) / 2)
                return (
                  <g key={d.id}>
                  <path
                    d={`M ${x1} ${y1} C ${x1 + c} ${y1}, ${x2 - c} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={14}
                    style={{ pointerEvents: 'stroke' }}
                    data-dep-hit={d.id}
                  >
                    <title>{d.type === 'MOC' ? `Mốc: ${d.checkpointLabel ?? ''} (${a.id} → ${b.id})` : `Chặn cứng: ${a.id} → ${b.id}`}</title>
                  </path>
                  <path
                    key={d.id}
                    data-dep={d.id}
                    data-dep-type={d.type}
                    data-dep-active={active ? 'true' : 'false'}
                    d={`M ${x1} ${y1} C ${x1 + c} ${y1}, ${x2 - c} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke={color}
                    strokeWidth={active ? 2 : 1.5}
                    strokeDasharray={d.type === 'MOC' ? '5 4' : undefined}
                    markerEnd={active ? 'url(#gantt-arrow-red)' : 'url(#gantt-arrow)'}
                  >
                  </path>
                  </g>
                )
              })}
            </svg>
          </div>
        </div>
      </div>
    </div>
  )
}
