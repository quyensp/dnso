import { ChevronDown, Eye, Filter, Hourglass, Search, ShieldCheck, UserCheck, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { personById } from '../../../mock/directory'
import type { StatusCode } from '../../../mock/types'
import { Button } from '../../../shared/ui/Button'
import { Popover } from '../../../shared/ui/Popover'
import { myRole } from '../../roles/roles'
import { STATUS_LABELS, STATUS_ORDER } from '../labels'
import { FLAG_LABELS, SCOPE_LABELS, countFilters, type Flag, type Scope, type Filters } from '../selectors'
import type { StatCard } from '../viewStats'
import type { GanttGroup, TaskUrlState } from '../useTaskUrlState'
import { GANTT_GROUP_LABELS } from './TaskGantt'

/** Tên kiểu xem trên nút đổi kiểu xem (R-120). */
export const VIEW_NAMES = { 'danh-sach': 'Danh sách', bang: 'Bảng', lich: 'Lịch', gantt: 'Gantt' } as const

/**
 * YK-046: mọi cột bảng Danh sách hiện được ("Cột hiển thị" trong Hiển thị, kiểu chọn cột ở menu xem của Jira/Asana).
 * Thứ tự ở đây là thứ tự cột trong bảng. "Công việc" luôn hiện, không tắt được.
 */
export type TaskColumn = 'title' | 'owner' | 'due' | 'status' | 'priority' | 'deps' | 'code' | 'unit' | 'progress' | 'assigner' | 'followers' | 'start'

export const COLUMN_ORDER: TaskColumn[] = ['title', 'owner', 'due', 'status', 'priority', 'deps', 'code', 'unit', 'progress', 'assigner', 'followers', 'start']

export const COLUMN_LABELS: Record<TaskColumn, string> = {
  title: 'Công việc',
  owner: 'Phụ trách',
  due: 'Hạn',
  status: 'Trạng thái',
  priority: 'Ưu tiên',
  deps: 'Phụ thuộc',
  code: 'Mã việc',
  unit: 'Đơn vị',
  progress: 'Tiến độ',
  assigner: 'Người giao',
  followers: 'Người phối hợp',
  start: 'Ngày bắt đầu',
}

/** Mặc định = bố cục cũ: 6 cột chính, không cột phụ. */
export const DEFAULT_COLUMNS: TaskColumn[] = ['title', 'owner', 'due', 'status', 'priority', 'deps']

interface Props {
  url: TaskUrlState
  pinned: { approve: number; blocked: number; own: number }
  columns: TaskColumn[]
  onColumnsChange: (cols: TaskColumn[]) => void
  /** Thẻ mobile không có cột: ẩn mục chọn cột. */
  showColumns: boolean
}

const toggle = <T,>(list: T[], v: T): T[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

/**
 * R-120a: hàng điều khiển gọn, cao 32px: ô tìm (co giãn, ≥ 200px) · 2 nút ghim · Bộ lọc · đổi kiểu xem · Hiển thị.
 * Tiêu đề và nút chính nằm cùng hàng ở TaskListPage; mobile: một hàng cuộn ngang.
 */
export function TaskToolbar({ url, pinned, columns, onColumnsChange, showColumns }: Props) {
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
  const role = myRole()
  const ownOn = filters.scope === 'own'

  // Mobile: hàng cuộn ngang, hai mép mờ dần báo còn nút ở phía đó.
  const scroller = useRef<HTMLDivElement>(null)
  const [edge, setEdge] = useState({ left: false, right: false })
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const read = () => setEdge((p) => {
      const n = { left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 }
      return p.left === n.left && p.right === n.right ? p : n
    })
    read()
    el.addEventListener('scroll', read, { passive: true })
    window.addEventListener('resize', read)
    return () => {
      el.removeEventListener('scroll', read)
      window.removeEventListener('resize', read)
    }
  })

  const pin = (on: boolean, label: string, count: number, icon: React.ReactNode, onClick: () => void) => (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`order-first inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-3 md:order-none text-sm font-medium ${
        on ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
      }`}
    >
      {icon}
      {label} ({count})
    </button>
  )

  return (
    <div className="relative min-w-0 flex-1">
    <div ref={scroller} data-toolbar className="flex min-w-0 items-center gap-2 overflow-x-auto md:overflow-visible">
      <div className="relative min-w-[200px] flex-1 shrink-0">
        <Search size={16} className="absolute left-2.5 top-2 text-slate-400" />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Tìm theo tên hoặc mã việc"
          aria-label="Tìm việc"
          className="h-8 w-full rounded-md border border-slate-300 pl-8 pr-2 text-sm"
        />
      </div>
      {/* R-136: ghim mặc định theo vai trò. Lãnh đạo, Trưởng phòng: Chờ tôi duyệt · Bị chặn; Chuyên viên: Tôi phụ trách · Bị chặn */}
      {role === 'CHUYEN_VIEN'
        ? pin(ownOn, 'Tôi phụ trách', pinned.own, <UserCheck size={15} />, () => url.setFilters({ ...filters, scope: ownOn ? 'all' : 'own' }))
        : pin(approveOn, 'Chờ tôi duyệt', pinned.approve, <ShieldCheck size={15} />, () => url.setFilters({ ...filters, scope: approveOn ? 'all' : 'approve' }))}
      {pin(blockedOn, 'Điểm nghẽn', pinned.blocked, <Hourglass size={15} />, () => url.setFilters({ ...filters, flags: toggle<Flag>(filters.flags, 'blocked') }))}
      <Popover
        width={300}
        trigger={({ toggle: t }) => (
          <Button size="sm" onClick={t} className="shrink-0 whitespace-nowrap">
            <Filter size={15} /> Bộ lọc{n > 0 ? ` (${n})` : ''}
          </Button>
        )}
      >
        {() => (
          <div className="space-y-3 text-sm">
            <fieldset>
              <legend className="mb-1 text-xs font-semibold uppercase text-slate-500">Phạm vi</legend>
              {(Object.keys(SCOPE_LABELS) as Scope[]).filter((s) => s !== 'unit' || role === 'TRUONG_PHONG').map((s) => (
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
          <Button size="sm" onClick={t} className="min-w-[7.5rem] shrink-0 justify-between whitespace-nowrap" aria-label="Đổi kiểu xem">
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
                  onClick={() => {
                    url.setView(k === 'danh-sach' ? null : k)
                    close()
                  }}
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
          <Button size="sm" onClick={t} className="shrink-0 whitespace-nowrap">
            <Eye size={15} /> Hiển thị
          </Button>
        )}
      >
        {() => (
          <div className="space-y-3 text-sm">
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
            {showColumns && (url.xem ?? 'danh-sach') === 'danh-sach' && (
              <fieldset data-col-chooser>
                <legend className="mb-1 text-xs font-semibold uppercase text-slate-500">Cột hiển thị</legend>
                {COLUMN_ORDER.map((c) => (
                  <label key={c} className={`flex items-center gap-2 py-0.5 ${c === 'title' ? 'text-slate-500' : ''}`}>
                    <input
                      type="checkbox"
                      data-col-toggle={c}
                      checked={c === 'title' || columns.includes(c)}
                      disabled={c === 'title'}
                      onChange={() => onColumnsChange(COLUMN_ORDER.filter((x) => x === 'title' || (x === c ? !columns.includes(c) : columns.includes(x))))}
                    />
                    {COLUMN_LABELS[c]}
                  </label>
                ))}
                <button
                  type="button"
                  data-col-default
                  disabled={columns.length === DEFAULT_COLUMNS.length && DEFAULT_COLUMNS.every((c) => columns.includes(c))}
                  onClick={() => onColumnsChange(DEFAULT_COLUMNS)}
                  className="mt-1 text-sm font-medium text-indigo-700 hover:underline disabled:cursor-default disabled:text-slate-400 disabled:no-underline"
                >
                  Về mặc định
                </button>
              </fieldset>
            )}
          </div>
        )}
      </Popover>
    </div>
    {edge.left && <span data-fade="left" aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-white to-transparent md:hidden" />}
    {edge.right && <span data-fade="right" aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-white to-transparent md:hidden" />}
    </div>
  )
}

/** Chip lọc đang bật (tìm, phạm vi, trạng thái, cờ, người, phòng). */
export function activeChips(url: TaskUrlState): { key: string; label: string; remove: () => void }[] {
  const { filters } = url
  const chips: { key: string; label: string; remove: () => void }[] = []
  if (filters.scope !== 'all') chips.push({ key: 'scope', label: SCOPE_LABELS[filters.scope], remove: () => url.setFilters({ ...filters, scope: 'all' }) })
  for (const s of filters.statuses) {
    chips.push({ key: `st-${s}`, label: `Trạng thái: ${STATUS_LABELS[s]}`, remove: () => url.setFilters({ ...filters, statuses: filters.statuses.filter((x) => x !== s) }) })
  }
  for (const f of filters.flags) chips.push({ key: `fl-${f}`, label: FLAG_LABELS[f], remove: () => url.setFilters({ ...filters, flags: filters.flags.filter((x) => x !== f) }) })
  if (filters.owner) chips.push({ key: 'owner', label: `Phụ trách: ${personById.get(filters.owner)?.name ?? filters.owner}`, remove: () => url.setFilters({ ...filters, owner: undefined }) })
  if (filters.unit) chips.push({ key: 'unit', label: `Phòng: ${filters.unit}`, remove: () => url.setFilters({ ...filters, unit: undefined }) })
  if (filters.accept) chips.push({ key: 'acc', label: 'Kết quả chờ nghiệm thu', remove: () => url.setFilters({ ...filters, accept: undefined }) })
  if (url.q.trim()) chips.push({ key: 'q', label: `Tìm: "${url.q.trim()}"`, remove: () => url.setQuery('') })
  return chips
}

/**
 * R-120a: một dòng tóm tắt ≤ 24px thay cho 3 thẻ số: "16 việc · 15 đang mở · 2 quá hạn" (Gantt: "… việc trong khoảng ·
 * … nhóm · … quá hạn"); từng mục bấm được là bộ lọc; chip lọc đang bật nằm cùng dòng. Không có "Bị chặn" (đã có nút ghim).
 */
export function ViewSummary({ url, cards, total, onApply }: { url: TaskUrlState; cards: StatCard[]; total: number; onApply: (f: Filters) => void }) {
  const chips = activeChips(url)
  const items = cards.filter((c) => c.key !== 'bi-chan')
  const gantt = url.xem === 'gantt'
  return (
    <div data-view-stats className="flex h-6 min-w-0 items-center gap-1.5 overflow-x-auto whitespace-nowrap text-xs text-slate-600" aria-live="polite">
      <span data-summary-total className="shrink-0 font-semibold text-slate-800">
        {gantt ? '' : `${total} việc`}
      </span>
      {items.map((c, i) => {
        const text = gantt ? (c.key === 'khoang' ? 'việc trong khoảng' : c.key === 'nhom' ? 'nhóm' : 'quá hạn') : c.key === 'mo' ? 'đang mở' : 'quá hạn'
        const body = (
          <>
            <span className="font-semibold">{c.count}</span> {text}
          </>
        )
        return (
          <span key={c.key} className="inline-flex shrink-0 items-center gap-1.5">
            {(i > 0 || !gantt) && <span aria-hidden>·</span>}
            {c.next ? (
              <button type="button" data-stat={c.key} aria-pressed={c.on} onClick={() => onApply(c.next!)} className={`rounded px-1 hover:bg-slate-100 ${c.on ? 'bg-indigo-50 font-semibold text-indigo-800' : ''}`}>
                {body}
              </button>
            ) : (
              <span data-stat={c.key}>{body}</span>
            )}
          </span>
        )
      })}
      {chips.map((c) => (
        <span key={c.key} className="inline-flex shrink-0 items-center gap-1 rounded-full bg-indigo-50 py-0 pl-2 pr-1 text-xs font-medium text-indigo-800">
          {c.label}
          <button type="button" aria-label={`Bỏ ${c.label}`} onClick={c.remove}>
            <X size={12} />
          </button>
        </span>
      ))}
      {chips.length > 0 && (
        <button type="button" onClick={url.clearAll} className="shrink-0 font-medium text-indigo-700 underline">
          Xoá lọc
        </button>
      )}
    </div>
  )
}
