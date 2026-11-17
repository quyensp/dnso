import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { DEMO_NOW, ME } from '../../mock/demoToday'
import { useDispatch, useStore } from '../../mock/store'
import { projects } from '../../mock/projects'
import type { ChecklistItem, Priority, Task } from '../../mock/types'
import { addMinutes, formatDateTime, fromInputValue, isBefore, toInputValue } from '../../shared/format'
import { Button } from '../../shared/ui/Button'
import { Modal } from '../../shared/ui/Modal'
import { DependencyAdder, type NewRelation } from './components/DependencyAdder'
import { PeopleMultiPicker, PeoplePicker } from './components/PeoplePicker'
import { PRIORITY_LABELS, PRIORITY_ORDER } from './labels'
import { describeRelationSentence, formatTaskId, validateTaskName } from './rules'

type Group = 'time' | 'desc' | 'project' | 'output' | 'people' | 'checklist' | 'deps'

const GROUPS: { key: Group; label: string }[] = [
  { key: 'time', label: 'Thời gian' },
  { key: 'desc', label: 'Mô tả' },
  { key: 'project', label: 'Dự án' },
  { key: 'output', label: 'Kết quả phải đạt' },
  { key: 'people', label: 'Người phối hợp / theo dõi' },
  { key: 'checklist', label: 'Checklist' },
  { key: 'deps', label: 'Phụ thuộc' },
]

const DEFAULT_DUE = `${toInputValue(DEMO_NOW).slice(0, 10)}T17:00`
/** R-117: chip chọn nhanh Hạn theo thời lượng, tính từ lúc giao. */
const DUE_PRESETS: { label: string; minutes: number }[] = [
  { label: '2 giờ', minutes: 120 },
  { label: '4 giờ', minutes: 240 },
  { label: '1 ngày', minutes: 1440 },
  { label: '3 ngày', minutes: 4320 },
  { label: '1 tuần', minutes: 10080 },
]
const DEFAULT_START = toInputValue(DEMO_NOW)
const DEFAULT_PRIORITY: Priority = 'BINH_THUONG'

/** SCR-P-TASK-003. State cục bộ, R-70…R-76. */
export interface TaskPrefill {
  name: string
  description: string
}

export function NewTaskModal({ onClose, onCreated, prefill }: { onClose: () => void; onCreated: (task: Task, rels: NewRelation[]) => void; prefill?: TaskPrefill }) {
  const { tasks, dependencies, nextTaskNum } = useStore()
  const dispatch = useDispatch()
  const newId = formatTaskId(nextTaskNum)

  const [name, setName] = useState(prefill?.name ?? '')
  const [touched, setTouched] = useState(false)
  const [ownerId, setOwnerId] = useState(ME)
  const [due, setDue] = useState(DEFAULT_DUE)
  const [priority, setPriority] = useState<Priority>(DEFAULT_PRIORITY)
  const [open, setOpen] = useState<Group[]>(prefill ? ['desc'] : [])
  const [description, setDescription] = useState(prefill?.description ?? '')
  const [start, setStart] = useState(DEFAULT_START)
  const [preset, setPreset] = useState<string | null>(null)
  const [projectId, setProjectId] = useState('')
  const [expectedOutput, setExpectedOutput] = useState('')
  const [followerIds, setFollowerIds] = useState<string[]>([])
  const [items, setItems] = useState<string[]>([])
  const [itemDraft, setItemDraft] = useState('')
  const [rels, setRels] = useState<NewRelation[]>([])
  const [adderKey, setAdderKey] = useState(0)
  const [confirming, setConfirming] = useState(false)

  const nameError = validateTaskName(name)
  const pastDue = !!due && isBefore(fromInputValue(due), DEMO_NOW)
  const dirty =
    name.trim() !== (prefill?.name ?? '') ||
    start !== DEFAULT_START ||
    ownerId !== ME ||
    due !== DEFAULT_DUE ||
    priority !== DEFAULT_PRIORITY ||
    description.trim() !== (prefill?.description ?? '').trim() ||
    projectId !== '' ||
    expectedOutput.trim() !== '' ||
    followerIds.length > 0 ||
    items.length > 0 ||
    rels.length > 0

  const requestClose = () => (dirty ? setConfirming(true) : onClose())
  const toggleGroup = (g: Group) => setOpen((o) => (o.includes(g) ? o.filter((x) => x !== g) : [...o, g]))

  const addItem = () => {
    const t = itemDraft.trim()
    if (!t) return
    setItems([...items, t])
    setItemDraft('')
  }

  const submit = () => {
    setTouched(true)
    if (nameError || !due) return
    const checklist: ChecklistItem[] = items.map((text, i) => ({ id: `c-${newId.slice(2)}-${i + 1}`, text, done: false }))
    const task: Task = {
      id: newId,
      name: name.trim(),
      projectId: projectId || undefined,
      ownerId,
      assignerId: ME,
      approverId: ME,
      followerIds,
      status: 'MOI',
      priority,
      due: fromInputValue(due),
      startDate: fromInputValue(start || DEFAULT_START),
      viewedBy: [],
      description: description.trim(),
      expectedOutput: expectedOutput.trim(),
      checklist,
      outputAcceptance: 'CHUA',
    }
    dispatch({ type: 'ADD_TASK', task })
    for (const r of rels) {
      dispatch({ type: 'ADD_DEP', dep: { ...r, checkpointSatisfied: r.type === 'MOC' ? false : undefined } })
    }
    onCreated(task, rels)
    onClose()
  }

  const footer = confirming ? (
    <>
      <span className="mr-auto self-center text-sm font-medium">Bỏ nội dung đang nhập?</span>
      <Button onClick={() => setConfirming(false)}>Tiếp tục nhập</Button>
      <Button variant="danger" onClick={onClose}>Bỏ</Button>
    </>
  ) : (
    <>
      <Button onClick={requestClose}>Huỷ</Button>
      <Button variant="primary" onClick={submit}>Giao việc</Button>
    </>
  )

  const label = 'mb-1 block text-xs font-semibold text-slate-600'
  const input = 'h-10 w-full rounded-md border border-slate-300 px-2 text-sm'

  return (
    <Modal title="Giao việc mới" onClose={confirming ? () => setConfirming(false) : requestClose} footer={footer}>
      <div className="space-y-4">
        <div>
          <label htmlFor="nt-name" className={label}>Tên việc *</label>
          <input
            id="nt-name"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => name && setTouched(true)}
            aria-invalid={touched && !!nameError}
            className={`${input} ${touched && nameError ? 'border-red-500' : ''}`}
          />
          {touched && nameError && <p role="alert" className="mt-1 text-xs text-red-600">{nameError}</p>}
        </div>
        <p className="text-xs text-slate-500">Giao lúc <strong className="text-slate-700">{formatDateTime(DEMO_NOW)}</strong></p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <span className={label}>Phụ trách</span>
            <PeoplePicker label="Phụ trách" value={ownerId} onChange={setOwnerId} className="h-10 w-full" />
          </div>
          <div>
            <label htmlFor="nt-priority" className={label}>Ưu tiên</label>
            <select id="nt-priority" value={priority} onChange={(e) => setPriority(e.target.value as Priority)} className={input}>
              {PRIORITY_ORDER.map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="nt-due" className={label}>Hạn</label>
            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
              {DUE_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setDue(toInputValue(addMinutes(DEMO_NOW, p.minutes)))
                    setPreset(p.label)
                  }}
                  className="rounded-full border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {p.label}
                </button>
              ))}
              {preset && due && <span className="text-xs font-medium text-indigo-700">→ {formatDateTime(fromInputValue(due))}</span>}
            </div>
            <input id="nt-due" type="datetime-local" value={due} onChange={(e) => { setDue(e.target.value); setPreset(null) }} className={input} />
            {pastDue && <p className="mt-1 rounded bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900">Hạn đã qua</p>}
          </div>
        </div>

        <div>
          <p className={label}>Thêm chi tiết</p>
          <div className="flex flex-wrap gap-1.5">
            {GROUPS.map((g) => (
              <button
                key={g.key}
                type="button"
                aria-pressed={open.includes(g.key)}
                onClick={() => toggleGroup(g.key)}
                className={`rounded-full border px-2.5 py-1 text-xs font-medium ${open.includes(g.key) ? 'border-indigo-600 bg-indigo-50 text-indigo-800' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}
              >
                {open.includes(g.key) ? '− ' : '+ '}{g.label}
              </button>
            ))}
          </div>
        </div>

        {open.includes('time') && (
          <div>
            <label htmlFor="nt-start" className={label}>Bắt đầu</label>
            <input id="nt-start" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} className={input} />
            {!!start && !!due && isBefore(fromInputValue(due), fromInputValue(start)) && (
              <p className="mt-1 rounded bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900">Ngày bắt đầu sau hạn</p>
            )}
          </div>
        )}
        {open.includes('desc') && (
          <div>
            <label htmlFor="nt-desc" className={label}>Mô tả</label>
            <textarea id="nt-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-md border border-slate-300 p-2 text-sm" />
          </div>
        )}
        {open.includes('project') && (
          <div>
            <label htmlFor="nt-project" className={label}>Dự án (tuỳ chọn)</label>
            <select id="nt-project" value={projectId} onChange={(e) => setProjectId(e.target.value)} className={input}>
              <option value="">Không thuộc dự án</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        )}
        {open.includes('output') && (
          <div>
            <label htmlFor="nt-output" className={label}>Kết quả phải đạt</label>
            <textarea id="nt-output" rows={2} value={expectedOutput} onChange={(e) => setExpectedOutput(e.target.value)} className="w-full rounded-md border border-slate-300 p-2 text-sm" />
          </div>
        )}
        {open.includes('people') && (
          <div>
            <span className={label}>Người phối hợp / theo dõi</span>
            <PeopleMultiPicker value={followerIds} onChange={setFollowerIds} />
          </div>
        )}
        {open.includes('checklist') && (
          <div>
            <span className={label}>Checklist</span>
            <ul className="mb-2 space-y-1">
              {items.map((t, i) => (
                <li key={`${t}-${i}`} className="flex items-center gap-2 rounded bg-slate-50 px-2 py-1 text-sm">
                  <span className="flex-1">{t}</span>
                  <button type="button" aria-label="Xoá mục" onClick={() => setItems(items.filter((_, j) => j !== i))} className="text-slate-400 hover:text-red-600"><Trash2 size={14} /></button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <input
                value={itemDraft}
                onChange={(e) => setItemDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addItem()
                  }
                }}
                placeholder="Thêm mục checklist"
                aria-label="Thêm mục checklist"
                className="h-9 min-w-0 flex-1 rounded-md border border-slate-300 px-2 text-sm"
              />
              <Button size="md" onClick={addItem} disabled={!itemDraft.trim()}>Thêm</Button>
            </div>
          </div>
        )}
        {open.includes('deps') && (
          <div>
            <span className={label}>Phụ thuộc</span>
            {rels.length > 0 && (
              <ul className="mb-2 space-y-1">
                {rels.map((r, i) => (
                  <li key={i} className="flex items-center gap-2 rounded bg-slate-50 px-2 py-1 text-sm">
                    <span className="flex-1">
                      {describeRelationSentence(r.type, r.waitingId, r.blockerId, r.checkpointLabel)}
                    </span>
                    <button type="button" aria-label="Bỏ phụ thuộc" onClick={() => setRels(rels.filter((_, j) => j !== i))} className="text-slate-400 hover:text-red-600"><Trash2 size={14} /></button>
                  </li>
                ))}
              </ul>
            )}
            <DependencyAdder
              key={adderKey}
              selfId={newId}
              lockDirection
              tasks={tasks}
              relations={[...dependencies, ...rels]}
              onAdd={(r) => {
                setRels([...rels, r])
                setAdderKey(adderKey + 1)
              }}
            />
          </div>
        )}
      </div>
    </Modal>
  )
}
