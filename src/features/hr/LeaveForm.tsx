import { Search, Trash2, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { DEMO_NOW } from '../../mock/demoToday'
import { personById, personName } from '../../mock/directory'
import { leaveRemaining, type LeaveFile, type LeaveRequest, type LeaveType, type ProposalGroup } from '../../mock/leaveRequests'
import { useDispatch, useStore } from '../../mock/store'
import { normalize } from '../../shared/format'
import { Button } from '../../shared/ui/Button'
import { DateTimeField } from '../../shared/ui/DateTimeField'
import { Modal } from '../../shared/ui/Modal'
import { Popover } from '../../shared/ui/Popover'
import { useToast } from '../../shared/ui/Toast'
import { draftFromFile, draftFromPasted, dragHasFiles } from '../tasks/chatFiles'
import { AttachMenu } from '../tasks/components/AttachMenu'
import { FileKindIcon } from '../tasks/components/AttachStrip'
import { FileDropZone } from '../tasks/components/FileDropZone'
import { PeoplePicker } from '../tasks/components/PeoplePicker'
import type { DraftFile } from '../tasks/useComposerDraft'
import { draftEntry } from '../viewer/items'
import { hasMemoryFile } from '../viewer/fileStore'
import { useDocViewer } from '../viewer/ViewerContext'
import { ViewableRow } from '../viewer/ViewableRow'
import { RenamableFile } from '../files/RenamableFile'
import { kindFromName } from '../tasks/docRules'
import {
  DAY_PRESETS,
  GROUP_LABELS,
  GROUP_ORDER,
  TYPE_LABELS,
  TYPE_ORDER,
  applyPreset,
  calcAmount,
  defaultApprover,
  formatMoney,
  formatNum,
  hasMoney,
  isDayType,
  isHourType,
  nextLeaveCode,
  nextWorkday,
  todayValue,
  type DayPreset,
} from './leaveRules'

type Group = 'files' | 'handover' | 'task'
const GROUPS: { key: Group; label: string }[] = [
  { key: 'files', label: 'Tệp đính kèm' },
  { key: 'handover', label: 'Người nhận bàn giao việc' },
  { key: 'task', label: 'Công việc liên quan' },
]
const MAX_FILES = 10
const label = 'mb-1 block text-xs font-semibold text-slate-600'
const chipCls = (on: boolean) => `rounded-full border px-2.5 py-1 text-xs font-medium ${on ? 'border-indigo-600 bg-indigo-50 text-indigo-800' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`

/** Khoảng thời gian mặc định theo loại (R-142): nghỉ = cả ngày làm việc kế tiếp; đi muộn / làm thêm = giờ trong ngày mô phỏng. */
function defaultRange(type: LeaveType): { from: string; to: string } {
  if (isDayType(type)) return { from: `${nextWorkday()}T08:00`, to: `${nextWorkday()}T17:00` }
  if (type === 'LAM_THEM_GIO') return { from: todayValue('17:30'), to: todayValue('19:00') }
  return { from: todayValue('08:00'), to: todayValue('09:00') }
}

interface FileRow extends LeaveFile {
  key: string
  /** R-150: tên đề xuất theo quy tắc. */
  ruleName?: string
}

/** Chọn công việc liên quan: danh sách có ô tìm, bỏ dấu. */
function TaskPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { tasks } = useStore()
  const [q, setQ] = useState('')
  const picked = tasks.find((t) => t.id === value)
  const list = tasks.filter((t) => !t.parentId && normalize(`${t.id} ${t.name}`).includes(normalize(q))).slice(0, 30)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Popover
        width={340}
        trigger={({ toggle }) => (
          <button type="button" aria-label="Chọn công việc liên quan" onClick={toggle} className="inline-flex h-9 max-w-full items-center gap-2 rounded-md border border-slate-300 bg-white px-2 text-sm hover:bg-slate-50">
            <Search size={14} className="shrink-0 text-slate-400" />
            <span className="truncate">{picked ? `${picked.id} · ${picked.name}` : 'Chọn việc'}</span>
          </button>
        )}
      >
        {(close) => (
          <div>
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo mã hoặc tên việc" className="mb-2 h-9 w-full rounded-md border border-slate-300 px-2 text-sm" />
            <ul className="max-h-60 overflow-y-auto">
              {list.length === 0 && <li className="px-2 py-3 text-sm text-slate-500">Không có việc phù hợp</li>}
              {list.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(t.id)
                      close()
                    }}
                    className="block w-full rounded px-2 py-1.5 text-left text-sm hover:bg-slate-100"
                  >
                    <span className="font-medium">{t.id}</span> · {t.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Popover>
      {picked && (
        <button type="button" aria-label="Bỏ việc liên quan" onClick={() => onChange('')} className="rounded p-1 text-slate-500 hover:bg-slate-100">
          <X size={14} />
        </button>
      )}
    </div>
  )
}

/** SCR-P-HR-001: form Gửi đơn (R-142). `editing` = mở lại một Nháp. */
export function LeaveForm({ actorId, editing, onClose, onSent }: { actorId: string; editing?: LeaveRequest; onClose: () => void; onSent: (r: LeaveRequest) => void }) {
  const { leaveRequests, tasks } = useStore()
  const dispatch = useDispatch()
  const toast = useToast()

  const init = editing
  const initType = init?.type ?? 'NGHI_PHEP_NAM'
  const initRange = init?.from && init.to ? { from: init.from.slice(0, 16), to: init.to.slice(0, 16) } : defaultRange(initType)
  const initApprover = init?.approverId ?? defaultApprover(actorId)

  const [type, setType] = useState<LeaveType>(initType)
  const [from, setFrom] = useState(initRange.from)
  const [to, setTo] = useState(initRange.to)
  const [reason, setReason] = useState(init?.reason ?? '')
  const [approverId, setApproverId] = useState(initApprover)
  const [group, setGroup] = useState<ProposalGroup | ''>(init?.group ?? '')
  const [moneyText, setMoneyText] = useState(init?.money ? String(init.money) : '')
  const [files, setFiles] = useState<FileRow[]>((init?.files ?? []).map((f, i) => ({ ...f, key: `init-${i}` })))
  const [handoverId, setHandoverId] = useState(init?.handoverId ?? '')
  const [taskId, setTaskId] = useState(init?.taskId ?? '')
  const [open, setOpen] = useState<Group[]>(() => [...(init?.files.length ? (['files'] as Group[]) : []), ...(init?.handoverId ? (['handover'] as Group[]) : []), ...(init?.taskId ? (['task'] as Group[]) : [])])
  const [touched, setTouched] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [fromBad, setFromBad] = useState(false)
  const [toBad, setToBad] = useState(false)
  const [overLimit, setOverLimit] = useState(false)
  const [dropOver, setDropOver] = useState(false)
  const dropDepth = useRef(0)

  const proposal = type === 'DE_NGHI'
  const money = Number(moneyText || 0)
  const amount = proposal ? 0 : calcAmount(type, from, to)
  const baseRemaining = leaveRemaining(leaveRequests, actorId)
  const after = baseRemaining - amount
  const dirty = !!(reason.trim() || files.length || handoverId || taskId || moneyText || group) || (!!init && (type !== init.type || approverId !== init.approverId))

  const errors: string[] = []
  if (!proposal) {
    if (fromBad || toBad) errors.push('Ngày giờ chưa đúng dạng dd/mm/yyyy HH:mm.')
    else if (!(from < to)) errors.push('Thời gian kết thúc phải sau thời gian bắt đầu.')
    else if (amount <= 0) errors.push('Khoảng đã chọn chỉ có Thứ Bảy, Chủ nhật hoặc ngoài giờ làm việc.')
  } else {
    if (!group) errors.push('Chọn nhóm đề nghị.')
    if (hasMoney(group || undefined) && !(money > 0)) errors.push('Nhập số tiền.')
  }
  if (!reason.trim()) errors.push(proposal ? 'Nhập nội dung đề nghị.' : 'Nhập lý do.')
  if (!approverId) errors.push('Chọn người duyệt.')
  else if (approverId === actorId) errors.push('Không tự duyệt đơn của chính mình.')

  const changeType = (t: LeaveType) => {
    if (t === type) return
    // Đổi giữa nhóm nghỉ / giờ thì dùng khoảng mặc định của nhóm mới; trong cùng nhóm giữ nguyên.
    if (isDayType(t) !== isDayType(type) || isHourType(t) !== isHourType(type)) {
      if (t !== 'DE_NGHI') {
        const r = defaultRange(t)
        setFrom(r.from)
        setTo(r.to)
      }
    }
    setType(t)
  }

  const { openViewer } = useDocViewer()
  // R-149: xem tệp đính kèm trong form; tệp đã lưu của đơn (sửa nháp) mở bằng khoá tệp đã có.
  const viewRow = (key: string) =>
    openViewer(files.map((x) => draftEntry({ key: x.key, name: x.name, sizeKb: x.sizeKb, kind: x.kind, source: 'MAY', caption: '', fileKey: x.fileKey, originalName: x.originalName })), files.findIndex((x) => x.key === key))
  const addFiles = (more: DraftFile[]) => {
    setOpen((o) => (o.includes('files') ? o : [...o, 'files']))
    setFiles((rows) => {
      const room = MAX_FILES - rows.length
      setOverLimit(more.length > room)
      return [...rows, ...more.slice(0, Math.max(0, room)).map((f) => ({ key: f.key, name: f.name, sizeKb: f.sizeKb, kind: f.kind, fileKey: hasMemoryFile(f.key) ? f.key : undefined, originalName: f.originalName, ruleName: f.ruleName }))]
    })
  }

  const activePreset = (): DayPreset['key'] | null => {
    if (from.slice(0, 10) !== to.slice(0, 10)) return null
    return DAY_PRESETS.find((p) => from.slice(11) === p.from && to.slice(11) === p.to)?.key ?? null
  }

  const build = (status: 'NHAP' | 'CHO_DUYET'): LeaveRequest => {
    const id = init?.id ?? nextLeaveCode(leaveRequests)
    const fromIso = !proposal ? `${from}:00+07:00` : undefined
    const toIso = !proposal ? `${to}:00+07:00` : undefined
    return {
      id,
      type,
      senderId: actorId,
      approverId,
      status,
      from: fromIso,
      to: toIso,
      amount,
      reason: reason.trim(),
      group: proposal ? group || 'KHAC' : undefined,
      money: proposal && hasMoney(group || undefined) && money > 0 ? money : undefined,
      files: files.map(({ name, sizeKb, kind, fileKey, originalName }) => ({ name, sizeKb, kind, ...(fileKey ? { fileKey } : {}), ...(originalName && originalName !== name ? { originalName } : {}) })),
      handoverId: handoverId || undefined,
      taskId: taskId || undefined,
      createdAt: init?.createdAt ?? DEMO_NOW,
    }
  }

  const save = (r: LeaveRequest) => {
    if (init) dispatch({ type: 'LEAVE_UPDATE', id: r.id, patch: r })
    else dispatch({ type: 'LEAVE_ADD', request: r })
  }

  const submit = () => {
    setTouched(true)
    if (errors.length) return
    const r = build('CHO_DUYET')
    save(r)
    onSent(r)
    onClose()
  }

  const saveDraft = () => {
    const r = build('NHAP')
    save(r)
    toast({ title: `Đã lưu nháp ${r.id}`, detail: 'Mở lại từ danh sách để sửa và gửi.' })
    onClose()
  }

  const requestClose = () => (dirty ? setConfirming(true) : onClose())

  const footer = confirming ? (
    <>
      <span className="mr-auto self-center text-sm font-medium">Lưu nháp đơn đang nhập?</span>
      <Button onClick={() => setConfirming(false)}>Tiếp tục nhập</Button>
      <Button variant="danger" onClick={onClose}>Bỏ</Button>
      <Button variant="primary" onClick={saveDraft}>Lưu nháp</Button>
    </>
  ) : (
    <>
      <Button onClick={requestClose}>Huỷ</Button>
      <Button variant="primary" onClick={submit}>Gửi đơn</Button>
    </>
  )

  const preset = activePreset()
  const showErrors = touched && errors.length > 0

  return (
    <Modal title="Gửi đơn" width={760} onClose={confirming ? () => setConfirming(false) : requestClose} footer={footer}>
      <div
        data-leave-form
        className="relative space-y-4"
        onPaste={(e) => {
          if ((e.target as HTMLElement).closest('input, textarea, select')) return
          const imgs = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith('image/'))
          if (imgs.length === 0) return
          e.preventDefault()
          addFiles(imgs.map((f) => draftFromPasted(f)))
        }}
        onDragEnter={(e) => {
          if (!dragHasFiles(e)) return
          e.preventDefault()
          dropDepth.current++
          setDropOver(true)
        }}
        onDragOver={(e) => {
          if (dragHasFiles(e)) e.preventDefault()
        }}
        onDragLeave={(e) => {
          if (!dragHasFiles(e)) return
          dropDepth.current = Math.max(0, dropDepth.current - 1)
          if (dropDepth.current === 0) setDropOver(false)
        }}
        onDrop={(e) => {
          if (!dragHasFiles(e)) return
          e.preventDefault()
          dropDepth.current = 0
          setDropOver(false)
          addFiles(Array.from(e.dataTransfer.files).map((f) => draftFromFile(f)))
        }}
      >
        {dropOver && (
          <div data-drop-overlay className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-lg border-2 border-dashed border-indigo-500 bg-indigo-50/90 text-sm font-semibold text-indigo-800">
            Thả tệp vào đây để đính kèm
          </div>
        )}

        <div>
          <span className={label}>Loại đơn</span>
          <div role="group" aria-label="Loại đơn" className="flex flex-wrap gap-1.5">
            {TYPE_ORDER.map((t) => (
              <button key={t} type="button" data-leave-type={t} aria-pressed={type === t} onClick={() => changeType(t)} className={chipCls(type === t)}>
                {TYPE_LABELS[t]}
              </button>
            ))}
          </div>
        </div>

        {!proposal ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={label}>Thời gian</span>
              {isDayType(type) && (
                <div role="group" aria-label="Chọn nhanh" className="flex gap-1.5">
                  {DAY_PRESETS.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      data-day-preset={p.key}
                      aria-pressed={preset === p.key}
                      onClick={() => {
                        const r = applyPreset(from, p.key)
                        setFrom(r.from)
                        setTo(r.to)
                      }}
                      className={chipCls(preset === p.key)}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label htmlFor="lv-from" className="mb-0.5 block text-xs text-slate-500">Từ</label>
                <DateTimeField id="lv-from" value={from} onChange={setFrom} onValidityChange={setFromBad} />
              </div>
              <div>
                <label htmlFor="lv-to" className="mb-0.5 block text-xs text-slate-500">Đến</label>
                <DateTimeField id="lv-to" value={to} onChange={setTo} onValidityChange={setToBad} />
              </div>
            </div>
            <p data-leave-amount className="text-sm font-medium text-slate-800">
              {isDayType(type) ? 'Số ngày' : 'Số giờ'}: {formatNum(amount)}
            </p>
            {type === 'NGHI_PHEP_NAM' && (
              <p data-leave-balance className={`rounded px-2 py-1 text-xs font-medium ${after < 0 ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-700'}`}>
                Còn phép 2026: {formatNum(baseRemaining)} ngày → sau đơn này: {formatNum(after)} ngày
                {after < 0 && ` (vượt ${formatNum(-after)} ngày, vẫn gửi được)`}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <div>
              <span className={label}>Nhóm đề nghị</span>
              <div role="group" aria-label="Nhóm đề nghị" className="flex flex-wrap gap-1.5">
                {GROUP_ORDER.map((g) => (
                  <button key={g} type="button" data-proposal-group={g} aria-pressed={group === g} onClick={() => setGroup(g)} className={chipCls(group === g)}>
                    {GROUP_LABELS[g]}
                  </button>
                ))}
              </div>
            </div>
            {hasMoney(group || undefined) && (
              <div>
                <label htmlFor="lv-money" className={label}>Số tiền</label>
                <div className="flex items-center gap-2">
                  <input
                    id="lv-money"
                    inputMode="numeric"
                    value={moneyText ? formatMoney(Number(moneyText)).replace(' đ', '') : ''}
                    onChange={(e) => setMoneyText(e.target.value.replace(/\D/g, '').slice(0, 12))}
                    placeholder="0"
                    className="h-10 w-48 rounded-md border border-slate-300 px-2 text-right text-sm"
                  />
                  <span className="text-sm text-slate-600">đồng</span>
                </div>
              </div>
            )}
          </div>
        )}

        <div>
          <label htmlFor="lv-reason" className={label}>{proposal ? 'Nội dung đề nghị' : 'Lý do'} *</label>
          <textarea id="lv-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className="w-full rounded-md border border-slate-300 p-2 text-sm" />
        </div>

        <div>
          <span className={label}>Người duyệt</span>
          <div className="flex flex-wrap items-center gap-2">
            <PeoplePicker label="Người duyệt" value={approverId} onChange={setApproverId} className="h-10" />
            {approverId === defaultApprover(actorId) && <span className="text-xs text-slate-500">Tự điền theo vai trò của {personName(actorId)}</span>}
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
                onClick={() => setOpen((o) => (o.includes(g.key) ? o.filter((x) => x !== g.key) : [...o, g.key]))}
                className={chipCls(open.includes(g.key))}
              >
                {open.includes(g.key) ? '− ' : '+ '}{g.label}
              </button>
            ))}
          </div>
        </div>

        {open.includes('files') && (
          <div data-files-group>
            <div className="mb-1 flex items-center justify-between">
              <span className={label}>Tệp đính kèm ({files.length}/{MAX_FILES})</span>
              <AttachMenu onFiles={addFiles} />
            </div>
            <FileDropZone legacyAttr={false} onFiles={addFiles} error={overLimit ? `Tối đa ${MAX_FILES} tệp; các tệp thừa đã bị bỏ qua.` : null} />
            <ul className="mt-2 space-y-1.5">
              {files.map((f) => (
                <ViewableRow key={f.key} data-file-row={f.name} onView={() => viewRow(f.key)} onRemove={() => setFiles(files.filter((x) => x.key !== f.key))} className="flex flex-wrap items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs">
                  <FileKindIcon kind={f.kind} />
                  <RenamableFile name={f.name} originalName={f.originalName} ruleName={f.ruleName} onRename={(name) => setFiles(files.map((x) => (x.key === f.key ? { ...x, name, kind: kindFromName(name) } : x)))}>
                    <button type="button" data-file-name title={`Xem ${f.name}`} onClick={() => viewRow(f.key)} className="block max-w-full truncate text-left font-medium hover:text-indigo-700 hover:underline">{f.name}</button>
                  </RenamableFile>
                  <button type="button" aria-label={`Bỏ ${f.name}`} onClick={() => setFiles(files.filter((x) => x.key !== f.key))} className="rounded p-1 text-slate-500 hover:bg-slate-200">
                    <Trash2 size={14} />
                  </button>
                </ViewableRow>
              ))}
            </ul>
          </div>
        )}
        {open.includes('handover') && (
          <div>
            <span className={label}>Người nhận bàn giao việc</span>
            <div className="flex items-center gap-2">
              <PeoplePicker label="Người nhận bàn giao" value={handoverId} onChange={setHandoverId} className="h-10" />
              {handoverId && (
                <button type="button" aria-label="Bỏ người nhận bàn giao" onClick={() => setHandoverId('')} className="rounded p-1 text-slate-500 hover:bg-slate-100">
                  <X size={14} />
                </button>
              )}
            </div>
            {handoverId && personById.get(handoverId) && handoverId === actorId && <p className="mt-1 text-xs text-amber-800">Người nhận bàn giao đang là chính bạn.</p>}
          </div>
        )}
        {open.includes('task') && (
          <div>
            <span className={label}>Công việc liên quan</span>
            <TaskPicker value={taskId} onChange={setTaskId} />
            {taskId && tasks.some((t) => t.id === taskId) && <p className="mt-1 text-xs text-slate-500">Việc này sẽ hiện liên kết tới đơn, và đơn hiện liên kết tới việc.</p>}
          </div>
        )}

        {showErrors && (
          <ul role="alert" className="space-y-0.5 rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {errors.map((e) => <li key={e}>{e}</li>)}
          </ul>
        )}
      </div>
    </Modal>
  )
}
