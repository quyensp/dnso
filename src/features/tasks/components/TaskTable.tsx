import { useTaskMenu } from '../taskMenu'
import { ChevronDown, ChevronRight, SearchX } from 'lucide-react'
import { useState } from 'react'
import { unitNameOfPerson } from '../../../mock/directory'
import type { Task } from '../../../mock/types'
import { formatDate } from '../../../shared/format'
import { PersonName } from '../../people/PersonName'
import { Badge } from '../../../shared/ui/Badge'
import { Button } from '../../../shared/ui/Button'
import { EmptyState } from '../../../shared/ui/EmptyState'
import { useIsMobile } from '../../../shared/useMediaQuery'
import { PRIORITY_LABELS, PRIORITY_TONE, STATUS_LABELS, STATUS_TONE } from '../labels'
import { progressOf } from '../rules'
import { dependencyCell, isOverdue, type DataCtx, type Group, type Row } from '../selectors'
import type { TaskUrlState } from '../useTaskUrlState'
import { DependencyBadge } from './DependencyBadge'
import type { ExtraColumn } from './TaskToolbar'

interface Props {
  groups: Group[]
  ctx: DataCtx
  extra: ExtraColumn[]
  url: TaskUrlState
  active: boolean
  highlightId: string | null
}

const CORE_WIDTHS = [320, 190, 120, 120, 100, 230]
const EXTRA_WIDTHS: Record<ExtraColumn, number> = { code: 90, unit: 150, progress: 120, assigner: 160 }
const EXTRA_ORDER: ExtraColumn[] = ['code', 'unit', 'progress', 'assigner']

function ProgressCell({ task, ctx }: { task: Task; ctx: DataCtx }) {
  const p = progressOf(task, ctx.tasks)
  if (!p) return <span className="text-slate-400">—</span>
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full bg-emerald-500" style={{ width: `${(p.done / p.total) * 100}%` }} />
      </div>
      <span className="text-xs text-slate-600">{p.done}/{p.total}</span>
    </div>
  )
}

function DueCell({ task }: { task: Task }) {
  const over = isOverdue(task)
  return (
    <div className={over ? 'font-medium text-red-700' : ''}>
      {formatDate(task.due)}
      {over && <span className="block text-xs">Quá hạn</span>}
    </div>
  )
}

export function TaskTable({ groups, ctx, extra, url, active, highlightId }: Props) {
  const mobile = useIsMobile()
  const [toggled, setToggled] = useState<Set<string>>(new Set())
  const cols = EXTRA_ORDER.filter((c) => extra.includes(c))
  const totalRows = groups.reduce((n, g) => n + g.rows.length, 0)

  const isExpanded = (id: string) => (active ? !toggled.has(id) : toggled.has(id))
  const flip = (id: string) =>
    setToggled((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  if (totalRows === 0 && active) {
    return (
      <EmptyState
        icon={<SearchX size={40} />}
        title="Không có việc nào khớp"
        description="Thử đổi từ khoá hoặc bỏ bớt điều kiện lọc."
        action={<Button variant="primary" onClick={url.clearAll}>Xoá lọc</Button>}
      />
    )
  }

  const tm = useTaskMenu()
  const open = (t: Task) => url.openTask(t.id)
  const click = (t: Task, e: React.MouseEvent) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) { e.preventDefault(); tm.select(t.id, e); return }
    if (tm.selected.length) tm.clear()
    open(t)
  }

  const flatten = (row: Row): { row: Row; child: boolean }[] => [
    { row, child: false },
    ...(isExpanded(row.task.id) ? row.children.map((c) => ({ row: c, child: true })) : []),
  ]

  const toggleBtn = (row: Row) =>
    row.children.length > 0 ? (
      <button
        type="button"
        aria-expanded={isExpanded(row.task.id)}
        onClick={(e) => {
          e.stopPropagation()
          flip(row.task.id)
        }}
        className="mt-0.5 inline-flex items-center gap-0.5 text-xs text-slate-500 hover:text-slate-800"
      >
        {isExpanded(row.task.id) ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        {row.children.length} việc nhỏ
      </button>
    ) : null

  if (mobile) {
    return (
      <div className="space-y-4 px-3 py-3">
        {groups.map((g) => (
          <section key={g.id}>
            {g.title && <h3 className="mb-2 text-sm font-semibold text-slate-700">{g.title}</h3>}
            {g.rows.length === 0 && <p className="rounded-md bg-white px-3 py-3 text-sm text-slate-500">{g.emptyLabel}</p>}
            <div className="space-y-2">
              {g.rows.flatMap(flatten).map(({ row, child }) => {
                const t = row.task
                return (
                  <article
                    key={t.id}
                    data-task-id={t.id}
                    data-selected={tm.isSelected(t.id) || undefined}
                    {...tm.hostProps(t.id)}
                    onClick={(e) => click(t, e)}
                    className={`cursor-pointer rounded-lg border bg-white p-3 ${tm.isSelected(t.id) ? 'border-indigo-500 ring-1 ring-indigo-300' : 'border-slate-200'} ${child ? 'ml-4' : ''} ${row.muted ? 'opacity-60' : ''} ${highlightId === t.id ? 'row-flash' : ''}`}
                  >
                    <p className="text-sm font-semibold">{t.name}</p>
                    <p className="flex flex-wrap items-center gap-x-1 text-xs text-slate-500">{t.id} · <PersonName id={t.ownerId} variant="inline" interactive={false} /> · Hạn {formatDate(t.due)}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Badge tone={STATUS_TONE[t.status]}>{STATUS_LABELS[t.status]}</Badge>
                      <Badge tone={PRIORITY_TONE[t.priority]}>{PRIORITY_LABELS[t.priority]}</Badge>
                      {isOverdue(t) && <Badge tone="bg-red-100 text-red-800">Quá hạn</Badge>}
                    </div>
                    <div className="mt-2">
                      <DependencyBadge lines={dependencyCell(t, ctx)} />
                    </div>
                    {toggleBtn(row)}
                  </article>
                )
              })}
            </div>
          </section>
        ))}
      </div>
    )
  }

  const widths = [...CORE_WIDTHS, ...cols.map((c) => EXTRA_WIDTHS[c])]
  const total = widths.reduce((a, b) => a + b, 0)
  const colSpan = widths.length + 1

  return (
    <table className="table-fixed border-collapse text-sm" style={{ width: '100%', minWidth: total }}>
      <colgroup>
        {widths.map((w, i) => (
          <col key={i} style={{ width: w }} />
        ))}
        <col />
      </colgroup>
      <thead>
        <tr>
          {['Công việc', 'Phụ trách', 'Hạn', 'Trạng thái', 'Ưu tiên', 'Phụ thuộc'].concat(cols.map((c) => ({ code: 'Mã việc', unit: 'Đơn vị', progress: 'Tiến độ', assigner: 'Người giao' })[c])).map((h) => (
            <th key={h} data-col-owner={h === 'Phụ trách' ? '' : undefined} className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100 px-3 py-2 text-left text-xs font-semibold uppercase text-slate-600">
              {h}
            </th>
          ))}
          <th className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100" />
        </tr>
      </thead>
      <tbody>
        {groups.map((g) => (
          <GroupRows key={g.id} g={g} colSpan={colSpan}>
            {g.rows.flatMap(flatten).map(({ row, child }) => {
              const t = row.task
              return (
                <tr
                  key={t.id}
                  data-task-id={t.id}
                  tabIndex={0}
                  data-selected={tm.isSelected(t.id) || undefined}
                  {...tm.hostProps(t.id)}
                  onClick={(e) => click(t, e)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') open(t)
                    else tm.hostProps(t.id).onKeyDown(e)
                  }}
                  className={`cursor-pointer border-b border-slate-100 ${tm.isSelected(t.id) ? 'bg-indigo-100' : 'bg-white'} align-top hover:bg-indigo-50/50 ${row.muted ? 'opacity-60' : ''} ${highlightId === t.id ? 'row-flash' : ''}`}
                >
                  <td className={`px-3 py-2 ${child ? 'pl-8' : ''}`}>
                    <p className="font-medium">{child && <span className="mr-1 text-slate-400">↳</span>}{t.name}</p>
                    {toggleBtn(row)}
                  </td>
                  <td className="px-3 py-2">
                    <PersonName id={t.ownerId} variant="row" size={26} />
                  </td>
                  <td className="px-3 py-2"><DueCell task={t} /></td>
                  <td className="px-3 py-2"><Badge tone={STATUS_TONE[t.status]}>{STATUS_LABELS[t.status]}</Badge></td>
                  <td className="px-3 py-2"><Badge tone={PRIORITY_TONE[t.priority]}>{PRIORITY_LABELS[t.priority]}</Badge></td>
                  <td className="px-3 py-2"><DependencyBadge lines={dependencyCell(t, ctx)} /></td>
                  {cols.map((c) => (
                    <td key={c} className="px-3 py-2 text-slate-700">
                      {c === 'code' && t.id}
                      {c === 'unit' && unitNameOfPerson(t.ownerId)}
                      {c === 'progress' && <ProgressCell task={t} ctx={ctx} />}
                      {c === 'assigner' && <PersonName id={t.assignerId} variant="chip" size={20} />}
                    </td>
                  ))}
                  <td />
                </tr>
              )
            })}
          </GroupRows>
        ))}
      </tbody>
    </table>
  )
}

function GroupRows({ g, colSpan, children }: { g: Group; colSpan: number; children: React.ReactNode }) {
  return (
    <>
      {g.title && (
        <tr>
          <td colSpan={colSpan} className="bg-slate-50 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
            {g.title} <span className="font-normal text-slate-400">· {g.rows.length}</span>
          </td>
        </tr>
      )}
      {g.rows.length === 0 && g.emptyLabel && (
        <tr>
          <td colSpan={colSpan} className="bg-white px-3 py-3 text-sm italic text-slate-500">{g.emptyLabel}</td>
        </tr>
      )}
      {children}
    </>
  )
}
