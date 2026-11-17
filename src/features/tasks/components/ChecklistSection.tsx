import { ListPlus, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useDispatch, useStore } from '../../../mock/store'
import type { ChecklistItem, Task } from '../../../mock/types'
import { Badge } from '../../../shared/ui/Badge'
import { Button } from '../../../shared/ui/Button'
import { useToast } from '../../../shared/ui/Toast'
import { STATUS_LABELS, STATUS_TONE } from '../labels'
import { buildSubtask, formatTaskId, progressOf } from '../rules'
import type { TaskUrlState } from '../useTaskUrlState'

export function ChecklistSection({ task, url }: { task: Task; url: TaskUrlState }) {
  const { tasks, nextTaskNum } = useStore()
  const dispatch = useDispatch()
  const toast = useToast()
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)

  const subs = tasks.filter((t) => t.parentId === task.id)
  const progress = progressOf(task, tasks)
  const isSub = !!task.parentId
  const empty = task.checklist.length === 0 && subs.length === 0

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
    <section aria-label="Checklist và việc nhỏ" className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-800">Checklist và việc nhỏ</h3>
        {progress && <span className="text-xs text-slate-600">Tiến độ {progress.done}/{progress.total}</span>}
      </div>

      {!empty && (
        <p className="text-xs text-slate-500">
          Checklist là bước nhỏ không có người phụ trách riêng. Việc nhỏ có người phụ trách, hạn và trạng thái riêng.
        </p>
      )}
      {isSub && <p className="text-xs text-slate-500">Việc nhỏ kế thừa người xem từ việc mẹ.</p>}

      {task.checklist.length > 0 && (
        <ul className="space-y-1">
          {task.checklist.map((c) => (
            <li key={c.id} className="group flex items-center gap-2 rounded px-1 py-1 hover:bg-slate-50">
              <input
                type="checkbox"
                aria-label={`Hoàn thành: ${c.text}`}
                checked={c.done}
                onChange={() => setChecklist(task.checklist.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)))}
              />
              {editingId === c.id ? (
                <input
                  autoFocus
                  defaultValue={c.text}
                  aria-label="Sửa mục checklist"
                  className="h-7 min-w-0 flex-1 rounded border border-slate-300 px-1.5 text-sm"
                  onBlur={(e) => {
                    const v = e.target.value.trim()
                    if (v) setChecklist(task.checklist.map((x) => (x.id === c.id ? { ...x, text: v } : x)))
                    setEditingId(null)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur()
                    if (e.key === 'Escape') {
                      e.stopPropagation()
                      setEditingId(null)
                    }
                  }}
                />
              ) : (
                <button type="button" onClick={() => setEditingId(c.id)} className={`min-w-0 flex-1 truncate text-left text-sm ${c.done ? 'text-slate-400 line-through' : ''}`}>
                  {c.text}
                </button>
              )}
              {!isSub && (
                <button type="button" title="Chuyển thành việc nhỏ" onClick={() => convert(c)} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-indigo-700 hover:bg-indigo-50">
                  <ListPlus size={13} /> Chuyển thành việc nhỏ
                </button>
              )}
              <button type="button" aria-label="Xoá mục" onClick={() => setChecklist(task.checklist.filter((x) => x.id !== c.id))} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600">
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {subs.length > 0 && (
        <div>
          <p className="mb-1 text-xs font-semibold uppercase text-slate-500">Việc nhỏ ({subs.length})</p>
          <ul className="space-y-1">
            {subs.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => url.openTask(s.id, true)} className="flex w-full items-center gap-2 rounded border border-slate-200 bg-white px-2 py-1.5 text-left text-sm hover:bg-slate-50">
                  <span className="font-medium text-slate-500">{s.id}</span>
                  <span className="min-w-0 flex-1 truncate">{s.name}</span>
                  <Badge tone={STATUS_TONE[s.status]}>{STATUS_LABELS[s.status]}</Badge>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {adding || task.checklist.length > 0 ? (
        <div className="flex gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addItem()
            }}
            placeholder="Thêm mục checklist"
            aria-label="Thêm mục checklist"
            className="h-8 min-w-0 flex-1 rounded border border-slate-300 px-2 text-sm"
          />
          <Button size="sm" onClick={addItem} disabled={!draft.trim()}>Thêm</Button>
        </div>
      ) : (
        <Button size="sm" onClick={() => setAdding(true)}>
          <Plus size={14} /> Thêm checklist
        </Button>
      )}
    </section>
  )
}
