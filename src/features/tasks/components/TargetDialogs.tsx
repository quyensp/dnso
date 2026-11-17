import { MessageSquare, Users } from 'lucide-react'
import { useState } from 'react'
import { useStore } from '../../../mock/store'
import { normalize } from '../../../shared/format'
import { Modal } from '../../../shared/ui/Modal'

export type ForwardTarget = { taskId: string } | { convId: string }

function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <input autoFocus value={value} onChange={(e) => onChange(e.target.value)} placeholder="Tìm theo tên hoặc mã" aria-label="Tìm đích" className="mb-2 h-9 w-full rounded-md border border-slate-300 px-2 text-sm" />
}

/** R-124: chọn hội thoại hoặc việc đích để chuyển tiếp (tìm theo tên/mã, bỏ dấu). */
export function ForwardDialog({ onClose, onPick }: { onClose: () => void; onPick: (t: ForwardTarget, label: string) => void }) {
  const { conversations, tasks } = useStore()
  const [q, setQ] = useState('')
  const n = normalize(q.trim())
  const convs = conversations.filter((c) => !n || normalize(c.name).includes(n))
  const list = tasks.filter((t) => !n || normalize(t.name).includes(n) || normalize(t.id).includes(n)).slice(0, 12)
  const row = 'flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-slate-100'
  return (
    <Modal title="Chuyển tiếp tin nhắn" width={460} onClose={onClose}>
      <SearchBox value={q} onChange={setQ} />
      <p className="mb-1 text-xs font-semibold uppercase text-slate-500">Hội thoại</p>
      <ul className="mb-3">
        {convs.map((c) => (
          <li key={c.id}>
            <button type="button" data-forward-conv={c.id} onClick={() => { onPick({ convId: c.id }, c.name); onClose() }} className={row}>
              {c.kind === 'NHOM' ? <Users size={14} /> : <MessageSquare size={14} />} {c.name}
            </button>
          </li>
        ))}
      </ul>
      <p className="mb-1 text-xs font-semibold uppercase text-slate-500">Việc</p>
      <ul>
        {list.map((t) => (
          <li key={t.id}>
            <button type="button" data-forward-task={t.id} onClick={() => { onPick({ taskId: t.id }, `${t.id} · ${t.name}`); onClose() }} className={row}>
              <span className="text-xs font-medium text-slate-500">{t.id}</span> <span className="truncate">{t.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  )
}

/** R-126: "Gắn vào việc…" cho tệp trong khung chat neo đáy / Nhắn tin. */
export function AttachToTaskDialog({ onClose, onPick }: { onClose: () => void; onPick: (taskId: string) => void }) {
  const { tasks } = useStore()
  const [q, setQ] = useState('')
  const n = normalize(q.trim())
  const list = tasks.filter((t) => !t.parentId && (!n || normalize(t.name).includes(n) || normalize(t.id).includes(n)))
  return (
    <Modal title="Gắn vào việc" width={460} onClose={onClose}>
      <SearchBox value={q} onChange={setQ} />
      <ul>
        {list.map((t) => (
          <li key={t.id}>
            <button type="button" data-attach-task={t.id} onClick={() => { onPick(t.id); onClose() }} className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-slate-100">
              <span className="text-xs font-medium text-slate-500">{t.id}</span> <span className="truncate">{t.name}</span>
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="p-3 text-center text-sm text-slate-500">Không có việc khớp</li>}
      </ul>
    </Modal>
  )
}
