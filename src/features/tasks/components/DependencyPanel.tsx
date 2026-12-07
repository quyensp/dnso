import { ExternalLink, Hourglass, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useDispatch, useStore } from '../../../mock/store'
import type { Dependency, DepType, Task } from '../../../mock/types'
import { DEMO_NOW } from '../../../mock/demoToday'
import { daysSince } from '../../../shared/format'
import { Button } from '../../../shared/ui/Button'
import { MoreButton, useContextMenu } from '../../../shared/ui/ContextMenu'
import { DEP_LABELS, DEP_ORDER } from '../labels'
import {
  describeForBlocker,
  describeForWaiting,
  impactOf,
  isClosed,
  isSatisfied,
  isActiveBlocking,
  sinceText,
  toTaskMap,
  validateRelation,
} from '../rules'
import { isStuck } from '../selectors'
import type { TaskUrlState } from '../useTaskUrlState'
import { DepTypeBadge, toneClass } from './DependencyBadge'
import { DependencyAdder } from './DependencyAdder'
import { StuckDialog } from './StuckDialog'

function RelationRow({ dep, task, url }: { dep: Dependency; task: Task; url: TaskUrlState }) {
  const { tasks, dependencies } = useStore()
  const dispatch = useDispatch()
  const byId = toTaskMap(tasks)
  const asWaiting = dep.waitingId === task.id
  const otherId = asWaiting ? dep.blockerId : dep.waitingId
  const other = byId.get(otherId)
  const { text, tone } = asWaiting ? describeForWaiting(dep, byId) : describeForBlocker(dep, byId)
  const sat = isSatisfied(dep, byId)
  const showSince = isActiveBlocking(dep, byId) && !isClosed(byId.get(dep.waitingId)?.status ?? 'MOI')
  const blockerTask = byId.get(dep.blockerId)

  const [confirming, setConfirming] = useState(false)
  const [editing, setEditing] = useState(false)
  const [type, setType] = useState<DepType>(dep.type)
  const [label, setLabel] = useState(dep.checkpointLabel ?? '')

  const cm = useContextMenu(() => [
    ...(other ? [{ label: 'Mở', icon: <ExternalLink size={14} />, onClick: () => url.openTask(other.id, true) }] : []),
    { label: 'Đổi loại', icon: <Pencil size={14} />, onClick: () => setEditing(true) },
    { label: 'Gỡ', icon: <Trash2 size={14} />, danger: true, onClick: () => setConfirming(true) },
  ])

  const editError = editing ? validateRelation(dependencies, dep.blockerId, dep.waitingId, type, dep.id) : null
  const editInvalid = !!editError || (type === 'MOC' && !label.trim())

  return (
    <li onContextMenu={cm.onContextMenu} className="group rounded-lg border border-slate-200 bg-white p-2.5 text-sm">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${toneClass(tone)}`}>{text}</span>
        <DepTypeBadge type={dep.type} />
        {showSince && <span className="text-xs text-slate-600">{sinceText(dep)}</span>}
        <span className="ml-auto"><MoreButton cm={cm} label="Thao tác với phụ thuộc" /></span>
      </div>
      {other && (
        <button type="button" onClick={() => url.openTask(other.id, true)} className="mt-1 block max-w-full truncate text-left text-indigo-700 hover:underline">
          {other.id} · {other.name}
        </button>
      )}
      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
        {!asWaiting && dep.type === 'MOC' && !sat && blockerTask && !isClosed(blockerTask.status) && (
          <Button size="sm" onClick={() => dispatch({ type: 'UPDATE_DEP', id: dep.id, patch: { checkpointSatisfied: true } })}>
            Đánh dấu đã đạt mốc
          </Button>
        )}
        {!editing && !confirming && (
          <>
            <button type="button" className="text-slate-600 underline" onClick={() => setEditing(true)}>Đổi loại</button>
            <button type="button" className="text-red-700 underline" onClick={() => setConfirming(true)}>Gỡ</button>
          </>
        )}
        {confirming && (
          <span className="flex items-center gap-2">
            Gỡ?
            <Button size="sm" variant="danger" onClick={() => dispatch({ type: 'REMOVE_DEP', id: dep.id })}>Gỡ</Button>
            <Button size="sm" onClick={() => setConfirming(false)}>Huỷ</Button>
          </span>
        )}
      </div>
      {editing && (
        <div className="mt-2 space-y-2 rounded bg-slate-50 p-2">
          <select aria-label="Loại phụ thuộc" value={type} onChange={(e) => setType(e.target.value as DepType)} className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-sm">
            {DEP_ORDER.map((d) => <option key={d} value={d}>{DEP_LABELS[d]}</option>)}
          </select>
          {type === 'MOC' && (
            <input aria-label="Nhãn mốc" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Nhãn mốc (bắt buộc)" className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-sm" />
          )}
          {editError && <p role="alert" className="text-xs font-medium text-red-700">{editError}</p>}
          <div className="flex justify-end gap-2">
            <Button size="sm" onClick={() => { setEditing(false); setType(dep.type); setLabel(dep.checkpointLabel ?? '') }}>Huỷ</Button>
            <Button
              size="sm"
              variant="primary"
              disabled={editInvalid}
              onClick={() => {
                dispatch({
                  type: 'UPDATE_DEP',
                  id: dep.id,
                  patch: {
                    type,
                    checkpointLabel: type === 'MOC' ? label.trim() : undefined,
                    checkpointSatisfied: type === 'MOC' ? (dep.checkpointSatisfied ?? false) : undefined,
                  },
                })
                setEditing(false)
              }}
            >
              Lưu
            </Button>
          </div>
        </div>
      )}
      {cm.menu}
    </li>
  )
}

export function DependencyPanel({ task, url }: { task: Task; url: TaskUrlState }) {
  const { tasks, dependencies } = useStore()
  const dispatch = useDispatch()
  const [adding, setAdding] = useState(false)
  const [reporting, setReporting] = useState(false)
  const byId = toTaskMap(tasks)
  const rows = dependencies.filter((d) => d.waitingId === task.id || d.blockerId === task.id)
  const impact = impactOf(task.id, dependencies, byId)

  return (
    <section aria-label="Phụ thuộc" className="space-y-2">
      <h3 className="text-sm font-semibold text-slate-800">Phụ thuộc</h3>
      {impact.count > 0 && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">
          Gây nghẽn {impact.count} việc của {impact.people} người
        </p>
      )}
      {isStuck(task) && (
        <div data-stuck className="flex flex-wrap items-center gap-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <span className="min-w-0 flex-1 break-words"><strong>⏳ Chờ:</strong> {task.stuck!.note} <span className="text-xs">· {daysSince(task.stuck!.since)} ngày</span></span>
          <Button size="sm" onClick={() => dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { stuck: undefined } })}>Gỡ báo nghẽn</Button>
        </div>
      )}
      {rows.length > 0 && (
        <ul className="space-y-2">
          {rows.map((d) => <RelationRow key={d.id} dep={d} task={task} url={url} />)}
        </ul>
      )}
      {adding ? (
        <DependencyAdder
          selfId={task.id}
          tasks={tasks}
          relations={dependencies}
          onCancel={() => setAdding(false)}
          onAdd={(rel) => {
            dispatch({ type: 'ADD_DEP', dep: { ...rel, checkpointSatisfied: rel.type === 'MOC' ? false : undefined } })
            setAdding(false)
          }}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setAdding(true)}>
            <Plus size={14} /> Thêm phụ thuộc
          </Button>
          {!isStuck(task) && !isClosed(task.status) && (
            <Button size="sm" onClick={() => setReporting(true)}>
              <Hourglass size={14} /> Báo nghẽn
            </Button>
          )}
        </div>
      )}
      {reporting && <StuckDialog onClose={() => setReporting(false)} onSave={(note) => dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { stuck: { note, since: DEMO_NOW } } })} />}
    </section>
  )
}
