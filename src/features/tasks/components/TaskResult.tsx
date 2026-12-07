import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { ME } from '../../../mock/demoToday'
import { useDispatch, useStore } from '../../../mock/store'
import type { Acceptance, Task } from '../../../mock/types'
import { Button } from '../../../shared/ui/Button'
import { PersonName } from '../../people/PersonName'
import { MidName } from '../../docs/bits'
import { useDocViewer } from '../../viewer/ViewerContext'
import { cardsFor } from '../docRules'
import { FileKindIcon } from './AttachStrip'
import { ACCEPTANCE_LABELS } from '../labels'
import { HeadButton, SectionHead } from './SectionHead'
import { OptionChip } from './TaskPropertyBar'

const ACCEPT_TONE: Record<Acceptance, string> = { CHUA: 'bg-slate-100 text-slate-700', DAT: 'bg-emerald-100 text-emerald-800', KHONG_DAT: 'bg-red-100 text-red-800' }

const ORDER: Acceptance[] = ['CHUA', 'DAT', 'KHONG_DAT']

/** Khối Kết quả: kết quả phải đạt, tệp kết quả, nghiệm thu (R-61, R-62). */
export function TaskResult({ task }: { task: Task }) {
  const { taskDocs, docs } = useStore()
  const dispatch = useDispatch()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(task.expectedOutput)
  const results = cardsFor(taskDocs, docs, task.id, 'KET_QUA', 'time')
  const doc = results[0]?.doc
  const { openViewer } = useDocViewer()
  const canAccept = task.approverId === ME

  const save = () => {
    dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { expectedOutput: draft.trim() } })
    setEditing(false)
  }

  return (
    <section aria-label="Kết quả" className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
      <SectionHead title="Kết quả">
        {!task.expectedOutput && !editing && <HeadButton onClick={() => setEditing(true)}><Plus size={14} /> Thêm kết quả phải đạt</HeadButton>}
        {canAccept && (
          <OptionChip<Acceptance>
            ariaLabel="Nghiệm thu"
            label={ACCEPTANCE_LABELS[task.outputAcceptance]}
            tone={ACCEPT_TONE[task.outputAcceptance]}
            options={ORDER.map((a) => ({ value: a, label: ACCEPTANCE_LABELS[a] }))}
            onPick={(a) => dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { outputAcceptance: a } })}
          />
        )}
      </SectionHead>
      <div>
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
        ) : null}
      </div>
      <p className="flex items-center gap-1.5 text-sm" title={doc ? undefined : 'Ở mục Tài liệu, chuyển tệp sang nhóm Kết quả.'}>
        {doc ? (
          <>
            <FileKindIcon kind={doc.kind} size={16} />
            <button type="button" onClick={() => openViewer(results.map((r) => r.doc.id), 0)} className="min-w-0 hover:underline"><MidName name={doc.name} className="font-medium" /></button>
            {results.length > 1 && <span className="shrink-0 text-slate-500">+{results.length - 1} tệp</span>}
          </>
        ) : (
          <span className="text-slate-500">Chưa có tệp kết quả</span>
        )}
      </p>
      {!canAccept && (
        <p className="truncate text-sm">
          {ACCEPTANCE_LABELS[task.outputAcceptance]}
          <span className="text-slate-500"> · <PersonName id={task.approverId ?? ''} variant="inline" /> duyệt</span>
        </p>
      )}
    </section>
  )
}
