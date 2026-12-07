import { Check, ChevronDown, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { personById, unitById } from '../../../mock/directory'
import { people } from '../../../mock/people'
import { units } from '../../../mock/units'
import { DEMO_NOW } from '../../../mock/demoToday'
import { useStore } from '../../../mock/store'
import { dayNumber } from '../../../shared/format'
import { leaveBadgeLabel, upcomingLeaves } from '../../hr/leaveRules'
import { PersonName } from '../../people/PersonName'
import { searchPeople } from '../../people/search'
import { Avatar } from '../../../shared/ui/Avatar'
import { Popover } from '../../../shared/ui/Popover'

/** R-76: tên + "đơn vị · mã NV", chip lọc đơn vị phía trên, tìm bỏ dấu. */
export function PeopleList({ selected, onPick }: { selected: string[]; onPick: (id: string) => void }) {
  const { leaveRequests } = useStore()
  const [q, setQ] = useState('')
  const [unit, setUnit] = useState<string | null>(null)
  const list = searchPeople(
    people.filter((p) => !unit || p.unitId === unit),
    q,
  )
  return (
    <div>
      <input
        autoFocus
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Tìm theo tên, username, chữ viết tắt hoặc mã phòng"
        className="mb-2 h-9 w-full rounded-md border border-slate-300 px-2 text-sm"
      />
      <div className="mb-2 flex flex-wrap gap-1">
        <button type="button" onClick={() => setUnit(null)} className={`rounded-full px-2 py-0.5 text-xs ${!unit ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
          Tất cả
        </button>
        {units.filter((u) => people.some((p) => p.unitId === u.id)).map((u) => (
          <button
            key={u.id}
            type="button"
            title={u.name}
            onClick={() => setUnit(unit === u.id ? null : u.id)}
            className={`rounded-full px-2 py-0.5 text-xs ${unit === u.id ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'}`}
          >
            {u.code}
          </button>
        ))}
      </div>
      <ul className="max-h-60 overflow-y-auto">
        {list.length === 0 && <li className="px-2 py-3 text-sm text-slate-500">Không có người phù hợp</li>}
        {list.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => onPick(p.id)} className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-slate-100">
              <span className="min-w-0 flex-1"><PersonName id={p.id} variant="picker" size={28} interactive={false} /></span>
              {(() => {
                const lv = upcomingLeaves(leaveRequests, p.id, dayNumber(DEMO_NOW))
                return lv.length ? <span data-leave-badge={p.id} title={`${lv.map((x) => x.id).join(', ')} · đơn nghỉ đã duyệt`} className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-900">{leaveBadgeLabel(lv)}</span> : null
              })()}
              {selected.includes(p.id) && <Check size={16} className="text-indigo-600" />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function PeoplePicker({
  value,
  onChange,
  className = '',
  label = 'Chọn người',
}: {
  value: string
  onChange: (id: string) => void
  className?: string
  label?: string
}) {
  const person = personById.get(value)
  return (
    <Popover
      trigger={({ toggle }) => (
        <button
          type="button"
          aria-label={label}
          onClick={toggle}
          className={`inline-flex h-9 items-center gap-2 rounded-md border border-slate-300 bg-white px-2 text-sm hover:bg-slate-50 ${className}`}
        >
          {person ? <Avatar name={person.name} id={person.id} size={22} /> : null}
          <span className="truncate" title={person ? unitById.get(person.unitId)?.name : undefined}>{person?.name ?? 'Chọn người'}</span>
          <ChevronDown size={14} className="text-slate-400" />
        </button>
      )}
    >
      {(close) => (
        <PeopleList
          selected={[value]}
          onPick={(id) => {
            onChange(id)
            close()
          }}
        />
      )}
    </Popover>
  )
}

export function PeopleMultiPicker({ value, onChange, label = 'người' }: { value: string[]; onChange: (ids: string[]) => void; label?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {value.map((id) => (
        <span key={id} className="inline-flex items-center gap-1 rounded-full bg-slate-100 py-0.5 pl-1 pr-2 text-xs">
          <PersonName id={id} variant="chip" size={18} />
          <button type="button" aria-label="Bỏ người này" onClick={() => onChange(value.filter((x) => x !== id))}>
            <X size={12} />
          </button>
        </span>
      ))}
      <Popover
        trigger={({ toggle }) => (
          <button type="button" aria-label={`Thêm ${label}`} onClick={toggle} className="inline-flex h-7 items-center gap-1 rounded-full border border-dashed border-slate-300 px-2 text-xs text-slate-600 hover:bg-slate-50">
            <Plus size={12} /> {value.length === 0 && 'Thêm'}
          </button>
        )}
      >
        {() => <PeopleList selected={value} onPick={(id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])} />}
      </Popover>
    </div>
  )
}
