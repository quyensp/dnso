import { Pencil, Plus, Star } from 'lucide-react'
import { useState } from 'react'
import { ME } from '../../../mock/demoToday'
import { useDispatch, useStore } from '../../../mock/store'
import type { Acceptance, Task } from '../../../mock/types'
import { Button } from '../../../shared/ui/Button'
import { PersonName } from '../../people/PersonName'
import { ACCEPTANCE_LABELS } from '../labels'
import { OptionChip } from './TaskPropertyBar'

const ACCEPT_TONE: Record<Acceptance, string> = { CHUA: 'bg-slate-100 text-slate-700', DAT: 'bg-emerald-100 text-emerald-800', KHONG_DAT: 'bg-red-100 text-red-800' }

const ORDER: Acceptance[] = ['CHUA', 'DAT', 'KHONG_DAT']

/** Khối Kết quả: kết quả phải đạt, Output chính, nghiệm thu (R-61, R-62). */
export function TaskResult({ task }: { task: Task }) {
  const { taskDocs, docs } = useStore()
  const dispatch = useDispatch()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(task.expectedOutput)
  const primary = taskDocs.find((td) => td.taskId === task.id && td.primary)
  const doc = docs.find((d) => d.id === primary?.docId)
  const canAccept = task.approverId === ME

  const save = () => {
    dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { expectedOutput: draft.trim() } })
    setEditing(false)
  }

  return (
    <section aria-label="Kết quả" className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <h3 className="text-sm font-semibold text-slate-800">Kết quả</h3>
      <div>
        <p className="text-xs font-semibold uppercase text-slate-500">Kết quả phải đạt</p>
        {editing ? (
          <div className="mt-1 space-y-2">
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} className="w-full rounded border border-slate-300 p-2 text-sm" aria-label="Kết quả phải đạt" />
            <div className="flex gap-2">
              <Button size="sm" variant="primary" onClick={save}>Lưu</Button>
              <Button size="sm" onClick={() => { setEditing(false); setDraft(task.expectedOutput) }}>Huỷ</Button>
            </div>
          </div>
        ) : task.expectedOutput ? (
          <p className="mt-0.5 flex items-start gap-1.5 text-sm">
            <span className="flex-1">{task.expectedOutput}</span>
            <button type="button" aria-label="Sửa kết quả phải đạt" onClick={() => { setDraft(task.expectedOutput); setEditing(true) }} className="text-slate-400 hover:text-slate-700">
              <Pencil size={14} />
            </button>
          </p>
        ) : (
          <Button size="sm" className="mt-1" onClick={() => setEditing(true)}><Plus size={14} /> Thêm kết quả phải đạt</Button>
        )}
      </div>
      <div>
        <p className="text-xs font-semibold uppercase text-slate-500">Output chính</p>
        {doc ? (
          <p className="mt-0.5 flex items-center gap-1.5 text-sm font-medium"><Star size={14} className="text-amber-500" /> {doc.name}</p>
        ) : (
          <p className="mt-0.5 text-sm text-slate-500">Chưa có Output chính. Đổi tệp sang vai trò Kết quả rồi đánh dấu ở mục Tài liệu.</p>
        )}
      </div>
      <div>
        <p className="text-xs font-semibold uppercase text-slate-500">Nghiệm thu</p>
        {canAccept ? (
          <div className="mt-0.5">
            <OptionChip<Acceptance>
              ariaLabel="Nghiệm thu"
              label={ACCEPTANCE_LABELS[task.outputAcceptance]}
              tone={ACCEPT_TONE[task.outputAcceptance]}
              options={ORDER.map((a) => ({ value: a, label: ACCEPTANCE_LABELS[a] }))}
              onPick={(a) => dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { outputAcceptance: a } })}
            />
          </div>
        ) : (
          <p className="mt-0.5 text-sm">
            {ACCEPTANCE_LABELS[task.outputAcceptance]}
            <span className="text-slate-500"> · người duyệt: <PersonName id={task.approverId ?? ''} variant="approver" /></span>
          </p>
        )}
      </div>
    </section>
  )
}
