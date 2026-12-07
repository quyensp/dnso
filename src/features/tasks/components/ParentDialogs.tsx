import { Plus } from 'lucide-react'
import { useState } from 'react'
import { DEMO_NOW, ME } from '../../../mock/demoToday'
import { personName } from '../../../mock/directory'
import { useDispatch, useStore } from '../../../mock/store'
import type { Task } from '../../../mock/types'
import { normalize } from '../../../shared/format'
import { Button } from '../../../shared/ui/Button'
import { Modal } from '../../../shared/ui/Modal'
import { useToast } from '../../../shared/ui/Toast'
import { formatTaskId, isClosed, validateTaskName } from '../rules'

const hit = (t: Task, q: string) => normalize(`${t.id} ${t.name}`).includes(normalize(q.trim()))
const hasKids = (tasks: Task[], id: string) => tasks.some((t) => t.parentId === id)

/** YK-065: đưa việc có sẵn vào một việc cha, hoặc tách ra. Chỉ một cấp (R-53); người, hạn, trao đổi của việc giữ nguyên. Toast có Hoàn tác. */
export function useReparent() {
  const { tasks, nextTaskNum } = useStore()
  const dispatch = useDispatch()
  const toast = useToast()
  const label = (ids: string[]) => (ids.length > 1 ? `${ids.length} việc` : ids[0])

  const move = (ids: string[], parentId: string | undefined, title: string, createdId?: string) => {
    const before = ids.map((id) => ({ id, parentId: tasks.find((t) => t.id === id)?.parentId }))
    for (const id of ids) dispatch({ type: 'UPDATE_TASK', id, patch: { parentId } })
    toast({
      title,
      action: {
        label: 'Hoàn tác',
        onClick: () => {
          for (const b of before) dispatch({ type: 'UPDATE_TASK', id: b.id, patch: { parentId: b.parentId } })
          if (createdId) dispatch({ type: 'REMOVE_TASK', id: createdId })
        },
      },
    })
  }

  return {
    /** Lý do chưa đưa vào việc khác được; null nếu được. */
    blockReason: (ids: string[]): string | null => {
      const bad = ids.filter((id) => hasKids(tasks, id))
      return bad.length ? `${bad.join(', ')} đang có việc nhỏ` : null
    },
    put: (ids: string[], parentId: string) => move(ids, parentId, `Đã đưa ${label(ids)} vào ${parentId}`),
    detach: (ids: string[]) => move(ids, undefined, `Đã tách ${label(ids)} thành việc riêng`),
    putInNew: (ids: string[], name: string) => {
      const kids = tasks.filter((t) => ids.includes(t.id))
      const same = <K extends 'projectId' | 'unitId'>(k: K) => (kids.every((t) => t[k] === kids[0][k]) ? kids[0][k] : undefined)
      const dues = kids.map((t) => t.due).filter(Boolean).sort((a, b) => Date.parse(a) - Date.parse(b))
      const id = formatTaskId(nextTaskNum)
      dispatch({
        type: 'ADD_TASK',
        task: {
          id,
          name: name.trim(),
          projectId: same('projectId'),
          unitId: same('unitId'),
          ownerId: ME,
          assignerId: ME,
          approverId: ME,
          followerIds: [],
          status: 'MOI',
          priority: 'BINH_THUONG',
          due: dues[dues.length - 1] ?? '',
          startDate: DEMO_NOW,
          viewedBy: [],
          description: '',
          expectedOutput: '',
          checklist: [],
          outputAcceptance: 'CHUA',
        },
      })
      move(ids, id, `Đã tạo ${id} và đưa ${label(ids)} vào`, id)
    },
  }
}

const search = 'mb-2 h-9 w-full rounded-md border border-slate-300 px-2 text-sm'
const row = 'flex w-full cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-slate-100'
const Facts = ({ t }: { t: Task }) => (
  <>
    <span className="shrink-0 text-xs font-medium text-slate-500">{t.id}</span>
    <span className="min-w-0 flex-1 truncate" title={t.name}>{t.name}</span>
    <span className="shrink-0 text-xs text-slate-500">{personName(t.ownerId)}</span>
  </>
)

/** Chọn việc cha có sẵn, hoặc gõ tên để tạo việc cha mới. */
export function PickParentDialog({ ids, onClose, onDone }: { ids: string[]; onClose: () => void; onDone?: () => void }) {
  const { tasks } = useStore()
  const { put, putInNew } = useReparent()
  const [q, setQ] = useState('')
  const current = ids.length === 1 ? tasks.find((t) => t.id === ids[0])?.parentId : undefined
  const list = tasks.filter((t) => !t.parentId && !ids.includes(t.id) && t.id !== current && !isClosed(t.status) && hit(t, q)).slice(0, 40)
  const finish = (run: () => void) => {
    run()
    onDone?.()
    onClose()
  }
  return (
    <Modal title={ids.length > 1 ? `Đưa ${ids.length} việc vào việc cha` : `Đưa ${ids[0]} vào việc cha`} width={500} onClose={onClose}>
      <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm việc cha" placeholder="Tìm việc, hoặc gõ tên để tạo việc cha mới" className={search} />
      {q.trim() && !validateTaskName(q) && (
        <button type="button" data-new-parent onClick={() => finish(() => putInNew(ids, q))} className={`${row} font-medium text-indigo-700`}>
          <Plus size={14} /> <span className="truncate">Tạo việc cha “{q.trim()}”</span>
        </button>
      )}
      <ul className="max-h-72 overflow-y-auto">
        {list.map((t) => (
          <li key={t.id}>
            <button type="button" data-parent={t.id} onClick={() => finish(() => put(ids, t.id))} className={row}><Facts t={t} /></button>
          </li>
        ))}
      </ul>
    </Modal>
  )
}

/** Từ việc cha: chọn nhiều việc có sẵn làm việc nhỏ. */
export function PickChildrenDialog({ parent, onClose }: { parent: Task; onClose: () => void }) {
  const { tasks } = useStore()
  const { put } = useReparent()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<string[]>([])
  const list = tasks.filter((t) => t.id !== parent.id && t.parentId !== parent.id && !hasKids(tasks, t.id) && (sel.includes(t.id) || (!isClosed(t.status) && hit(t, q))))
  return (
    <Modal
      title={`Chọn việc có sẵn đưa vào ${parent.id}`}
      width={500}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Huỷ</Button>
          <Button variant="primary" disabled={sel.length === 0} onClick={() => { put(sel, parent.id); onClose() }}>Đưa vào{sel.length > 0 ? ` (${sel.length})` : ''}</Button>
        </>
      }
    >
      <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm việc" placeholder="Tìm theo tên hoặc mã việc" className={search} />
      <ul className="max-h-72 overflow-y-auto">
        {list.map((t) => (
          <li key={t.id}>
            <label className={row}>
              <input type="checkbox" checked={sel.includes(t.id)} onChange={() => setSel(sel.includes(t.id) ? sel.filter((x) => x !== t.id) : [...sel, t.id])} />
              <Facts t={t} />
            </label>
          </li>
        ))}
        {list.length === 0 && <li className="p-3 text-center text-sm text-slate-500">Không có việc khớp</li>}
      </ul>
    </Modal>
  )
}
