import { CalendarClock, CalendarCheck, ChevronDown, Plus, Repeat, Users, X } from 'lucide-react'
import { useState } from 'react'
import { personById } from '../../../mock/directory'
import { useDispatch } from '../../../mock/store'
import type { Priority, StatusCode, Task } from '../../../mock/types'
import { formatDate, formatDateTime, formatShortDateTime, fromInputValue, isBefore, toInputValue } from '../../../shared/format'
import { Avatar } from '../../../shared/ui/Avatar'
import { PersonName } from '../../people/PersonName'
import { Button } from '../../../shared/ui/Button'
import { DateTimeField } from '../../../shared/ui/DateTimeField'
import { Popover } from '../../../shared/ui/Popover'
import { PRIORITY_LABELS, PRIORITY_ORDER, PRIORITY_TONE, STATUS_LABELS, STATUS_ORDER, STATUS_TONE } from '../labels'
import { isOverdue } from '../selectors'
import { setTeam, statusPatch, teamOf, TEAM_ROLES, type TeamRole } from '../rules'
import { REPEAT_LABELS } from '../repeat'
import { PeopleList, PeoplePicker } from './PeoplePicker'

function DueChip({ task }: { task: Task }) {
  const dispatch = useDispatch()
  const [value, setValue] = useState(toInputValue(task.due))
  const [bad, setBad] = useState(false)
  const over = isOverdue(task)
  return (
    <Popover
      width={260}
      trigger={({ toggle }) => (
        <button
          type="button"
          title={task.due ? formatDateTime(task.due) : undefined}
          onClick={() => { setValue(toInputValue(task.due)); toggle() }}
          className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2 text-sm ${over ? 'border-red-300 bg-red-50 text-red-800' : 'border-slate-300 bg-white hover:bg-slate-50'}`}
        >
          <CalendarClock size={15} />
          <span className="text-xs text-slate-500">Hạn</span> {task.due ? formatShortDateTime(task.due) : 'chưa có'}
          {over && <span className="text-xs font-semibold">· Quá hạn</span>}
        </button>
      )}
    >
      {(close) => (
        <div className="space-y-2">
          <DateTimeField ariaLabel="Hạn" value={value} onChange={setValue} onValidityChange={setBad} />
          <div className="flex justify-end gap-2">
            {task.due && (
              <button
                type="button"
                data-clear-due
                className="mr-auto text-xs text-slate-600 underline"
                onClick={() => {
                  dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { due: '' } })
                  close()
                }}
              >
                Bỏ hạn
              </button>
            )}
            <Button size="sm" onClick={close}>Huỷ</Button>
            <Button
              size="sm"
              variant="primary"
              disabled={!value || bad}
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

/** R-104: chip Bắt đầu, sửa inline; sau Hạn thì cảnh báo vàng nhưng vẫn lưu được. */
function StartChip({ task }: { task: Task }) {
  const dispatch = useDispatch()
  const [value, setValue] = useState(toInputValue(task.startDate))
  const [bad, setBad] = useState(false)
  const after = (iso: string) => isBefore(task.due, iso)
  const warn = after(task.startDate)
  return (
    <span className="inline-flex flex-col items-start">
    <Popover
      width={270}
      trigger={({ toggle }) => (
        <button
          type="button"
          aria-label="Bắt đầu"
          title={warn ? 'Ngày bắt đầu sau hạn' : formatDateTime(task.startDate)}
          onClick={() => { setValue(toInputValue(task.startDate)); toggle() }}
          className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2 text-sm ${warn ? "border-amber-300 bg-amber-50 text-amber-900" : "border-slate-300 bg-white hover:bg-slate-50"}`}
        >
          <CalendarCheck size={15} />
          <span className="text-xs text-slate-500">Bắt đầu</span> {formatShortDateTime(task.startDate)}
        </button>
      )}
    >
      {(close) => (
        <div className="space-y-2">
          <DateTimeField ariaLabel="Ngày bắt đầu" value={value} onChange={setValue} onValidityChange={setBad} />
          {value && after(fromInputValue(value)) && <p className="rounded bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900">Ngày bắt đầu sau hạn</p>}
          <div className="flex justify-end gap-2">
            <Button size="sm" onClick={close}>Huỷ</Button>
            <Button size="sm" variant="primary" disabled={!value || bad} onClick={() => { dispatch({ type: "UPDATE_TASK", id: task.id, patch: { startDate: fromInputValue(value) } }); close() }}>
              Lưu
            </Button>
          </div>
        </div>
      )}
    </Popover>
    {warn && <span data-start-warning className="mt-0.5 text-[11px] font-medium leading-tight text-amber-800">Ngày bắt đầu sau hạn</span>}
    </span>
  )
}

/** YK-053: việc lặp lại; dừng lặp ngay tại đây. */
function RepeatChip({ task }: { task: Task }) {
  const dispatch = useDispatch()
  const r = task.repeat
  if (!r || task.repeatNextId) return null
  return (
    <Popover
      width={250}
      trigger={({ toggle }) => (
        <button type="button" data-repeat-chip onClick={toggle} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2 text-sm hover:bg-slate-50">
          <Repeat size={15} /> {REPEAT_LABELS[r.every]}
        </button>
      )}
    >
      {(close) => (
        <div className="space-y-2 text-sm">
          <p>Xong việc này thì hệ thống tạo việc kỳ sau{r.until ? `, đến hết ${formatDate(r.until)}` : ''}.</p>
          {!task.due && <p className="text-xs text-amber-800">Việc chưa có hạn nên chưa lặp được.</p>}
          <Button
            size="sm"
            onClick={() => {
              dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { repeat: undefined } })
              close()
            }}
          >
            Dừng lặp
          </Button>
        </div>
      )}
    </Popover>
  )
}

/** R-105: bấm số người liên quan → vai trò + Đã xem lúc … / Chưa xem. YK-050, YK-064: thêm, gỡ theo từng vai trò. */
export function RelatedPeople({ task }: { task: Task }) {
  const dispatch = useDispatch()
  const [adding, setAdding] = useState<TeamRole | null>(null)
  const team = teamOf(task)
  const put = (key: TeamRole, ids: string[]) => dispatch({ type: 'UPDATE_TASK', id: task.id, patch: setTeam(team, key, ids, task.ownerId) })
  const roles: { role: string; id: string }[] = [
    { role: "Phụ trách", id: task.ownerId },
    { role: "Người giao", id: task.assignerId },
    ...(task.approverId ? [{ role: "Người duyệt", id: task.approverId }] : []),
    ...TEAM_ROLES.flatMap((r) => team[r.key].map((id) => ({ role: r.label, id }))),
  ]
  const held = (id: string) => TEAM_ROLES.find((r) => team[r.key].includes(id))
  const others = [...new Set(roles.map((r) => r.id))].map((id) => ({
    id,
    roles: roles.filter((r) => r.id === id).map((r) => r.role).join(", "),
    viewedAt: task.viewedBy.find((v) => v.personId === id)?.at,
  }))
  return (
    <Popover
      align="right"
      width={330}
      trigger={({ toggle }) => (
        <button type="button" aria-label="Người liên quan" onClick={() => { setAdding(null); toggle() }} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2 text-sm hover:bg-slate-50">
          <Users size={15} /> {others.length}
          <span className="flex items-center -space-x-1.5">
            {others.slice(0, 4).map((o) => (
              <span key={o.id} className="rounded-full ring-2 ring-white"><Avatar name={personById.get(o.id)?.name ?? o.id} id={o.id} size={20} /></span>
            ))}
          </span>
        </button>
      )}
    >
      {() => (
        <>
        <ul aria-label="Người liên quan" className="space-y-2">
          {others.map((o) => (
            <li key={o.id} className="flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1">
                <PersonName id={o.id} variant="row" size={26} />
                <span className="block pl-9 text-xs text-slate-500">{o.roles}</span>
              </span>
              <span className={o.viewedAt ? "text-xs text-emerald-700" : "text-xs text-slate-400"}>
                {o.viewedAt ? "Đã xem " + formatShortDateTime(o.viewedAt) : "Chưa xem"}
              </span>
              {held(o.id) ? (
                <button type="button" aria-label={`Gỡ ${personById.get(o.id)?.name ?? o.id} khỏi vai trò ${held(o.id)!.label}`} title={`Gỡ khỏi vai trò ${held(o.id)!.label}`} onClick={() => put(held(o.id)!.key, team[held(o.id)!.key].filter((x) => x !== o.id))} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600">
                  <X size={14} />
                </button>
              ) : <span className="w-[22px] shrink-0" />}
            </li>
          ))}
        </ul>
        <div className="mt-2 border-t border-slate-100 pt-2">
          {adding ? (
            <>
              <p className="mb-1 text-xs font-semibold text-slate-600">Thêm người {TEAM_ROLES.find((r) => r.key === adding)!.label.toLowerCase()}</p>
              <PeopleList selected={team[adding]} onPick={(id) => { if (!team[adding].includes(id)) put(adding, [...team[adding], id]); setAdding(null) }} />
            </>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {TEAM_ROLES.map((r) => <Button key={r.key} size="sm" title={r.hint} onClick={() => setAdding(r.key)}><Plus size={14} /> {r.label}</Button>)}
            </div>
          )}
        </div>
        </>
      )}
    </Popover>
  )
}

export function OptionChip<T extends string>({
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
        <button type="button" aria-label={ariaLabel} onClick={toggle} className={`inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-sm font-medium ${tone}`}>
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
  const dispatch = useDispatch()

  return (
    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-1.5 border-b border-slate-200 bg-white/95 px-4 py-1.5 backdrop-blur">
      <OptionChip<StatusCode>
        ariaLabel="Trạng thái"
        label={STATUS_LABELS[task.status]}
        tone={STATUS_TONE[task.status]}
        options={STATUS_ORDER.map((s) => ({ value: s, label: STATUS_LABELS[s] }))}
        onPick={(s) => dispatch({ type: 'UPDATE_TASK', id: task.id, patch: statusPatch(task, s) })}
      />
      <PeoplePicker className="!h-8 max-w-44" label="Phụ trách" value={task.ownerId} onChange={(id) => dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { ownerId: id, coOwnerIds: task.coOwnerIds?.filter((x) => x !== id), helperIds: task.helperIds?.filter((x) => x !== id) } })} />
      <StartChip task={task} />
      <DueChip task={task} />
      <RepeatChip task={task} />
      <OptionChip<Priority>
        ariaLabel="Ưu tiên"
        label={PRIORITY_LABELS[task.priority]}
        tone={PRIORITY_TONE[task.priority]}
        options={PRIORITY_ORDER.map((p) => ({ value: p, label: PRIORITY_LABELS[p] }))}
        onPick={(p) => dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { priority: p } })}
      />
    </div>
  )
}
