import { CheckCircle2, Download, Maximize2, Minimize2, Pencil, Undo2, X, XCircle } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { personName } from '../../mock/directory'
import type { LeaveRequest } from '../../mock/leaveRequests'
import { useStore } from '../../mock/store'
import { formatDateTime, formatSize } from '../../shared/format'
import { useIsMobile } from '../../shared/useMediaQuery'
import { Badge } from '../../shared/ui/Badge'
import { Button } from '../../shared/ui/Button'
import { Drawer } from '../../shared/ui/Drawer'
import { Modal } from '../../shared/ui/Modal'
import { Popover } from '../../shared/ui/Popover'
import { useToast } from '../../shared/ui/Toast'
import { PersonName } from '../people/PersonName'
import { ChatDropArea } from '../tasks/components/ChatDropArea'
import { ChatScopeProvider } from '../tasks/components/ChatScope'
import { FileKindIcon } from '../tasks/components/AttachStrip'
import { MessageComposer } from '../tasks/components/MessageComposer'
import { MessageList } from '../tasks/components/MessageList'
import { PeopleList } from '../tasks/components/PeoplePicker'
import { messagesOf } from '../tasks/selectors'
import { useDrafts } from '../tasks/useComposerDraft'
import {
  GROUP_LABELS,
  LEAVE_STATUS_LABELS,
  LEAVE_STATUS_TONE,
  TYPE_LABELS,
  bookingMonth,
  canWithdraw,
  describePeriod,
  formatAmount,
  isApproverOf,
  isDayType,
  isMine,
} from './leaveRules'
import { useLeaveActions } from './useLeaveActions'
import { downloadItem } from '../viewer/fileStore'
import { leaveFileEntry } from '../viewer/items'
import { useDocViewer } from '../viewer/ViewerContext'
import { ViewableRow } from '../viewer/ViewableRow'

export const leaveTitle = (r: LeaveRequest) => (r.type === 'DE_NGHI' ? `Đề nghị · ${r.group ? GROUP_LABELS[r.group] : 'Khác'}` : `${TYPE_LABELS[r.type]} · ${describePeriod(r)}`)

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-2 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="min-w-0 text-slate-800">{children}</dd>
    </div>
  )
}

/** Khối Duyệt của người duyệt (R-143): Duyệt · Từ chối (ghi chú bắt buộc) · Chuyển người duyệt. */
function ApproveBlock({ r, actorId }: { r: LeaveRequest; actorId: string }) {
  const { approve, reject, reassign } = useLeaveActions(actorId)
  const toast = useToast()
  const [note, setNote] = useState('')
  const [needNote, setNeedNote] = useState(false)
  return (
    <section aria-label="Duyệt" className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3">
      <h3 className="text-sm font-semibold text-amber-900">Đơn này đang chờ bạn duyệt</h3>
      <textarea
        value={note}
        onChange={(e) => {
          setNote(e.target.value)
          setNeedNote(false)
        }}
        rows={2}
        placeholder="Ghi chú (bắt buộc khi từ chối)"
        aria-label="Ghi chú khi duyệt hoặc từ chối"
        aria-invalid={needNote}
        className={`w-full rounded border bg-white p-2 text-sm ${needNote ? 'border-red-500' : 'border-amber-200'}`}
      />
      {needNote && <p role="alert" className="text-xs font-medium text-red-700">Nhập ghi chú khi từ chối.</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" size="sm" data-act="approve" onClick={() => approve(r)}>
          <CheckCircle2 size={14} /> Duyệt
        </Button>
        <Button
          size="sm"
          data-act="reject"
          onClick={() => {
            if (!note.trim()) {
              setNeedNote(true)
              return
            }
            reject(r, note)
          }}
        >
          <XCircle size={14} /> Từ chối
        </Button>
        <Popover
          width={320}
          trigger={({ toggle }) => (
            <Button size="sm" data-act="reassign" onClick={toggle}>
              Chuyển người duyệt
            </Button>
          )}
        >
          {(close) => (
            <PeopleList
              selected={[]}
              onPick={(id) => {
                if (id === r.senderId || id === actorId) {
                  toast({ title: 'Chọn người khác', detail: id === actorId ? 'Bạn đang là người duyệt.' : 'Người gửi không tự duyệt đơn của mình.' })
                  return
                }
                reassign(r, id)
                close()
              }}
            />
          )}
        </Popover>
      </div>
    </section>
  )
}

/** SCR-P-HR-002: panel chi tiết đơn, cùng kiểu panel 002 (R-141): dải chip, nội dung, tệp, tab Trao đổi dùng lại chat. */
export function LeavePanel({
  request,
  id,
  actorId,
  tab,
  onTab,
  onClose,
  onEdit,
}: {
  request?: LeaveRequest
  id: string
  actorId: string
  tab: 'chat' | null
  onTab: (t: 'chat' | null) => void
  onClose: () => void
  onEdit: (r: LeaveRequest) => void
}) {
  const mobile = useIsMobile()
  const navigate = useNavigate()
  const { messages, tasks } = useStore()
  const toast = useToast()
  const { openViewer } = useDocViewer()
  const drafts = useDrafts()
  const { withdraw, discardDraft } = useLeaveActions(actorId)
  const [expanded, setExpanded] = useState(false)
  const [confirmWithdraw, setConfirmWithdraw] = useState(false)
  const [sentTick, setSentTick] = useState(0)
  const bodyRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 })
  }, [id])

  // Toast không che nút Gửi của panel.
  useEffect(() => {
    document.body.dataset.panel = 'open'
    return () => {
      document.body.dataset.panel = ''
    }
  }, [])

  const count = useMemo(() => messages.filter((m) => m.taskId === id).length, [messages, id])
  const task = request?.taskId ? tasks.find((t) => t.id === request.taskId) : undefined

  const toolbar = (
    <div data-drag-handle className="flex cursor-grab items-center gap-2 border-b border-slate-200 px-3 py-2 active:cursor-grabbing">
      <span className="min-w-0 truncate text-sm font-semibold text-slate-700">{id}</span>
      <span className="ml-auto flex shrink-0 gap-1">
        {!mobile && (
          <button type="button" data-no-drag aria-label={expanded ? 'Thu nhỏ' : 'Mở rộng'} title={expanded ? 'Thu nhỏ' : 'Mở rộng'} onClick={() => setExpanded(!expanded)} className="rounded p-1.5 text-slate-600 hover:bg-slate-100">
            {expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
        )}
        <button type="button" data-no-drag aria-label="Đóng" onClick={onClose} className="rounded p-1.5 text-slate-600 hover:bg-slate-100">
          <X size={18} />
        </button>
      </span>
    </div>
  )

  const shell = (children: ReactNode) => (
    <Drawer expanded={expanded} onClose={onClose} label="Chi tiết đơn" storeKey="sp007.win.leave">
      {toolbar}
      {children}
    </Drawer>
  )

  if (!request) {
    return shell(
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-base font-semibold">Không tìm thấy đơn {id}</p>
        <Button variant="primary" onClick={onClose}>Đóng</Button>
      </div>,
    )
  }

  const r = request
  const related = [...new Set([r.senderId, r.approverId, r.handoverId].filter((x): x is string => !!x))]

  return shell(
    <>
      <div role="tablist" className="flex border-b border-slate-200">
        {([['detail', 'Chi tiết'], ['chat', `Trao đổi (${count})`]] as const).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={(tab ? 'chat' : 'detail') === k} type="button" onClick={() => onTab(k === 'chat' ? 'chat' : null)} className={`flex-1 py-2 text-sm font-medium ${(tab ? 'chat' : 'detail') === k ? 'border-b-2 border-indigo-600 text-indigo-700' : 'text-slate-500'}`}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'chat' ? (
        <>
          <p className="truncate border-b border-slate-100 px-4 py-1.5 text-xs text-slate-500">
            {r.id} · <span className="font-medium text-slate-700">{leaveTitle(r)}</span>
          </p>
          <ChatScopeProvider value={{ key: r.id, label: `${r.id} · ${TYPE_LABELS[r.type]}`, taskId: r.id, onQuote: (m, fragment) => drafts.patch(r.id, { replyTo: m, quote: fragment }) }}>
            <ChatDropArea className="flex min-h-0 flex-1 flex-col" onFiles={(f) => drafts.patch(r.id, { files: [...drafts.get(r.id).files, ...f] })}>
              <MessageList
                list={messagesOf(messages, r.id)}
                emptyText="Chưa có trao đổi. Gửi tin đầu tiên…"
                sentTick={sentTick}
                onReply={(m) => drafts.patch(r.id, { replyTo: m, quote: null })}
                createFor={() => null}
                onOpenCreated={() => {}}
              />
              <MessageComposer target={{ taskId: r.id }} relatedIds={related} draft={drafts.get(r.id)} onDraft={(p) => drafts.patch(r.id, p)} onSent={() => setSentTick((t) => t + 1)} />
            </ChatDropArea>
          </ChatScopeProvider>
        </>
      ) : (
        <div ref={bodyRef} data-detail-body className="min-h-0 flex-1 overflow-y-auto">
          <div className="px-4 pb-2 pt-3">
            <p className="text-xs text-slate-500">{r.id} · {TYPE_LABELS[r.type]}</p>
            <h2 className="text-lg font-semibold leading-snug">{leaveTitle(r)}</h2>
          </div>
          <div data-chip-strip className="flex flex-wrap items-center gap-1.5 px-4 pb-3">
            <Badge tone={LEAVE_STATUS_TONE[r.status]}>{LEAVE_STATUS_LABELS[r.status]}</Badge>
            <Badge>{formatAmount(r)}</Badge>
            <PersonName id={r.senderId} variant="chip" size={20} />
          </div>
          <div className="space-y-4 px-4 pb-6">
            {isApproverOf(r, actorId) && <ApproveBlock r={r} actorId={actorId} />}
            {r.status === 'CHO_DUYET' && !isApproverOf(r, actorId) && (
              <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Chờ <PersonName id={r.approverId} variant="approver" /> duyệt
              </p>
            )}
            {r.status === 'TU_CHOI' && (
              <p data-reject-note className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
                <span className="font-semibold">{personName(r.approverId)} đã từ chối{r.decidedAt ? ` lúc ${formatDateTime(r.decidedAt)}` : ''}.</span> Ghi chú: {r.decisionNote}
              </p>
            )}
            {r.status === 'DA_DUYET' && (
              <p className="rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-900">
                {personName(r.approverId)} đã duyệt{r.decidedAt ? ` lúc ${formatDateTime(r.decidedAt)}` : ''}.{r.type === 'DE_NGHI' ? ' Đề nghị không ghi công.' : ' Chờ ghi công.'}
              </p>
            )}
            {r.status === 'DA_GHI_CONG' && <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-900">Đã ghi vào bảng công tháng {bookingMonth(r)}.</p>}

            <dl className="space-y-2">
              <Field label="Người gửi"><PersonName id={r.senderId} variant="row" size={26} /></Field>
              <Field label="Người duyệt"><PersonName id={r.approverId} variant="approver" /></Field>
              {r.type !== 'DE_NGHI' && r.from && r.to && (
                <Field label="Thời gian">{formatDateTime(r.from)} – {formatDateTime(r.to)}</Field>
              )}
              {r.type !== 'DE_NGHI' && <Field label={isDayType(r.type) ? 'Số ngày' : 'Số giờ'}>{formatAmount(r)}</Field>}
              {r.type === 'DE_NGHI' && <Field label="Nhóm đề nghị">{r.group ? GROUP_LABELS[r.group] : 'Khác'}</Field>}
              {r.money ? <Field label="Số tiền">{formatAmount(r)}</Field> : null}
              <Field label={r.type === 'DE_NGHI' ? 'Nội dung' : 'Lý do'}>{r.reason}</Field>
              {r.handoverId && <Field label="Bàn giao việc cho"><PersonName id={r.handoverId} variant="chip" size={20} /></Field>}
              {r.taskId && (
                <Field label="Việc liên quan">
                  <button type="button" onClick={() => navigate(`/giao-viec?viec=${r.taskId}`)} className="text-left text-indigo-700 hover:underline">
                    {r.taskId}{task ? ` · ${task.name}` : ''}
                  </button>
                </Field>
              )}
              <Field label="Gửi lúc">{formatDateTime(r.createdAt)}</Field>
            </dl>

            <section aria-label="Tệp đính kèm" className="space-y-1.5">
              <h3 className="text-sm font-semibold text-slate-800">Tệp đính kèm ({r.files.length})</h3>
              {r.files.length === 0 ? (
                <p className="text-sm text-slate-500">Không có tệp.</p>
              ) : (
                <ul className="space-y-1.5">
                  {r.files.map((f, i) => {
                    const view = () => openViewer(r.files.map((x, j) => leaveFileEntry(r, x, j)), i)
                    return (
                      <ViewableRow
                        key={f.name + i}
                        data-leave-file={f.name}
                        onView={view}
                        extra={[{ label: 'Tải về', icon: <Download size={14} />, onClick: () => void downloadItem({ id: `${r.id}#${i + 1}`, name: f.name, fileKey: f.fileKey }, toast) }]}
                        className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-sm"
                      >
                        <FileKindIcon kind={f.kind} />
                        <button type="button" title={`Xem ${f.name}`} onClick={view} className="min-w-0 flex-1 truncate text-left font-medium text-indigo-700 hover:underline">{f.name}</button>
                        <span className="text-xs text-slate-500">{formatSize(f.sizeKb)}</span>
                      </ViewableRow>
                    )
                  })}
                </ul>
              )}
            </section>

            {r.status === 'NHAP' && isMine(r, actorId) && (
              <div className="flex gap-2">
                <Button variant="primary" size="sm" data-act="edit-draft" onClick={() => onEdit(r)}>
                  <Pencil size={14} /> Sửa và gửi
                </Button>
                <Button size="sm" onClick={() => discardDraft(r)}>Bỏ nháp</Button>
              </div>
            )}
            {canWithdraw(r, actorId) && (
              <Button size="sm" data-act="withdraw" onClick={() => setConfirmWithdraw(true)} className="border-red-300 text-red-700 hover:bg-red-50">
                <Undo2 size={14} /> Thu hồi đơn
              </Button>
            )}
          </div>
        </div>
      )}
      {confirmWithdraw && (
        <Modal
          title="Thu hồi đơn"
          width={420}
          onClose={() => setConfirmWithdraw(false)}
          footer={
            <>
              <Button onClick={() => setConfirmWithdraw(false)}>Giữ đơn</Button>
              <Button
                variant="danger"
                onClick={() => {
                  withdraw(r)
                  setConfirmWithdraw(false)
                }}
              >
                Thu hồi
              </Button>
            </>
          }
        >
          <p className="text-sm text-slate-700">Thu hồi đơn {r.id}? Đơn chuyển sang Đã huỷ.</p>
        </Modal>
      )}
    </>,
  )
}
