import { ArrowRightLeft } from 'lucide-react'
import { useId, useState } from 'react'
import type { DepType, Task } from '../../../mock/types'
import { normalize } from '../../../shared/format'
import { Button } from '../../../shared/ui/Button'
import { DEP_LABELS, DEP_MEANING, DEP_ORDER } from '../labels'
import { describeRelationSentence, validateRelation, type RelationLike } from '../rules'

export interface NewRelation {
  blockerId: string
  waitingId: string
  type: DepType
  checkpointLabel?: string
}

const DIRECTION_LABEL: Record<DepType, string | null> = {
  MOC: 'Việc này chặn việc được chọn',
  CHAN_CUNG: 'Việc này chặn việc được chọn',
  HAU_KIEM: 'Việc này hậu kiểm việc được chọn',
  SONG_SONG: null,
}

const DEFAULT_PREVIEW: Record<DepType, string> = {
  CHAN_CUNG: 'Mặc định: việc này đang chờ việc được chọn',
  MOC: 'Mặc định: việc này đang chờ một mốc của việc được chọn',
  SONG_SONG: 'Việc này chạy song song với việc được chọn',
  HAU_KIEM: 'Việc này sẽ được hậu kiểm bởi việc được chọn',
}

/**
 * R-08 / R-09: thêm quan hệ. Dùng chung cho DependencyPanel và NewTaskModal.
 * Không có thao tác nào tự tạo quan hệ: phải chọn việc, loại, (nhãn mốc) rồi bấm Thêm.
 * `lockDirection`: việc hiện tại luôn là bên chờ (việc mới tạo, R-72).
 */
export function DependencyAdder({
  selfId,
  tasks,
  relations,
  onAdd,
  onCancel,
  lockDirection = false,
}: {
  selfId: string
  tasks: Task[]
  relations: RelationLike[]
  onAdd: (rel: NewRelation) => void
  onCancel?: () => void
  lockDirection?: boolean
}) {
  const uid = useId()
  const [query, setQuery] = useState('')
  const [chosenId, setChosenId] = useState<string | null>(null)
  const [selfBlocks, setSelfBlocks] = useState(false)
  const [type, setType] = useState<DepType>('MOC')
  const [label, setLabel] = useState('')

  const nq = normalize(query.trim())
  const results = tasks
    .filter((t) => t.id !== selfId && (!nq || normalize(t.name).includes(nq) || normalize(t.id).includes(nq)))
    .slice(0, 6)
  const chosen = tasks.find((t) => t.id === chosenId)

  const directionLabel = DIRECTION_LABEL[type]
  const flipped = !lockDirection && selfBlocks && directionLabel !== null
  const blockerId = chosenId ? (flipped ? selfId : chosenId) : ''
  const waitingId = chosenId ? (flipped ? chosenId : selfId) : ''
  const error = chosenId ? validateRelation(relations, blockerId, waitingId, type) : null
  const needLabel = type === 'MOC' && !label.trim()
  const canAdd = !!chosenId && !error && !needLabel

  const submit = () => {
    if (!canAdd) return
    onAdd({ blockerId, waitingId, type, checkpointLabel: type === 'MOC' ? label.trim() : undefined })
  }

  return (
    <div className="space-y-3 rounded-lg border border-indigo-200 bg-indigo-50/40 p-3 text-sm">
      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-600" htmlFor={`${uid}-search`}>1. Chọn việc</label>
        {chosen ? (
          <div className="flex items-center justify-between rounded-md border border-slate-300 bg-white px-2 py-1.5">
            <span className="truncate"><strong>{chosen.id}</strong> · {chosen.name}</span>
            <button type="button" className="ml-2 text-xs text-indigo-700 underline" onClick={() => setChosenId(null)}>Đổi</button>
          </div>
        ) : (
          <>
            <input
              id={`${uid}-search`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm theo tên hoặc mã việc"
              className="h-9 w-full rounded-md border border-slate-300 bg-white px-2"
            />
            <ul className="mt-1 max-h-44 overflow-y-auto rounded-md border border-slate-200 bg-white">
              {results.length === 0 && <li className="px-2 py-2 text-slate-500">Không có việc phù hợp</li>}
              {results.map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => setChosenId(t.id)} className="flex w-full gap-2 px-2 py-1.5 text-left hover:bg-slate-100">
                    <span className="shrink-0 whitespace-nowrap font-medium">{t.id}</span>
                    <span className="truncate">{t.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {error && <p role="alert" className="mt-1 rounded bg-red-50 px-2 py-1 text-xs font-medium text-red-700">{error}</p>}
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-600" htmlFor={`${uid}-type`}>2. Chọn loại</label>
        <select id={`${uid}-type`} value={type} onChange={(e) => setType(e.target.value as DepType)} className="h-9 w-full rounded-md border border-slate-300 bg-white px-2">
          {DEP_ORDER.map((d) => (
            <option key={d} value={d}>{DEP_LABELS[d]}{d === 'MOC' ? ' (Gợi ý)' : ''}</option>
          ))}
        </select>
        <p className="mt-1 text-xs text-slate-500">{DEP_MEANING[type]}.</p>
      </div>

      {type === 'MOC' && (
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600" htmlFor={`${uid}-label`}>3. Nhãn mốc (bắt buộc)</label>
          <input id={`${uid}-label`} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ví dụ: Duyệt bản nháp" className="h-9 w-full rounded-md border border-slate-300 bg-white px-2" />
        </div>
      )}

      {!lockDirection && directionLabel && (
        <label className="flex items-center gap-2 text-slate-700">
          <input type="checkbox" checked={selfBlocks} onChange={(e) => setSelfBlocks(e.target.checked)} />
          {directionLabel}
        </label>
      )}
      <p className="flex items-center gap-1.5 text-xs text-slate-600">
        <ArrowRightLeft size={13} />
        {chosenId ? describeRelationSentence(type, waitingId, blockerId, label) : DEFAULT_PREVIEW[type]}
      </p>

      <div className="flex justify-end gap-2">
        {onCancel && <Button size="sm" onClick={onCancel}>Huỷ</Button>}
        <Button size="sm" variant="primary" disabled={!canAdd} onClick={submit}>Thêm</Button>
      </div>
    </div>
  )
}
