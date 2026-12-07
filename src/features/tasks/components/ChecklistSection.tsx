import { ExternalLink, ListPlus, Pencil, Plus, Trash2, Unlink } from 'lucide-react'
import { useRef, useState } from 'react'
import { useDispatch, useStore } from '../../../mock/store'
import type { ChecklistItem, Task } from '../../../mock/types'
import { Badge } from '../../../shared/ui/Badge'
import { Button } from '../../../shared/ui/Button'
import { MoreButton, useContextMenu } from '../../../shared/ui/ContextMenu'
import { useToast } from '../../../shared/ui/Toast'
import { personById, personName } from '../../../mock/directory'
import { Avatar } from '../../../shared/ui/Avatar'
import { formatShortDate, fromInputValue, toInputValue } from '../../../shared/format'
import { DateTimeField } from '../../../shared/ui/DateTimeField'
import { STATUS_LABELS, STATUS_TONE } from '../labels'
import { buildSubtask, formatTaskId, subtaskBase, validateTaskName } from '../rules'
import { isOverdue } from '../selectors'
import type { TaskUrlState } from '../useTaskUrlState'
import { PickChildrenDialog, useReparent } from './ParentDialogs'
import { PeoplePicker } from './PeoplePicker'
import { HeadButton, SectionHead } from './SectionHead'

interface RowProps {
  item: ChecklistItem
  editing: boolean
  canConvert: boolean
  onToggle: () => void
  onStartEdit: () => void
  onSaveEdit: (text: string) => void
  onCancelEdit: () => void
  onConvert: () => void
  onDelete: () => void
}

/** Một mục checklist có menu chuột phải / "⋯" (R-101): Chuyển thành việc nhỏ · Xoá. */
function ChecklistRow({ item: c, editing, canConvert, onToggle, onStartEdit, onSaveEdit, onCancelEdit, onConvert, onDelete }: RowProps) {
  const cm = useContextMenu(() => [
    { label: 'Sửa', icon: <Pencil size={14} />, onClick: onStartEdit },
    ...(canConvert ? [{ label: 'Chuyển thành việc nhỏ', icon: <ListPlus size={14} />, onClick: onConvert }] : []),
    { label: 'Xoá', icon: <Trash2 size={14} />, danger: true, onClick: onDelete },
  ])
  return (
    <li onContextMenu={cm.onContextMenu} className="group flex items-center gap-1.5 rounded px-1 hover:bg-slate-50">
      <input type="checkbox" aria-label={`Hoàn thành: ${c.text}`} checked={c.done} onChange={onToggle} />
      {editing ? (
        <input
          autoFocus
          defaultValue={c.text}
          aria-label="Sửa mục checklist"
          className="h-7 min-w-0 flex-1 rounded border border-slate-300 px-1.5 text-sm"
          onBlur={(e) => {
            const v = e.target.value.trim()
            if (v) onSaveEdit(v)
            else onCancelEdit()
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') {
              e.stopPropagation()
              onCancelEdit()
            }
          }}
        />
      ) : (
        <button type="button" onClick={onStartEdit} title={c.text} className={`min-w-0 flex-1 truncate text-left text-sm ${c.done ? 'text-slate-400 line-through' : ''}`}>
          {c.text}
        </button>
      )}
      <span className="-my-0.5 flex"><MoreButton cm={cm} label="Thao tác với mục checklist" /></span>
      {cm.menu}
    </li>
  )
}

/** Một việc nhỏ có menu (R-101): Mở · Xoá việc nhỏ (có xác nhận như gỡ phụ thuộc). */
function SubtaskRow({ sub, url, onRemove }: { sub: Task; url: TaskUrlState; onRemove: () => void }) {
  const [confirming, setConfirming] = useState(false)
  const { detach } = useReparent()
  const cm = useContextMenu(() => [
    { label: 'Mở', icon: <ExternalLink size={14} />, onClick: () => url.openTask(sub.id, true) },
    { label: 'Tách thành việc riêng', icon: <Unlink size={14} />, onClick: () => detach([sub.id]) },
    { label: 'Xoá việc nhỏ', icon: <Trash2 size={14} />, danger: true, onClick: () => setConfirming(true) },
  ])
  return (
    <li onContextMenu={cm.onContextMenu} className="group">
      <div className="flex items-center gap-1">
      <button type="button" onClick={() => url.openTask(sub.id, true)} className="flex min-w-0 flex-1 items-center gap-2 rounded border border-slate-200 bg-white px-2 py-1 text-left text-sm hover:bg-slate-50">
        <span className="shrink-0 font-medium text-slate-500">{sub.id}</span>
        <span title={sub.name} className="min-w-0 flex-1 truncate">{sub.name}</span>
        <span title={personName(sub.ownerId)} className="shrink-0"><Avatar name={personById.get(sub.ownerId)?.name ?? sub.ownerId} id={sub.ownerId} size={20} /></span>
        {sub.due && <span className={`shrink-0 text-xs ${isOverdue(sub) ? 'font-semibold text-red-700' : 'text-slate-500'}`}>{formatShortDate(sub.due)}</span>}
        <Badge tone={STATUS_TONE[sub.status]}>{STATUS_LABELS[sub.status]}</Badge>
      </button>
      <MoreButton cm={cm} label="Thao tác với việc nhỏ" />
      </div>
      {confirming && (
        <div className="mt-1 flex items-center gap-2 rounded bg-red-50 px-2 py-1.5 text-sm">
          Xoá việc nhỏ {sub.id}?
          <Button size="sm" variant="danger" onClick={onRemove}>Xoá</Button>
          <Button size="sm" onClick={() => setConfirming(false)}>Huỷ</Button>
        </div>
      )}
      {cm.menu}
    </li>
  )
}

/** YK-055: thêm việc nhỏ ngay trong chi tiết: tên, người, hạn; Enter để thêm tiếp. */
function SubtaskAdder({ task, onDone }: { task: Task; onDone: () => void }) {
  const { nextTaskNum } = useStore()
  const dispatch = useDispatch()
  const [name, setName] = useState('')
  const [ownerId, setOwnerId] = useState(task.ownerId)
  const [due, setDue] = useState(toInputValue(task.due))
  const [bad, setBad] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const error = name.trim() ? validateTaskName(name) : null
  const ok = !!name.trim() && !error && !bad
  const add = () => {
    if (!ok) return
    dispatch({ type: 'ADD_TASK', task: { ...subtaskBase(task, formatTaskId(nextTaskNum), name.trim(), false), ownerId, due: due ? fromInputValue(due) : '' } })
    setName('')
    input.current?.focus()
  }
  return (
    <div data-subtask-adder className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-2">
      <input
        ref={input}
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) add()
          if (e.key === 'Escape') {
            e.stopPropagation()
            onDone()
          }
        }}
        placeholder="Tên việc nhỏ, Enter để thêm"
        aria-label="Tên việc nhỏ"
        className="h-9 w-full rounded border border-slate-300 bg-white px-2 text-sm"
      />
      {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <PeoplePicker label="Phụ trách việc nhỏ" value={ownerId} onChange={setOwnerId} className="max-w-52 bg-white" />
        <DateTimeField ariaLabel="Hạn việc nhỏ" value={due} onChange={setDue} onValidityChange={setBad} className="w-48 bg-white" />
        <span className="ml-auto flex gap-2">
          <Button size="sm" onClick={onDone}>Xong</Button>
          <Button size="sm" variant="primary" disabled={!ok} onClick={add}>Thêm</Button>
        </span>
      </div>
    </div>
  )
}

const count = (done: number, total: number) => total > 0 && <span data-progress className="ml-1.5 text-xs font-medium text-emerald-700">{done}/{total}</span>

/** YK-061: Việc nhỏ là việc thật (người phụ trách, hạn, trạng thái riêng), tách hẳn khỏi Checklist. Việc nhỏ chỉ một cấp (R-53). */
export function SubtaskSection({ task, url }: { task: Task; url: TaskUrlState }) {
  const { tasks } = useStore()
  const dispatch = useDispatch()
  const [adding, setAdding] = useState(false)
  const [picking, setPicking] = useState(false)
  if (task.parentId) return null
  const subs = tasks.filter((t) => t.parentId === task.id)
  const live = subs.filter((t) => t.status !== 'DA_HUY')
  return (
    <section aria-label="Việc nhỏ" className="space-y-1">
      <SectionHead title={<>Việc nhỏ{count(live.filter((t) => t.status === 'HOAN_THANH').length, live.length)}</>} hint="Phần việc giao cho từng người, có người phụ trách, hạn và trạng thái riêng.">
        <HeadButton data-pick-children title="Đưa việc đã có vào đây" onClick={() => setPicking(true)}><ListPlus size={14} /> Chọn việc có sẵn</HeadButton>
        {!adding && <HeadButton data-add-subtask onClick={() => setAdding(true)}><Plus size={14} /> Thêm việc nhỏ</HeadButton>}
      </SectionHead>
      {subs.length > 0 && (
        <ul className="space-y-1">
          {subs.map((s) => (
            <SubtaskRow key={s.id} sub={s} url={url} onRemove={() => dispatch({ type: 'REMOVE_TASK', id: s.id })} />
          ))}
        </ul>
      )}
      {picking && <PickChildrenDialog parent={task} onClose={() => setPicking(false)} />}
      {adding && <SubtaskAdder task={task} onDone={() => setAdding(false)} />}
    </section>
  )
}

export function ChecklistSection({ task, url }: { task: Task; url: TaskUrlState }) {
  const { tasks, nextTaskNum } = useStore()
  const dispatch = useDispatch()
  const toast = useToast()
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)

  const subs = tasks.filter((t) => t.parentId === task.id)
  const isSub = !!task.parentId

  const setChecklist = (checklist: ChecklistItem[]) => dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { checklist } })

  const addItem = () => {
    const text = draft.trim()
    if (!text) return
    const used = [...task.checklist.map((c) => c.id), ...subs.map((s) => s.fromChecklistItemId ?? '')]
    const next = Math.max(0, ...used.map((id) => Number(id.split('-')[2]) || 0)) + 1
    setChecklist([...task.checklist, { id: `c-${task.id.slice(2)}-${next}`, text, done: false }])
    setDraft('')
  }

  /** R-51 */
  const convert = (item: ChecklistItem) => {
    const id = formatTaskId(nextTaskNum)
    dispatch({ type: 'ADD_TASK', task: buildSubtask(task, item, id) })
    setChecklist(task.checklist.filter((c) => c.id !== item.id))
    toast({ title: `Đã chuyển thành việc nhỏ ${id}`, action: { label: 'Xem việc', onClick: () => url.openTask(id, true) } })
  }

  return (
    <section aria-label="Checklist">
      <SectionHead title={<>Checklist{count(task.checklist.filter((c) => c.done).length, task.checklist.length)}</>} hint="Các bước cần làm của việc này, không giao riêng cho ai.">
        {!adding && <HeadButton onClick={() => setAdding(true)}><Plus size={14} /> Thêm bước</HeadButton>}
      </SectionHead>

      {task.checklist.length > 0 && (
        <ul>
          {task.checklist.map((c) => (
            <ChecklistRow
              key={c.id}
              item={c}
              editing={editingId === c.id}
              canConvert={!isSub}
              onToggle={() => setChecklist(task.checklist.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)))}
              onStartEdit={() => setEditingId(c.id)}
              onSaveEdit={(text) => {
                setChecklist(task.checklist.map((x) => (x.id === c.id ? { ...x, text } : x)))
                setEditingId(null)
              }}
              onCancelEdit={() => setEditingId(null)}
              onConvert={() => convert(c)}
              onDelete={() => setChecklist(task.checklist.filter((x) => x.id !== c.id))}
            />
          ))}
        </ul>
      )}

      {adding ? (
        <div className="flex gap-2">
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) addItem()
              if (e.key === 'Escape') {
                e.stopPropagation()
                setAdding(false)
              }
            }}
            onBlur={() => !draft.trim() && setAdding(false)}
            placeholder="Bước cần làm, Enter để thêm"
            aria-label="Thêm mục checklist"
            className="h-8 min-w-0 flex-1 rounded border border-slate-300 px-2 text-sm"
          />
          <Button size="sm" onClick={addItem} disabled={!draft.trim()}>Thêm</Button>
        </div>
      ) : null}
    </section>
  )
}
