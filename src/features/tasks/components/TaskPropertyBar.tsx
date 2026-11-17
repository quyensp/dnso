import { CalendarClock, ChevronDown, Flag } from 'lucide-react'
import { useState } from 'react'
import { personById, personName } from '../../../mock/directory'
import { useDispatch, useStore } from '../../../mock/store'
import type { Priority, StatusCode, Task } from '../../../mock/types'
import { formatDateTime, fromInputValue, toInputValue } from '../../../shared/format'
import { Avatar } from '../../../shared/ui/Avatar'
import { Badge } from '../../../shared/ui/Badge'
import { Button } from '../../../shared/ui/Button'
import { Popover } from '../../../shared/ui/Popover'
import { PRIORITY_LABELS, PRIORITY_ORDER, PRIORITY_TONE, STATUS_LABELS, STATUS_ORDER, STATUS_TONE } from '../labels'
import { isOverdue } from '../selectors'
import { progressOf, statusPatch } from '../rules'
import { PeoplePicker } from './PeoplePicker'

function DueChip({ task }: { task: Task }) {
  const dispatch = useDispatch()
  const [value, setValue] = useState(toInputValue(task.due))
  const over = isOverdue(task)
  return (
    <Popover
      width={260}
      trigger={({ toggle }) => (
        <button
          type="button"
          onClick={() => { setValue(toInputValue(task.due)); toggle() }}
          className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-2 text-sm ${over ? 'border-red-300 bg-red-50 text-red-800' : 'border-slate-300 bg-white hover:bg-slate-50'}`}
        >
          <CalendarClock size={15} />
          {formatDateTime(task.due)}
          {over && <span className="text-xs font-semibold">· Quá hạn</span>}
        </button>
      )}
    >
      {(close) => (
        <div className="space-y-2">
          <input type="datetime-local" aria-label="Hạn" value={value} onChange={(e) => setValue(e.target.value)} className="h-9 w-full rounded border border-slate-300 px-2 text-sm" />
          <div className="flex justify-end gap-2">
            <Button size="sm" onClick={close}>Huỷ</Button>
            <Button
              size="sm"
              variant="primary"
              disabled={!value}
              onClick={() => {
                dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { due: fromInputValue(value) } })
                close()
              }}
            >
              Lưu
            </Button>
          </div>
        </div>
      )}
    </Popover>
  )
}

function OptionChip<T extends string>({
  label,
  tone,
  options,
  onPick,
  ariaLabel,
}: {
  label: string
  tone: string
  options: { value: T; label: string }[]
  onPick: (v: T) => void
  ariaLabel: string
}) {
  return (
    <Popover
      width={180}
      trigger={({ toggle }) => (
        <button type="button" aria-label={ariaLabel} onClick={toggle} className={`inline-flex h-9 items-center gap-1 rounded-md px-2.5 text-sm font-medium ${tone}`}>
          {label} <ChevronDown size={14} />
        </button>
      )}
    >
      {(close) => (
        <ul>
          {options.map((o) => (
            <li key={o.value}>
              <button type="button" onClick={() => { onPick(o.value); close() }} className="w-full rounded px-2 py-1.5 text-left text-sm hover:bg-slate-100">
                {o.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Popover>
  )
}

/** R-40: chip sửa nhanh; chỉ nhận giá trị hợp lệ. */
export function TaskPropertyBar({ task }: { task: Task }) {
  const { tasks } = useStore()
  const dispatch = useDispatch()
  const progress = progressOf(task, tasks)
  const roles: { role: string; id: string }[] = [
    { role: 'Người giao', id: task.assignerId },
    ...(task.approverId ? [{ role: 'Người duyệt', id: task.approverId }] : []),
    ...task.followerIds.map((id) => ({ role: 'Theo dõi', id })),
  ]
  const others = [...new Set(roles.map((r) => r.id))].map((id) => ({
    id,
    roles: roles.filter((r) => r.id === id).map((r) => r.role).join(', '),
  }))

  return (
    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white/95 px-4 py-2 backdrop-blur">
      <OptionChip<StatusCode>
        ariaLabel="Trạng thái"
        label={STATUS_LABELS[task.status]}
        tone={STATUS_TONE[task.status]}
        options={STATUS_ORDER.map((s) => ({ value: s, label: STATUS_LABELS[s] }))}
        onPick={(s) => dispatch({ type: 'UPDATE_TASK', id: task.id, patch: statusPatch(task, s) })}
      />
      <PeoplePicker label="Phụ trách" value={task.ownerId} onChange={(id) => dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { ownerId: id } })} />
      <DueChip task={task} />
      <OptionChip<Priority>
        ariaLabel="Ưu tiên"
        label={PRIORITY_LABELS[task.priority]}
        tone={PRIORITY_TONE[task.priority]}
        options={PRIORITY_ORDER.map((p) => ({ value: p, label: PRIORITY_LABELS[p] }))}
        onPick={(p) => dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { priority: p } })}
      />
      {progress && (
        <Badge tone="bg-emerald-50 text-emerald-800" title="Tiến độ">
          <Flag size={11} /> {progress.done}/{progress.total}
        </Badge>
      )}
      <span className="ml-auto flex items-center -space-x-1.5">
        {others.map((o) => (
          <span key={o.id} title={`${o.roles}: ${personName(o.id)}`} className="rounded-full ring-2 ring-white">
            <Avatar name={personById.get(o.id)?.name ?? o.id} id={o.id} size={24} />
          </span>
        ))}
      </span>
    </div>
  )
}
