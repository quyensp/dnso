import { CheckCircle2, FileSearch, Undo2, XCircle } from 'lucide-react'
import { useRef, type KeyboardEvent } from 'react'
import type { LeaveRequest } from '../../mock/leaveRequests'
import { formatShortDate } from '../../shared/format'
import { useIsMobile } from '../../shared/useMediaQuery'
import { Badge } from '../../shared/ui/Badge'
import { Button } from '../../shared/ui/Button'
import { MoreButton, useContextMenu, type MenuItem } from '../../shared/ui/ContextMenu'
import { EmptyState } from '../../shared/ui/EmptyState'
import { PersonName } from '../people/PersonName'
import { GROUP_LABELS, LEAVE_STATUS_LABELS, LEAVE_STATUS_TONE, TYPE_LABELS, canWithdraw, describePeriod, formatAmount, isApproverOf } from './leaveRules'
import { useLeaveActions } from './useLeaveActions'

export type ExtraCol = 'created' | 'reason' | 'handover'
export const EXTRA_LABELS: Record<ExtraCol, string> = { created: 'Ngày gửi', reason: 'Lý do', handover: 'Người nhận bàn giao' }
const EXTRA_ORDER: ExtraCol[] = ['created', 'reason', 'handover']
const EXTRA_WIDTH: Record<ExtraCol, number> = { created: 110, reason: 260, handover: 170 }

interface Handlers {
  actorId: string
  onOpen: (r: LeaveRequest) => void
  onReject: (r: LeaveRequest) => void
  onWithdraw: (r: LeaveRequest) => void
}

const typeText = (r: LeaveRequest) => (r.type === 'DE_NGHI' ? `Đề nghị · ${r.group ? GROUP_LABELS[r.group] : 'Khác'}` : TYPE_LABELS[r.type])

/**
 * R-146/R-148: menu của dòng đơn. Mở — Duyệt · Từ chối (người duyệt) — Thu hồi (người gửi, chữ đỏ, luôn xác nhận).
 * Chỉ có "Mở" thì không mở menu riêng (R-148 mục 6).
 */
function useRowMenu(r: LeaveRequest, h: Handlers) {
  const { approve } = useLeaveActions(h.actorId)
  const cm = useContextMenu(() => {
    // R-148: Mở — Duyệt · Từ chối… — Thu hồi (chữ đỏ, luôn cuối); vạch ngăn giữa các nhóm.
    const items: MenuItem[] = [{ label: 'Mở', shortcut: 'Enter', icon: <FileSearch size={14} />, onClick: () => h.onOpen(r) }]
    if (isApproverOf(r, h.actorId)) {
      items.push({ separator: true })
      items.push({ label: 'Duyệt', icon: <CheckCircle2 size={14} />, onClick: () => approve(r) })
      items.push({ label: 'Từ chối…', icon: <XCircle size={14} />, onClick: () => h.onReject(r) })
    }
    if (canWithdraw(r, h.actorId)) {
      items.push({ separator: true })
      items.push({ label: 'Thu hồi', icon: <Undo2 size={14} />, danger: true, onClick: () => h.onWithdraw(r) })
    }
    return items
  })
  const multi = isApproverOf(r, h.actorId) || canWithdraw(r, h.actorId)
  const press = useRef<number | undefined>(undefined)
  const bind = multi
    ? {
        onContextMenu: cm.onContextMenu,
        onTouchStart: (e: React.TouchEvent) => {
          const t = e.touches[0]
          window.clearTimeout(press.current)
          press.current = window.setTimeout(() => cm.openAt(t.clientX, t.clientY), 500)
        },
        onTouchEnd: () => window.clearTimeout(press.current),
        onTouchMove: () => window.clearTimeout(press.current),
      }
    : {}
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Enter') h.onOpen(r)
    else if (multi && (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10'))) {
      e.preventDefault()
      const b = e.currentTarget.getBoundingClientRect()
      cm.openAt(b.left + 24, b.top + b.height / 2)
    }
  }
  return { cm, multi, bind, onKeyDown }
}

function SenderCell({ r }: { r: LeaveRequest }) {
  return (
    <div className="min-w-0">
      <PersonName id={r.senderId} variant="chip" size={24} />
      <p className="mt-0.5 pl-[30px] text-xs text-slate-500">
        <span data-leave-code>{r.id}</span>
      </p>
    </div>
  )
}

interface RowProps extends Handlers {
  r: LeaveRequest
  selectable: boolean
  selected: boolean
  onToggle: (id: string) => void
  cols: ExtraCol[]
  showSelect: boolean
  highlighted: boolean
}

function Row({ r, selectable, selected, onToggle, cols, showSelect, highlighted, ...h }: RowProps) {
  const { cm, multi, bind, onKeyDown } = useRowMenu(r, h)
  return (
    <tr
      data-leave-id={r.id}
      tabIndex={0}
      onClick={() => h.onOpen(r)}
      onKeyDown={onKeyDown}
      {...bind}
      className={`group cursor-pointer border-b border-slate-100 align-top hover:bg-indigo-50/50 ${highlighted ? 'bg-indigo-50' : 'bg-white'}`}
    >
      {showSelect && (
        <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
          {selectable && <input type="checkbox" aria-label={`Chọn ${r.id}`} checked={selected} onChange={() => onToggle(r.id)} />}
        </td>
      )}
      <td className="px-3 py-2"><SenderCell r={r} /></td>
      <td className="px-3 py-2">{typeText(r)}</td>
      <td className="px-3 py-2 text-slate-700">{r.type === 'DE_NGHI' ? '—' : describePeriod(r)}</td>
      <td className="px-3 py-2 tabular-nums">{formatAmount(r)}</td>
      <td className="px-3 py-2"><PersonName id={r.approverId} variant="chip" size={22} /></td>
      <td className="px-3 py-2"><Badge tone={LEAVE_STATUS_TONE[r.status]}>{LEAVE_STATUS_LABELS[r.status]}</Badge></td>
      {cols.map((c) => (
        <td key={c} className="px-3 py-2 text-slate-700">
          {c === 'created' && formatShortDate(r.createdAt)}
          {c === 'reason' && <span className="line-clamp-2">{r.reason}</span>}
          {c === 'handover' && (r.handoverId ? <PersonName id={r.handoverId} variant="chip" size={20} /> : '—')}
        </td>
      ))}
      <td className="w-10 px-1 py-2 text-right" onClick={(e) => e.stopPropagation()}>
        {multi && <MoreButton cm={cm} />}
        {cm.menu}
      </td>
    </tr>
  )
}

function Card({ r, selectable, selected, onToggle, highlighted, ...h }: Omit<RowProps, 'cols' | 'showSelect'>) {
  const { cm, multi, bind, onKeyDown } = useRowMenu(r, h)
  return (
    <article
      data-leave-id={r.id}
      tabIndex={0}
      onClick={() => h.onOpen(r)}
      onKeyDown={onKeyDown}
      {...bind}
      className={`group cursor-pointer rounded-lg border bg-white p-3 ${highlighted ? 'border-indigo-400' : 'border-slate-200'}`}
    >
      <div className="flex items-start gap-2">
        {selectable && (
          <span onClick={(e) => e.stopPropagation()} className="pt-0.5">
            <input type="checkbox" aria-label={`Chọn ${r.id}`} checked={selected} onChange={() => onToggle(r.id)} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{typeText(r)}{r.type !== 'DE_NGHI' ? ` · ${describePeriod(r)}` : ''}</p>
          <p className="flex flex-wrap items-center gap-x-1 text-xs text-slate-500">
            {r.id} · <PersonName id={r.senderId} variant="inline" interactive={false} /> · {formatAmount(r)}
          </p>
        </div>
        <span onClick={(e) => e.stopPropagation()}>
          {multi && <MoreButton cm={cm} alwaysVisible />}
          {cm.menu}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Badge tone={LEAVE_STATUS_TONE[r.status]}>{LEAVE_STATUS_LABELS[r.status]}</Badge>
        <span className="text-xs text-slate-500">Duyệt: <PersonName id={r.approverId} variant="inline" interactive={false} /></span>
      </div>
    </article>
  )
}

interface TableProps extends Handlers {
  rows: LeaveRequest[]
  cols: ExtraCol[]
  selected: Set<string>
  eligible: Set<string>
  highlightId: string | null
  onToggle: (id: string) => void
  onToggleAll: () => void
  active: boolean
  onClear: () => void
  onNew: () => void
}

export function LeaveTable({ rows, cols, selected, eligible, highlightId, onToggle, onToggleAll, active, onClear, onNew, ...h }: TableProps) {
  const mobile = useIsMobile()
  const showSelect = eligible.size > 0
  if (rows.length === 0) {
    return (
      <EmptyState
        title={active ? 'Không có đơn nào khớp' : 'Chưa có đơn nào'}
        description={active ? 'Thử đổi từ khoá hoặc bỏ bớt điều kiện lọc.' : 'Bấm Gửi đơn để xin nghỉ hoặc gửi đề nghị.'}
        action={active ? <Button variant="primary" onClick={onClear}>Xoá lọc</Button> : <Button variant="primary" onClick={onNew}>Gửi đơn</Button>}
      />
    )
  }
  if (mobile) {
    return (
      <div className="space-y-2 px-3 py-3">
        {rows.map((r) => (
          <Card key={r.id} r={r} selectable={eligible.has(r.id)} selected={selected.has(r.id)} onToggle={onToggle} highlighted={highlightId === r.id} {...h} />
        ))}
      </div>
    )
  }
  const extra = EXTRA_ORDER.filter((c) => cols.includes(c))
  const widths = [...(showSelect ? [40] : []), 250, 190, 190, 120, 190, 120, ...extra.map((c) => EXTRA_WIDTH[c])]
  const total = widths.reduce((a, b) => a + b, 0) + 40
  const th = 'sticky top-0 z-10 border-b border-slate-200 bg-slate-100 px-3 py-2 text-left text-xs font-semibold uppercase text-slate-600'
  const allOn = eligible.size > 0 && [...eligible].every((id) => selected.has(id))
  return (
    <table className="table-fixed border-collapse text-sm" style={{ width: '100%', minWidth: total }}>
      <colgroup>
        {widths.map((w, i) => <col key={i} style={{ width: w }} />)}
        <col style={{ width: 40 }} />
      </colgroup>
      <thead>
        <tr>
          {showSelect && (
            <th className={th}>
              <input type="checkbox" aria-label="Chọn tất cả đơn chờ duyệt" checked={allOn} onChange={onToggleAll} />
            </th>
          )}
          {['Người gửi', 'Loại', 'Thời gian', 'Số ngày/giờ'].map((x) => <th key={x} className={th}>{x}</th>)}
          <th data-col-owner="" className={th}>Người duyệt</th>
          <th className={th}>Trạng thái</th>
          {extra.map((c) => <th key={c} className={th}>{EXTRA_LABELS[c]}</th>)}
          <th className={th} />
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <Row key={r.id} r={r} selectable={eligible.has(r.id)} selected={selected.has(r.id)} onToggle={onToggle} cols={extra} showSelect={showSelect} highlighted={highlightId === r.id} {...h} />
        ))}
      </tbody>
    </table>
  )
}
