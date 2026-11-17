import { ChevronDown, Eye, Filter, Hourglass, Search, ShieldCheck, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { StatusCode } from '../../../mock/types'
import { Button } from '../../../shared/ui/Button'
import { Popover } from '../../../shared/ui/Popover'
import { STATUS_LABELS, STATUS_ORDER } from '../labels'
import {
  FLAG_LABELS,
  SCOPE_LABELS,
  countFilters,
  type Flag,
  type Scope,
} from '../selectors'
import type { GanttGroup, TaskUrlState } from '../useTaskUrlState'
import { GANTT_GROUP_LABELS } from './TaskGantt'

/** Tên kiểu xem trên nút đổi kiểu xem (R-120). */
export const VIEW_NAMES = { 'danh-sach': 'Danh sách', bang: 'Bảng', lich: 'Lịch', gantt: 'Gantt' } as const

export type ExtraColumn = 'code' | 'unit' | 'progress' | 'assigner'

export const EXTRA_COLUMN_LABELS: Record<ExtraColumn, string> = {
  code: 'Mã việc',
  unit: 'Đơn vị',
  progress: 'Tiến độ',
  assigner: 'Người giao',
}

interface Props {
  url: TaskUrlState
  pinned: { approve: number; blocked: number }
  extra: ExtraColumn[]
  onExtraChange: (cols: ExtraColumn[]) => void
  matchCount: number
  matchRoots: number
}

const toggle = <T,>(list: T[], v: T): T[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

export function TaskToolbar({ url, pinned, extra, onExtraChange, matchCount, matchRoots }: Props) {
  const { filters, setQuery } = url
  const [text, setText] = useState(url.q)

  // Đồng bộ ô tìm khi URL đổi từ bên ngoài (Xoá lọc, Reset).
  const [seenQ, setSeenQ] = useState(url.q)
  if (seenQ !== url.q) {
    setSeenQ(url.q)
    setText(url.q)
  }

  // R-11: debounce 300 ms, replace.
  useEffect(() => {
    if (text === url.q) return
    const id = window.setTimeout(() => setQuery(text), 300)
    return () => window.clearTimeout(id)
  }, [text, url.q, setQuery])

  const n = countFilters(filters)
  const approveOn = filters.scope === 'approve'
  const blockedOn = filters.flags.includes('blocked')
  const chips: { key: string; label: string; remove: () => void }[] = []
  if (filters.scope !== 'all') {
    chips.push({ key: 'scope', label: SCOPE_LABELS[filters.scope], remove: () => url.setFilters({ ...filters, scope: 'all' }) })
  }
  for (const s of filters.statuses) {
    chips.push({ key: `st-${s}`, label: `Trạng thái: ${STATUS_LABELS[s]}`, remove: () => url.setFilters({ ...filters, statuses: filters.statuses.filter((x) => x !== s) }) })
  }
  for (const f of filters.flags) {
    chips.push({ key: `fl-${f}`, label: FLAG_LABELS[f], remove: () => url.setFilters({ ...filters, flags: filters.flags.filter((x) => x !== f) }) })
  }
  if (url.q.trim()) chips.push({ key: 'q', label: `Tìm: "${url.q.trim()}"`, remove: () => url.setQuery('') })

  const pin = (on: boolean, label: string, count: number, icon: React.ReactNode, onClick: () => void) => (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-medium ${
        on ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
      }`}
    >
      {icon}
      {label} ({count})
    </button>
  )

  return (
    <div className="border-b border-slate-200 bg-white px-3 py-2 md:px-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[10rem] flex-1 md:max-w-xs">
          <Search size={16} className="absolute left-2.5 top-2.5 text-slate-400" />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Tìm theo tên hoặc mã việc"
            aria-label="Tìm việc"
            className="h-9 w-full rounded-md border border-slate-300 pl-8 pr-2 text-sm"
          />
        </div>
        {pin(approveOn, 'Chờ tôi duyệt', pinned.approve, <ShieldCheck size={15} />, () =>
          url.setFilters({ ...filters, scope: approveOn ? 'all' : 'approve' }),
        )}
        {pin(blockedOn, 'Bị chặn', pinned.blocked, <Hourglass size={15} />, () =>
          url.setFilters({ ...filters, flags: toggle<Flag>(filters.flags, 'blocked') }),
        )}
        <Popover
          width={300}
          trigger={({ toggle: t }) => (
            <Button size="md" onClick={t} className="h-9">
              <Filter size={15} /> Bộ lọc{n > 0 ? ` (${n})` : ''}
            </Button>
          )}
        >
          {() => (
            <div className="space-y-3 text-sm">
              <fieldset>
                <legend className="mb-1 text-xs font-semibold uppercase text-slate-500">Phạm vi</legend>
                {(Object.keys(SCOPE_LABELS) as Scope[]).map((s) => (
                  <label key={s} className="flex items-center gap-2 py-0.5">
                    <input type="radio" name="scope" checked={filters.scope === s} onChange={() => url.setFilters({ ...filters, scope: s })} />
                    {SCOPE_LABELS[s]}
                  </label>
                ))}
              </fieldset>
              <fieldset>
                <legend className="mb-1 text-xs font-semibold uppercase text-slate-500">Trạng thái</legend>
                {STATUS_ORDER.map((s: StatusCode) => (
                  <label key={s} className="flex items-center gap-2 py-0.5">
                    <input type="checkbox" checked={filters.statuses.includes(s)} onChange={() => url.setFilters({ ...filters, statuses: toggle(filters.statuses, s) })} />
                    {STATUS_LABELS[s]}
                  </label>
                ))}
              </fieldset>
              <fieldset>
                <legend className="mb-1 text-xs font-semibold uppercase text-slate-500">Cờ</legend>
                {(Object.keys(FLAG_LABELS) as Flag[]).map((f) => (
                  <label key={f} className="flex items-center gap-2 py-0.5">
                    <input type="checkbox" checked={filters.flags.includes(f)} onChange={() => url.setFilters({ ...filters, flags: toggle(filters.flags, f) })} />
                    {FLAG_LABELS[f]}
                  </label>
                ))}
              </fieldset>
            </div>
          )}
        </Popover>
        <Popover
          align="right"
          width={180}
          trigger={({ toggle: t }) => (
            <Button size="md" onClick={t} className="h-9" aria-label="Đổi kiểu xem">
              {VIEW_NAMES[url.xem ?? 'danh-sach']} <ChevronDown size={14} />
            </Button>
          )}
        >
          {(close) => (
            <ul>
              {(Object.keys(VIEW_NAMES) as (keyof typeof VIEW_NAMES)[]).map((k) => (
                <li key={k}>
                  <button
                    type="button"
                    data-view-option={k}
                    aria-pressed={(url.xem ?? 'danh-sach') === k}
                    onClick={() => { url.setView(k === 'danh-sach' ? null : k); close() }}
                    className={`w-full rounded px-2 py-1.5 text-left text-sm hover:bg-slate-100 ${(url.xem ?? 'danh-sach') === k ? 'font-semibold text-indigo-700' : ''}`}
                  >
                    {VIEW_NAMES[k]}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Popover>
        <Popover
          align="right"
          width={240}
          trigger={({ toggle: t }) => (
            <Button size="md" onClick={t} className="h-9">
              <Eye size={15} /> Hiển thị
            </Button>
          )}
        >
          {() => (
            <div className="space-y-3 text-sm">
              <fieldset>
                <legend className="mb-1 text-xs font-semibold uppercase text-slate-500">Kiểu xem</legend>
                {([[null, 'Danh sách'], ['bang', 'Bảng'], ['lich', 'Lịch'], ['gantt', 'Gantt']] as const).map(([v, label]) => (
                  <label key={label} className="flex items-center gap-2 py-0.5">
                    <input type="radio" name="xem" checked={url.xem === v} onChange={() => url.setView(v)} /> {label}
                  </label>
                ))}
              </fieldset>
              {url.xem === 'gantt' && (
                <fieldset>
                  <legend className="mb-1 text-xs font-semibold uppercase text-slate-500">Nhóm Gantt theo</legend>
                  {(Object.keys(GANTT_GROUP_LABELS) as GanttGroup[]).map((g) => (
                    <label key={g} className="flex items-center gap-2 py-0.5">
                      <input type="radio" name="gom" checked={url.gom === g} onChange={() => url.setGantt(g)} /> {GANTT_GROUP_LABELS[g]}
                    </label>
                  ))}
                </fieldset>
              )}
              <fieldset>
                <legend className="mb-1 text-xs font-semibold uppercase text-slate-500">Nhóm theo</legend>
                <label className="flex items-center gap-2 py-0.5">
                  <input type="radio" name="nhom" checked={url.nhom === 'du-an'} onChange={() => url.setGroup('du-an')} /> Theo dự án
                </label>
                <label className="flex items-center gap-2 py-0.5">
                  <input type="radio" name="nhom" checked={url.nhom === 'khong'} onChange={() => url.setGroup('khong')} /> Không nhóm
                </label>
              </fieldset>
              <fieldset>
                <legend className="mb-1 text-xs font-semibold uppercase text-slate-500">Cột phụ</legend>
                {(Object.keys(EXTRA_COLUMN_LABELS) as ExtraColumn[]).map((c) => (
                  <label key={c} className="flex items-center gap-2 py-0.5">
                    <input type="checkbox" checked={extra.includes(c)} onChange={() => onExtraChange(toggle(extra, c))} />
                    {EXTRA_COLUMN_LABELS[c]}
                  </label>
                ))}
              </fieldset>
            </div>
          )}
        </Popover>
      </div>
      {chips.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {chips.map((c) => (
            <span key={c.key} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 py-0.5 pl-2.5 pr-1.5 text-xs font-medium text-indigo-800">
              {c.label}
              <button type="button" aria-label={`Bỏ ${c.label}`} onClick={c.remove}>
                <X size={12} />
              </button>
            </span>
          ))}
          <button type="button" onClick={url.clearAll} className="ml-1 text-xs font-medium text-indigo-700 underline">
            Xoá lọc
          </button>
        </div>
      )}
      <p className="mt-2 text-xs text-slate-500" aria-live="polite">
        {matchCount === matchRoots
          ? `${matchCount} việc khớp`
          : n > 0 || url.q.trim()
            ? `${matchRoots} việc khớp (${matchCount} kể cả việc nhỏ)`
            : `${matchRoots} việc (${matchCount} kể cả việc nhỏ)`}
      </p>
    </div>
  )
}
