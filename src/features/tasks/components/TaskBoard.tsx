import { ArrowLeft, ArrowRight, ChevronRight, ExternalLink, MoveRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useDispatch } from '../../../mock/store'
import type { StatusCode, Task } from '../../../mock/types'
import { Badge } from '../../../shared/ui/Badge'
import { Button } from '../../../shared/ui/Button'
import { MoreButton, useContextMenu } from '../../../shared/ui/ContextMenu'
import { Modal } from '../../../shared/ui/Modal'
import { useIsMobile } from '../../../shared/useMediaQuery'
import { STATUS_LABELS, STATUS_ORDER, STATUS_TONE } from '../labels'
import { blockedByOf, statusPatch } from '../rules'
import type { DataCtx } from '../selectors'
import type { TaskUrlState } from '../useTaskUrlState'
import { TaskFacts } from './TaskFacts'

interface CardProps {
  task: Task
  ctx: DataCtx
  url: TaskUrlState
  onMove: (task: Task, to: StatusCode) => void
}

/** Thẻ việc: kéo thả, mũi tên, menu "Chuyển sang ▸" (R-101, R-121). */
function BoardCard({ task, ctx, url, onMove }: CardProps) {
  const idx = STATUS_ORDER.indexOf(task.status)
  const cm = useContextMenu(() => [
    { label: 'Mở', icon: <ExternalLink size={14} />, onClick: () => url.openTask(task.id) },
    {
      label: 'Chuyển sang',
      icon: <MoveRight size={14} />,
      sub: STATUS_ORDER.filter((s) => s !== task.status).map((s) => ({ label: STATUS_LABELS[s], onClick: () => onMove(task, s) })),
    },
  ])
  const arrow = 'inline-flex h-7 w-7 items-center justify-center rounded border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-30'
  return (
    <li
      draggable
      data-card={task.id}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', task.id)
        e.dataTransfer.effectAllowed = 'move'
      }}
      onContextMenu={cm.onContextMenu}
      className="group cursor-grab rounded-lg border border-slate-200 bg-white p-2.5 shadow-sm active:cursor-grabbing"
    >
      <button type="button" onClick={() => url.openTask(task.id)} className="block w-full text-left">
        <span className="text-xs font-medium text-slate-500">{task.id}</span>
        {task.parentId && <Badge tone="bg-violet-100 text-violet-800">Việc nhỏ</Badge>}
        <span className="mt-0.5 block text-sm font-medium leading-snug">{task.name}</span>
      </button>
      <div className="mt-1.5"><TaskFacts task={task} ctx={ctx} showStatus={false} /></div>
      <div className="mt-2 flex items-center gap-1">
        <button type="button" aria-label={`Chuyển ${task.id} về ${STATUS_LABELS[STATUS_ORDER[idx - 1]] ?? ''}`} disabled={idx <= 0} onClick={() => onMove(task, STATUS_ORDER[idx - 1])} className={arrow}><ArrowLeft size={14} /></button>
        <button type="button" aria-label={`Chuyển ${task.id} sang ${STATUS_LABELS[STATUS_ORDER[idx + 1]] ?? ''}`} disabled={idx >= STATUS_ORDER.length - 1} onClick={() => onMove(task, STATUS_ORDER[idx + 1])} className={arrow}><ArrowRight size={14} /></button>
        <span className="ml-auto"><MoreButton cm={cm} label={`Thao tác với thẻ ${task.id}`} alwaysVisible /></span>
      </div>
      {cm.menu}
    </li>
  )
}

/** R-121: Bảng công việc, 5 cột theo trạng thái; Đã huỷ thu gọn mặc định; kéo thả đổi trạng thái. */
export function TaskBoard({ tasks, ctx, url }: { tasks: Task[]; ctx: DataCtx; url: TaskUrlState }) {
  const dispatch = useDispatch()
  const mobile = useIsMobile()
  const [cancelledOpen, setCancelledOpen] = useState(false)
  const [overCol, setOverCol] = useState<StatusCode | null>(null)
  const [confirm, setConfirm] = useState<{ task: Task; by: string } | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const [dot, setDot] = useState(0)

  const apply = (task: Task, to: StatusCode) => dispatch({ type: 'UPDATE_TASK', id: task.id, patch: statusPatch(task, to) })

  /** R-121: đổi trạng thái; Chờ duyệt gán người duyệt (R-40); Hoàn thành khi đang bị chặn thì hỏi lại. */
  const move = (task: Task, to: StatusCode) => {
    if (task.status === to) return
    if (to === 'HOAN_THANH') {
      const blockers = blockedByOf(task.id, ctx.deps, ctx.byId)
      if (blockers.length > 0) {
        setConfirm({ task, by: blockers.map((d) => `${d.blockerId} · ${ctx.byId.get(d.blockerId)?.name ?? ''}`).join(', ') })
        return
      }
    }
    apply(task, to)
  }

  const visible = STATUS_ORDER
  useEffect(() => {
    const el = scroller.current
    if (!el || !mobile) return
    const on = () => setDot(Math.round(el.scrollLeft / Math.max(1, el.clientWidth * 0.85)))
    el.addEventListener('scroll', on)
    return () => el.removeEventListener('scroll', on)
  }, [mobile])

  return (
    <div data-board className="pb-24">
      <div ref={scroller} className={`flex gap-3 overflow-x-auto px-3 py-3 md:px-5 ${mobile ? 'snap-x snap-mandatory' : ''}`}>
        {visible.map((s) => {
          const col = tasks.filter((t) => t.status === s)
          const collapsed = s === 'DA_HUY' && !cancelledOpen
          if (collapsed) {
            return (
              <button
                key={s}
                type="button"
                data-col={s}
                data-collapsed="true"
                onClick={() => setCancelledOpen(true)}
                onDragOver={(e) => { e.preventDefault(); setOverCol(s) }}
                onDragLeave={() => setOverCol(null)}
                onDrop={(e) => {
                  e.preventDefault()
                  setOverCol(null)
                  const t = ctx.byId.get(e.dataTransfer.getData('text/plain'))
                  if (t) move(t, s)
                }}
                aria-label={`${STATUS_LABELS[s]} (${col.length}), bấm để mở`}
                className={`flex w-12 shrink-0 snap-start flex-col items-center gap-2 rounded-lg border border-slate-200 bg-slate-100 py-3 text-xs font-semibold text-slate-600 ${overCol === s ? 'ring-2 ring-indigo-400' : ''}`}
              >
                <ChevronRight size={14} />
                <span className="[writing-mode:vertical-rl]">{STATUS_LABELS[s]} ({col.length})</span>
              </button>
            )
          }
          return (
            <section
              key={s}
              data-col={s}
              aria-label={STATUS_LABELS[s]}
              onDragOver={(e) => { e.preventDefault(); setOverCol(s) }}
              onDragLeave={() => setOverCol(null)}
              onDrop={(e) => {
                e.preventDefault()
                setOverCol(null)
                const t = ctx.byId.get(e.dataTransfer.getData('text/plain'))
                if (t) move(t, s)
              }}
              className={`flex max-h-[calc(100dvh-22rem)] min-h-48 shrink-0 snap-start flex-col rounded-lg border bg-slate-100 ${mobile ? 'w-[85%]' : 'w-72'} ${overCol === s ? 'border-indigo-500 ring-2 ring-indigo-300' : 'border-slate-200'}`}
            >
              <header className="flex items-center gap-2 px-3 py-2">
                <Badge tone={STATUS_TONE[s]}>{STATUS_LABELS[s]}</Badge>
                <span data-col-count className="text-xs font-semibold text-slate-600">{col.length}</span>
                {s === 'DA_HUY' && (
                  <button type="button" onClick={() => setCancelledOpen(false)} className="ml-auto text-xs text-slate-500 underline">Thu gọn</button>
                )}
              </header>
              <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto px-2 pb-2">
                {col.map((t) => <BoardCard key={t.id} task={t} ctx={ctx} url={url} onMove={move} />)}
                {col.length === 0 && <li className="px-2 py-6 text-center text-xs text-slate-400">Chưa có việc</li>}
              </ul>
            </section>
          )
        })}
      </div>
      {mobile && (
        <div className="flex justify-center gap-1.5" aria-hidden>
          {visible.map((s, i) => <span key={s} className={`h-1.5 w-1.5 rounded-full ${i === dot ? 'bg-indigo-600' : 'bg-slate-300'}`} />)}
        </div>
      )}
      {confirm && (
        <Modal
          title="Chuyển sang Hoàn thành?"
          width={460}
          onClose={() => setConfirm(null)}
          footer={
            <>
              <Button onClick={() => setConfirm(null)}>Huỷ</Button>
              <Button variant="primary" onClick={() => { apply(confirm.task, 'HOAN_THANH'); setConfirm(null) }}>Vẫn chuyển</Button>
            </>
          }
        >
          <p className="text-sm">Việc đang bị chặn bởi {confirm.by}, vẫn chuyển?</p>
        </Modal>
      )}
    </div>
  )
}
