import { Check, FolderInput, MessageSquare, PencilLine } from 'lucide-react'
import { useState } from 'react'
import { ME } from '../../mock/demoToday'
import { personName } from '../../mock/directory'
import { useDispatch, useStore } from '../../mock/store'
import type { Doc } from '../../mock/types'
import { Button } from '../../shared/ui/Button'
import { PopupAt, type MenuItem } from '../../shared/ui/ContextMenu'
import { Modal } from '../../shared/ui/Modal'
import { useToast } from '../../shared/ui/Toast'
import { MOVE_ROLES, useMoveDocs } from '../docs/useMoveDocs'
import { canReviewDoc, moveBlock, resultLocked } from '../tasks/docRules'
import { ROLE_LABELS } from '../tasks/labels'
import { canSeeTask } from '../tasks/selectors'

const btn = 'inline-flex h-8 shrink-0 items-center gap-1.5 rounded px-2 text-sm font-medium'

/** YK-075, YK-077: trên trình xem: gửi tệp vào trao đổi kèm vị trí mục; người giao, người duyệt ghi Đạt / Cần sửa cho tệp Kết quả. */
export function ViewerTaskActions({ doc, heading }: { doc: Doc; heading?: string }) {
  const { taskDocs, tasks, docs } = useStore()
  const dispatch = useDispatch()
  const toast = useToast()
  const [open, setOpen] = useState<'send' | 'fix' | null>(null)
  const move = useMoveDocs()
  const [menuAt, setMenuAt] = useState<{ x: number; y: number } | null>(null)
  const [text, setText] = useState('')
  const [withPos, setWithPos] = useState(true)
  const [pick, setPick] = useState('')
  const links = taskDocs
    .filter((td) => td.docId === doc.id)
    .flatMap((td) => {
      const task = tasks.find((t) => t.id === td.taskId)
      return task && canSeeTask(task, ME) ? [{ td, task }] : []
    })
  if (links.length === 0) return null
  const to = links.find((l) => l.task.id === pick) ?? links[0]
  // Bản cũ thì không đánh giá.
  const latest = !docs.some((d) => d.seriesId === doc.seriesId && d.version > doc.version && taskDocs.some((td) => td.docId === d.id))
  const rev = latest ? links.find((l) => l.td.role === 'KET_QUA' && canReviewDoc(l.task, ME) && !resultLocked(l.task)) : undefined
  const state = links.find((l) => l.td.review)?.td.review
  // YK-086: chuyển nhóm ngay khi đang xem; tệp gắn nhiều việc thì chọn việc trước.
  const moveItems = ({ td, task }: (typeof links)[number]): MenuItem[] =>
    MOVE_ROLES.filter((r) => r !== td.role).map((r) => {
      const reason = moveBlock(task, ME, td.role, r)
      return { label: r === 'KET_QUA' ? 'Kết quả (chốt)' : ROLE_LABELS[r], onClick: () => move([{ task, docId: doc.id }], r), disabled: !!reason, reason: reason ?? undefined }
    })
  const close = () => {
    setOpen(null)
    setText('')
  }
  const send = () => {
    dispatch({ type: 'SEND_MESSAGE', taskId: to.task.id, text: `${text.trim()}${text.trim() ? ' ' : ''}@${doc.name}`, mentionIds: [], docMentionIds: [doc.id], docAnchor: heading && withPos ? { docId: doc.id, text: heading } : undefined, files: [] })
    toast({ title: `Đã gửi vào trao đổi của ${to.task.id}` })
    close()
  }
  const pass = () => {
    if (!rev) return
    dispatch({ type: 'REVIEW_DOC', taskId: rev.task.id, docId: doc.id, result: 'DAT' })
    toast({ title: `Đã ghi Đạt: ${doc.name}` })
  }
  const fix = () => {
    if (!rev || !text.trim()) return
    dispatch({ type: 'REVIEW_DOC', taskId: rev.task.id, docId: doc.id, result: 'CAN_SUA', note: text.trim() })
    toast({ title: 'Đã ghi Cần sửa', detail: `Đã nhắc ${personName(rev.task.ownerId)} trong trao đổi; tệp về nhóm Đang làm.` })
    close()
  }
  return (
    <>
      {state && <span data-viewer-review className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold ${state.result === 'DAT' ? 'bg-emerald-200 text-emerald-900' : 'bg-amber-200 text-amber-900'}`} title={`${personName(state.by)}${state.note ? `: ${state.note}` : ''}`}>{state.result === 'DAT' ? 'Đạt' : 'Cần sửa'}</span>}
      {rev && rev.td.review?.result !== 'DAT' && <button type="button" data-review-ok onClick={pass} className={`${btn} bg-emerald-600 text-white hover:bg-emerald-500`}><Check size={16} /> Đạt</button>}
      {rev && <button type="button" data-review-fix onClick={() => setOpen('fix')} className={`${btn} bg-amber-400 text-slate-900 hover:bg-amber-300`}><PencilLine size={16} /> Cần sửa</button>}
      <button type="button" data-viewer-send onClick={() => setOpen('send')} aria-label="Gửi vào trao đổi" title="Gửi vào trao đổi" className={`${btn} text-slate-100 hover:bg-white/10`}><MessageSquare size={16} /> <span className="hidden xl:inline">Gửi vào trao đổi</span></button>
      <button
        type="button"
        data-viewer-move
        aria-haspopup="menu"
        title={`Đang ở nhóm ${ROLE_LABELS[links[0].td.role]}`}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          setMenuAt({ x: r.left, y: r.bottom + 4 })
        }}
        className={`${btn} text-slate-100 hover:bg-white/10`}
      >
        <FolderInput size={16} /> Chuyển sang
      </button>
      {menuAt && <PopupAt {...menuAt} onClose={() => setMenuAt(null)} items={links.length === 1 ? moveItems(links[0]) : links.map((l) => ({ label: `${l.task.id} · ${ROLE_LABELS[l.td.role]}`, sub: moveItems(l) }))} />}
      {open && (
        <Modal
          title={open === 'send' ? 'Gửi vào trao đổi' : 'Cần sửa'}
          width={460}
          z={70}
          onClose={close}
          footer={<><Button onClick={close}>Huỷ</Button><Button variant="primary" disabled={open === 'fix' && !text.trim()} onClick={open === 'send' ? send : fix}>{open === 'send' ? 'Gửi' : 'Gửi yêu cầu sửa'}</Button></>}
        >
          <div className="space-y-3 text-sm text-slate-800">
            {open === 'send' && links.length > 1 && (
              <select aria-label="Công việc" value={to.task.id} onChange={(e) => setPick(e.target.value)} className="h-9 w-full rounded-md border border-slate-300 px-2">
                {links.map((l) => <option key={l.task.id} value={l.task.id}>{l.task.id} · {l.task.name}</option>)}
              </select>
            )}
            {open === 'send' && links.length === 1 && <p className="truncate text-slate-600">{to.task.id} · {to.task.name}</p>}
            <textarea autoFocus rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={open === 'send' ? 'Lời nhắn (không bắt buộc)' : 'Cần sửa gì, một câu'} aria-label="Nội dung" className="w-full rounded-md border border-slate-300 p-2" />
            {open === 'send' && heading && (
              <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={withPos} onChange={(e) => setWithPos(e.target.checked)} /> <span className="min-w-0 [overflow-wrap:anywhere]">Kèm vị trí đang xem: <strong>{heading}</strong></span></label>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}
