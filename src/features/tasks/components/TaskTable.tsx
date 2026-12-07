import { useTaskMenu } from '../taskMenu'
import { ChevronDown, ChevronRight, ChevronUp, Repeat, SearchX } from 'lucide-react'
import { useState } from 'react'
import { personById, personName } from '../../../mock/directory'
import type { Task } from '../../../mock/types'
import { formatDate } from '../../../shared/format'
import { Avatar } from '../../../shared/ui/Avatar'
import { PersonName } from '../../people/PersonName'
import { Badge } from '../../../shared/ui/Badge'
import { Button } from '../../../shared/ui/Button'
import { EmptyState } from '../../../shared/ui/EmptyState'
import { useIsMobile } from '../../../shared/useMediaQuery'
import { PRIORITY_LABELS, PRIORITY_TONE, STATUS_LABELS, STATUS_TONE } from '../labels'
import { isClosed, progressOf } from '../rules'
import { dependencyCell, isOverdue, taskFlags, taskUnitName, type DataCtx, type Group, type Row, type TaskSort } from '../selectors'
import type { TaskUrlState } from '../useTaskUrlState'
import { DependencyBadge } from './DependencyBadge'
import { TaskSignals } from './TaskSignals'
import { COLUMN_LABELS, COLUMN_ORDER, type TaskColumn } from './TaskToolbar'

interface Props {
  groups: Group[]
  ctx: DataCtx
  /** YK-048: các cột đang bật (luôn có 'title'). */
  columns: TaskColumn[]
  url: TaskUrlState
  active: boolean
  highlightId: string | null
  /** YK-052 */
  sort: TaskSort | null
  onSort: (s: TaskSort | null) => void
}

const WIDTHS: Record<TaskColumn, number> = { title: 320, owner: 190, due: 120, status: 120, priority: 100, deps: 230, code: 90, unit: 150, progress: 120, assigner: 160, coOwners: 150, helpers: 150, followers: 150, start: 110 }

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

/** Đồng phụ trách, Phối hợp, Theo dõi: chồng avatar (tối đa 3) + "+n", tên đầy đủ ở title. */
function FollowersCell({ ids }: { ids: string[] }) {
  if (ids.length === 0) return <span className="text-slate-400">—</span>
  return (
    <span className="inline-flex items-center" title={ids.map(personName).join(', ')} aria-label={ids.map(personName).join(', ')}>
      <span className="flex items-center -space-x-1.5">
        {ids.slice(0, 3).map((id) => (
          <span key={id} className="rounded-full ring-2 ring-white"><Avatar name={personById.get(id)?.name ?? id} id={id} size={22} /></span>
        ))}
      </span>
      {ids.length > 3 && <span className="ml-1 text-xs text-slate-500">+{ids.length - 3}</span>}
    </span>
  )
}

function DueCell({ task }: { task: Task }) {
  const over = isOverdue(task)
  if (!task.due) return <span className="text-slate-400">Chưa có hạn</span>
  return (
    <div className={over ? 'font-medium text-red-700' : ''}>
      {formatDate(task.due)}
      {over && <span className="block text-xs">Quá hạn</span>}
    </div>
  )
}

export function TaskTable({ groups, ctx, columns, url, active, highlightId, sort, onSort }: Props) {
  const mobile = useIsMobile()
  const [toggled, setToggled] = useState<Set<string>>(new Set())
  const cols = COLUMN_ORDER.filter((c) => c === 'title' || columns.includes(c))
  // Mốc bên trái của panel việc (Drawer.measure): cột Phụ trách, ẩn thì cột đầu tiên sau Công việc.
  const anchorCol = cols.includes('owner') ? 'owner' : cols[1]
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

  // YK-069: dòng đang thu gọn thì gộp cả tệp, trao đổi của việc nhỏ.
  const under = (row: Row) => (
    <div className="flex flex-wrap items-center gap-x-2">
      {toggleBtn(row)}
      <TaskSignals url={url} tasks={[row.task, ...(isExpanded(row.task.id) ? [] : row.children.map((c) => c.task))]} />
    </div>
  )

  if (mobile) {
    return (
      <div className="space-y-4 px-3 py-3">
        {groups.map((g) => (
          <section key={g.id}>
            {g.title && <h3 className="mb-2 text-sm font-semibold text-slate-700">{g.title}{g.rows.length > 0 && <span className="ml-2 text-xs font-normal text-slate-500">{groupStats(g, ctx)}</span>}</h3>}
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
                    <p className="flex flex-wrap items-center gap-x-1 text-xs text-slate-500">{t.id} · <PersonName id={t.ownerId} variant="inline" interactive={false} /> · {t.due ? `Hạn ${formatDate(t.due)}` : 'Chưa có hạn'}{t.repeat && !t.repeatNextId && <Repeat size={12} aria-label="Lặp lại" />}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Badge tone={STATUS_TONE[t.status]}>{STATUS_LABELS[t.status]}</Badge>
                      <Badge tone={PRIORITY_TONE[t.priority]}>{PRIORITY_LABELS[t.priority]}</Badge>
                      {isOverdue(t) && <Badge tone="bg-red-100 text-red-800">Quá hạn</Badge>}
                    </div>
                    <div className="mt-2">
                      <DependencyBadge lines={dependencyCell(t, ctx)} />
                    </div>
                    {under(row)}
                  </article>
                )
              })}
            </div>
          </section>
        ))}
      </div>
    )
  }

  const widths = cols.map((c) => WIDTHS[c])
  const total = widths.reduce((a, b) => a + b, 0)
  const colSpan = widths.length + 1

  const cell = (c: TaskColumn, t: Task, child: boolean, row: Row) => {
    switch (c) {
      case 'title':
        return (
          <td key={c} className={`px-3 py-2 ${child ? 'pl-8' : ''}`}>
            <p className="font-medium">{child && <span className="mr-1 text-slate-400">↳</span>}{t.name}{t.repeat && !t.repeatNextId && <Repeat size={13} aria-label="Lặp lại" className="ml-1 inline text-indigo-600" />}</p>
            {t.parentId && !child && <p className="text-xs text-slate-500">Việc nhỏ của {t.parentId}{ctx.byId.get(t.parentId) ? ` · ${ctx.byId.get(t.parentId)!.name}` : ''}</p>}
            {under(row)}
          </td>
        )
      case 'owner':
        return <td key={c} className="px-3 py-2"><PersonName id={t.ownerId} variant="row" size={26} /></td>
      case 'due':
        return <td key={c} className="px-3 py-2"><DueCell task={t} /></td>
      case 'status':
        return <td key={c} className="px-3 py-2"><Badge tone={STATUS_TONE[t.status]}>{STATUS_LABELS[t.status]}</Badge></td>
      case 'priority':
        return <td key={c} className="px-3 py-2"><Badge tone={PRIORITY_TONE[t.priority]}>{PRIORITY_LABELS[t.priority]}</Badge></td>
      case 'deps':
        return <td key={c} className="px-3 py-2"><DependencyBadge lines={dependencyCell(t, ctx)} /></td>
      default:
        return (
          <td key={c} className="px-3 py-2 text-slate-700">
            {c === 'code' && t.id}
            {c === 'unit' && taskUnitName(t)}
            {c === 'progress' && <ProgressCell task={t} ctx={ctx} />}
            {c === 'assigner' && <PersonName id={t.assignerId} variant="chip" size={20} />}
            {c === 'coOwners' && <FollowersCell ids={t.coOwnerIds ?? []} />}
            {c === 'helpers' && <FollowersCell ids={t.helperIds ?? []} />}
            {c === 'followers' && <FollowersCell ids={t.followerIds} />}
            {c === 'start' && formatDate(t.startDate)}
          </td>
        )
    }
  }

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
          {cols.map((c) => (
            <th key={c} data-col={c} aria-sort={sort?.col === c ? (sort.desc ? 'descending' : 'ascending') : undefined} data-col-owner={c === anchorCol ? '' : undefined} className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100 px-3 py-2 text-left text-xs font-semibold uppercase text-slate-600">
              <button
                type="button"
                data-sort={c}
                title="Bấm để sắp xếp"
                onClick={() => onSort(sort?.col !== c ? { col: c, desc: false } : sort.desc ? null : { col: c, desc: true })}
                className={`inline-flex items-center gap-0.5 text-left uppercase hover:text-indigo-700 ${sort?.col === c ? 'text-indigo-700' : ''}`}
              >
                {COLUMN_LABELS[c]}
                {sort?.col === c && (sort.desc ? <ChevronDown size={13} /> : <ChevronUp size={13} />)}
              </button>
            </th>
          ))}
          <th className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100" />
        </tr>
      </thead>
      <tbody>
        {groups.map((g) => (
          <GroupRows key={g.id} g={g} ctx={ctx} colSpan={colSpan}>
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
                    if (e.key === 'Enter' && e.target === e.currentTarget) open(t)
                    else tm.hostProps(t.id).onKeyDown(e)
                  }}
                  className={`cursor-pointer border-b border-slate-100 ${tm.isSelected(t.id) ? 'bg-indigo-100' : 'bg-white'} align-top hover:bg-indigo-50/50 ${row.muted ? 'opacity-60' : ''} ${highlightId === t.id ? 'row-flash' : ''}`}
                >
                  {cols.map((c) => cell(c, t, child, row))}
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

/** YK-052: số việc đang mở, quá hạn, nghẽn của nhóm (tính cả việc nhỏ khớp). */
function groupStats(g: Group, ctx: DataCtx): string {
  const open = g.rows.flatMap((r) => [r, ...r.children]).filter((r) => !r.muted && !isClosed(r.task.status)).map((r) => r.task)
  const over = open.filter(isOverdue).length
  const stuck = open.filter((t) => taskFlags(t, ctx).blocked).length
  return [`${open.length} đang mở`, over ? `${over} quá hạn` : '', stuck ? `${stuck} nghẽn` : ''].filter(Boolean).join(' · ')
}

function GroupRows({ g, ctx, colSpan, children }: { g: Group; ctx: DataCtx; colSpan: number; children: React.ReactNode }) {
  return (
    <>
      {g.title && (
        <tr>
          <td colSpan={colSpan} className="bg-slate-50 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
            {g.title} <span className="font-normal text-slate-400">· {g.rows.length}</span>
            {g.rows.some((r) => [r, ...r.children].some((x) => !x.muted && !isClosed(x.task.status))) && <span data-group-stats className="ml-2 font-normal normal-case text-slate-500">{groupStats(g, ctx)}</span>}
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
