import { Trash2 } from 'lucide-react'
import { Fragment, useRef, useState } from 'react'
import { DEMO_NOW, ME } from '../../mock/demoToday'
import { useDispatch, useStore } from '../../mock/store'
import { projects } from '../../mock/projects'
import { personById } from '../../mock/directory'
import { units } from '../../mock/units'
import type { ChecklistItem, Priority, RepeatEvery, Task } from '../../mock/types'
import { addMinutes, dayNumber, dayNumberOf, dayParts, formatDateTime, fromInputValue, isBefore, toInputValue } from '../../shared/format'
import { Button } from '../../shared/ui/Button'
import { DateTimeField } from '../../shared/ui/DateTimeField'
import { Modal } from '../../shared/ui/Modal'
import { AttachMenu } from './components/AttachMenu'
import { FileDropZone } from './components/FileDropZone'
import { FileKindIcon } from './components/AttachStrip'
import { draftFromFile, draftFromPasted, dragHasFiles } from './chatFiles'
import { kindFromName } from './docRules'
import { RenamableFile } from '../files/RenamableFile'
import type { DraftFile } from './useComposerDraft'
import { draftEntry } from '../viewer/items'
import { hasMemoryFile } from '../viewer/fileStore'
import { useDocViewer } from '../viewer/ViewerContext'
import { ViewableRow } from '../viewer/ViewableRow'
import { DependencyAdder, type NewRelation } from './components/DependencyAdder'
import { PeopleMultiPicker, PeoplePicker } from './components/PeoplePicker'
import { RichEditor } from './components/RichEditor'
import { REPEAT_LABELS } from './repeat'
import { leaveDueWarning } from '../hr/leaveRules'
import { PRIORITY_LABELS, PRIORITY_ORDER } from './labels'
import { describeRelationSentence, formatTaskId, setTeam, TEAM_ROLES, validateTaskName, type Team } from './rules'

type Group = 'time' | 'repeat' | 'project' | 'output' | 'checklist' | 'deps'

const GROUPS: { key: Group; label: string }[] = [
  { key: 'project', label: 'Dự án' },
  { key: 'output', label: 'Kết quả phải đạt' },
  { key: 'checklist', label: 'Checklist' },
  { key: 'deps', label: 'Phụ thuộc' },
  { key: 'time', label: 'Thời gian' },
  { key: 'repeat', label: 'Lặp lại' },
]

const DEFAULT_DUE = `${toInputValue(DEMO_NOW).slice(0, 10)}T17:00`
/** R-117: chip chọn nhanh Hạn theo thời lượng, tính từ lúc giao. */
const DUE_PRESETS: { label: string; minutes: number }[] = [
  { label: '2 giờ', minutes: 120 },
  { label: '4 giờ', minutes: 240 },
  { label: '1 ngày', minutes: 1440 },
  { label: '3 ngày', minutes: 4320 },
  { label: '1 tuần', minutes: 10080 },
]
/** YK-054: Thứ Sáu này, Cuối tháng (17:00). */
const at17 = (dn: number) => {
  const { y, m, d } = dayParts(dn)
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}T17:00`
}
const TODAY_N = dayNumber(DEMO_NOW)
const DUE_DAYS: { label: string; value: string }[] = [
  // Ngày 0 (01/01/1970) là thứ Năm, nên (n + 4) % 7 = 5 là thứ Sáu.
  { label: 'Thứ Sáu này', value: at17(TODAY_N + ((5 - ((TODAY_N + 4) % 7) + 7) % 7)) },
  { label: 'Cuối tháng', value: at17(dayNumberOf(dayParts(TODAY_N).y, dayParts(TODAY_N).m + 1, 1) - 1) },
]
/** R-128: vai trò chọn được cho tệp đính kèm khi giao việc. */
const FILE_ROLE_CHOICES: { value: 'DAU_VAO' | 'THAM_KHAO' | 'DANG_LAM'; label: string }[] = [
  { value: 'DAU_VAO', label: 'Đầu vào' },
  { value: 'THAM_KHAO', label: 'Tham khảo' },
  { value: 'DANG_LAM', label: 'Đang làm' },
]
const MAX_FILES = 10

interface FileRow {
  key: string
  /** Tên chuẩn gợi ý (R-108), sửa được. */
  name: string
  sizeKb: number
  kind: string
  caption: string
  role: 'DAU_VAO' | 'THAM_KHAO' | 'DANG_LAM'
  /** R-150 */
  originalName?: string
  ruleName?: string
}

const DEFAULT_START = toInputValue(DEMO_NOW)
const DEFAULT_PRIORITY: Priority = 'BINH_THUONG'

/** SCR-P-TASK-003. State cục bộ, R-70…R-76. */
export interface TaskPrefill {
  name: string
  description: string
  /** Người theo dõi mặc định (R-127). */
  followerIds?: string[]
}

export function NewTaskModal({ onClose, onCreated, prefill, dueIso }: { onClose: () => void; onCreated: (task: Task, rels: NewRelation[]) => void; prefill?: TaskPrefill; /** Hạn gợi ý (bấm ô trống của Lịch, R-138). */ dueIso?: string }) {
  const { tasks, dependencies, nextTaskNum, leaveRequests } = useStore()
  const dispatch = useDispatch()
  const newId = formatTaskId(nextTaskNum)

  const [name, setName] = useState(prefill?.name ?? '')
  const [touched, setTouched] = useState(false)
  const [ownerId, setOwnerId] = useState(ME)
  const initialDue = dueIso ? toInputValue(dueIso) : DEFAULT_DUE
  const [due, setDue] = useState(initialDue)
  const [priority, setPriority] = useState<Priority>(DEFAULT_PRIORITY)
  const [open, setOpen] = useState<Group[]>([])
  const [description, setDescription] = useState(prefill?.description ?? '')
  const [start, setStart] = useState(DEFAULT_START)
  const [preset, setPreset] = useState<string | null>(null)
  const [projectId, setProjectId] = useState('')
  const [noDue, setNoDue] = useState(false)
  const myUnit = personById.get(ME)?.unitId ?? ''
  const [unitId, setUnitId] = useState(myUnit)
  const [every, setEvery] = useState<RepeatEvery | ''>('')
  const [until, setUntil] = useState('')
  const [untilBad, setUntilBad] = useState(false)
  const [expectedOutput, setExpectedOutput] = useState('')
  const [team, setTeamState] = useState<Team>({ coOwnerIds: [], helperIds: [], followerIds: prefill?.followerIds ?? [] })
  const { coOwnerIds, helperIds, followerIds } = team
  const pickOwner = (id: string) => {
    setOwnerId(id)
    setTeamState((t) => ({ coOwnerIds: t.coOwnerIds.filter((x) => x !== id), helperIds: t.helperIds.filter((x) => x !== id), followerIds: t.followerIds.filter((x) => x !== id) }))
  }
  const [items, setItems] = useState<string[]>([])
  const [itemDraft, setItemDraft] = useState('')
  const [rels, setRels] = useState<NewRelation[]>([])
  const [adderKey, setAdderKey] = useState(0)
  const [confirming, setConfirming] = useState(false)
  const [dueBad, setDueBad] = useState(false)
  const [startBad, setStartBad] = useState(false)
  const [fileRows, setFileRows] = useState<FileRow[]>([])
  const [overLimit, setOverLimit] = useState(false)
  const [dropOver, setDropOver] = useState(false)
  const dropDepth = useRef(0)

  const leaveWarning = (dueIso: string) => leaveDueWarning(leaveRequests, ownerId, dueIso)
  const nameError = validateTaskName(name)
  const pastDue = !noDue && !!due && isBefore(fromInputValue(due), DEMO_NOW)
  const dirty =
    name.trim() !== (prefill?.name ?? '') ||
    start !== DEFAULT_START ||
    ownerId !== ME ||
    due !== initialDue ||
    noDue ||
    unitId !== myUnit ||
    every !== '' ||
    priority !== DEFAULT_PRIORITY ||
    description.trim() !== (prefill?.description ?? '').trim() ||
    projectId !== '' ||
    expectedOutput.trim() !== '' ||
    coOwnerIds.length > 0 ||
    helperIds.length > 0 ||
    followerIds.join() !== (prefill?.followerIds ?? []).join() ||
    items.length > 0 ||
    fileRows.length > 0 ||
    rels.length > 0

  const { openViewer } = useDocViewer()
  // R-149: xem tệp đính kèm ngay trong form (←/→ qua các tệp của form).
  const viewRow = (key: string) => openViewer(fileRows.map((x) => draftEntry({ key: x.key, name: x.name, sizeKb: x.sizeKb, kind: x.kind, source: 'MAY', caption: x.caption, originalName: x.originalName })), fileRows.findIndex((x) => x.key === key))

  /** R-128: thêm tệp từ hộp chọn R-125, tên chuẩn gợi ý, vai trò mặc định Đầu vào, tối đa 10. */
  const addFiles = (more: DraftFile[]) => {
    setFileRows((rows) => {
      const room = MAX_FILES - rows.length
      setOverLimit(more.length > room)
      const taken = more.slice(0, Math.max(0, room)).map((f) => ({
        key: f.key,
        name: f.name,
        originalName: f.originalName,
        ruleName: f.ruleName,
        sizeKb: f.sizeKb,
        kind: f.kind,
        caption: f.caption,
        role: 'DAU_VAO' as const,
      }))
      return [...rows, ...taken]
    })
  }

  const requestClose = () => (dirty ? setConfirming(true) : onClose())
  const toggleGroup = (g: Group) => setOpen((o) => (o.includes(g) ? o.filter((x) => x !== g) : [...o, g]))

  const addItem = () => {
    const t = itemDraft.trim()
    if (!t) return
    setItems([...items, t])
    setItemDraft('')
  }

  const submit = () => {
    setTouched(true)
    if (nameError || (!noDue && (!due || dueBad)) || startBad) return
    const repeats = open.includes('repeat') && !!every && !noDue
    if (repeats && untilBad) return
    const checklist: ChecklistItem[] = items.map((text, i) => ({ id: `c-${newId.slice(2)}-${i + 1}`, text, done: false }))
    const task: Task = {
      id: newId,
      name: name.trim(),
      projectId: projectId || undefined,
      ownerId,
      assignerId: ME,
      approverId: ME,
      coOwnerIds,
      helperIds,
      followerIds,
      status: 'MOI',
      priority,
      due: noDue ? '' : fromInputValue(due),
      unitId: unitId || undefined,
      repeat: repeats ? { every: every as RepeatEvery, until: until ? fromInputValue(until) : undefined } : undefined,
      startDate: fromInputValue(start || DEFAULT_START),
      viewedBy: [],
      description: description.trim(),
      expectedOutput: expectedOutput.trim(),
      checklist,
      outputAcceptance: 'CHUA',
    }
    dispatch({ type: 'ADD_TASK', task })
    for (const r of rels) {
      dispatch({ type: 'ADD_DEP', dep: { ...r, checkpointSatisfied: r.type === 'MOC' ? false : undefined } })
    }
    // R-128: tệp đính kèm thành tài liệu của việc mới với vai trò đã chọn (source = việc).
    for (const role of ['DAU_VAO', 'THAM_KHAO', 'DANG_LAM'] as const) {
      const files = fileRows.filter((f) => f.role === role).map((f) => ({ name: f.name.trim() || 'Tai_lieu.pdf', sizeKb: f.sizeKb, caption: f.caption.trim() || undefined, fileKey: hasMemoryFile(f.key) ? f.key : undefined, originalName: f.originalName }))
      if (files.length) dispatch({ type: 'ADD_FILES_TO_TASK', taskId: task.id, role, files })
    }
    onCreated(task, rels)
    onClose()
  }

  const footer = confirming ? (
    <>
      <span className="mr-auto self-center text-sm font-medium">Bỏ nội dung đang nhập?</span>
      <Button onClick={() => setConfirming(false)}>Tiếp tục nhập</Button>
      <Button variant="danger" onClick={onClose}>Bỏ</Button>
    </>
  ) : (
    <>
      <span className="mr-auto self-center text-xs text-slate-500">Giao lúc <strong className="text-slate-700">{formatDateTime(DEMO_NOW)}</strong></span>
      <Button onClick={requestClose}>Huỷ</Button>
      <Button variant="primary" title="Ctrl + Enter" onClick={submit}>Giao việc</Button>
    </>
  )

  const label = 'mb-1 block text-xs font-semibold text-slate-600'
  const input = 'h-10 w-full rounded-md border border-slate-300 px-2 text-sm'

  return (
    <Modal title="Giao việc" width={880} onClose={confirming ? () => setConfirming(false) : requestClose} footer={footer}>
      <div
        data-new-task-form
        className="relative"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.defaultPrevented && !confirming) {
            e.preventDefault()
            submit()
          }
        }}
        onPaste={(e) => {
          const t = e.target as HTMLElement
          if (t.closest('input, textarea, select')) return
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
        {/* YK-059: hai cột; tên, mô tả bên trái, người, hạn, ưu tiên bên phải, vừa một màn hình. */}
        <div className="grid grid-cols-1 gap-x-5 gap-y-3 md:grid-cols-[minmax(0,1fr)_19rem] md:grid-rows-[auto_1fr]">
        <div>
          <label htmlFor="nt-name" className={label}>Tên việc *</label>
          <input
            id="nt-name"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => name && setTouched(true)}
            aria-invalid={touched && !!nameError}
            className={`${input} ${touched && nameError ? 'border-red-500' : ''}`}
          />
          {touched && nameError && <p role="alert" className="mt-1 text-xs text-red-600">{nameError}</p>}
        </div>
        <div className="space-y-3 md:col-start-2 md:row-span-2 md:row-start-1 md:border-l md:border-slate-200 md:pl-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-1">
          <div>
            <span className={label}>Phụ trách</span>
            <PeoplePicker label="Phụ trách" value={ownerId} onChange={pickOwner} className="h-10 w-full" />
          </div>
          {/* YK-064: ba vai trò độc lập, mỗi vai trò một dòng. */}
          <div data-team className="sm:col-span-2 md:col-span-1 grid grid-cols-[auto_1fr] items-start gap-x-3 gap-y-1.5">
            {TEAM_ROLES.map((r) => (
              <Fragment key={r.key}>
                <span title={r.hint} className="flex h-7 items-center text-xs font-semibold text-slate-600">{r.label}</span>
                <PeopleMultiPicker label={`người ${r.label.toLowerCase()}`} value={team[r.key]} onChange={(ids) => setTeamState((t) => setTeam(t, r.key, ids, ownerId))} />
              </Fragment>
            ))}
          </div>
          <div className="sm:col-span-2 md:col-span-1">
            <label htmlFor="nt-due" className={label}>Hạn</label>
            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
              {DUE_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setDue(toInputValue(addMinutes(DEMO_NOW, p.minutes)))
                    setPreset(p.label)
                    setNoDue(false)
                  }}
                  className="rounded-full border border-slate-300 px-2 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {p.label}
                </button>
              ))}
              {DUE_DAYS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setDue(p.value)
                    setPreset(p.label)
                    setNoDue(false)
                  }}
                  className="rounded-full border border-slate-300 px-2 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                aria-pressed={noDue}
                onClick={() => {
                  setNoDue(!noDue)
                  setPreset(null)
                  setDueBad(false)
                }}
                className={`rounded-full border px-2 py-0.5 text-xs font-medium ${noDue ? 'border-indigo-600 bg-indigo-50 text-indigo-800' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}
              >
                Chưa có hạn
              </button>
              {preset && due && <span className="text-xs font-medium text-indigo-700">→ {formatDateTime(fromInputValue(due))}</span>}
            </div>
            {!noDue && <DateTimeField id="nt-due" value={due} onChange={(v) => { setDue(v); setPreset(null) }} onValidityChange={setDueBad} />}
            {pastDue && <p className="mt-1 rounded bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900">Hạn đã qua</p>}
            {!noDue && !!due && !dueBad && leaveWarning(fromInputValue(due)) && <p data-leave-warning role="alert" className="mt-1 rounded bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900">{leaveWarning(fromInputValue(due))}</p>}
          </div>
        </div>
          <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5 text-xs font-semibold text-slate-600">
            <label htmlFor="nt-priority">Ưu tiên</label>
            <select id="nt-priority" value={priority} onChange={(e) => setPriority(e.target.value as Priority)} className="h-8 w-full min-w-0 rounded-md border border-slate-300 bg-white px-1.5 text-sm font-normal">
              {PRIORITY_ORDER.map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
            </select>
            <label htmlFor="nt-unit">Đơn vị</label>
            <select id="nt-unit" data-new-unit title="Đơn vị phụ trách" value={unitId} onChange={(e) => setUnitId(e.target.value)} className="h-8 w-full min-w-0 rounded-md border border-slate-300 bg-white px-1.5 text-sm font-normal">
              {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>
        </div>
        <div className="min-w-0 space-y-3">
          <div>
            <span className={label}>Mô tả</span>
            <RichEditor id="nt-desc" label="Mô tả" value={description} onChange={setDescription} relatedIds={[...new Set([ownerId, ...coOwnerIds, ...helperIds, ...followerIds])].filter((x) => x !== ME)} />
          </div>
          <div data-files-group>
            <div className="mb-1 flex items-center justify-between">
              <span className={label}>Tệp đính kèm ({fileRows.length}/{MAX_FILES})</span>
              <AttachMenu onFiles={addFiles} />
            </div>
            <FileDropZone legacyAttr={false} label="Kéo thả tệp vào đây hoặc Chọn tệp (ưu tiên .md)" onFiles={addFiles} error={overLimit ? `Tối đa ${MAX_FILES} tệp mỗi lần; các tệp thừa đã bị bỏ qua.` : null} />
            <ul className="space-y-1.5">
              {fileRows.map((f) => (
                <ViewableRow key={f.key} data-file-row={f.name} onView={() => viewRow(f.key)} onRemove={() => setFileRows(fileRows.filter((x) => x.key !== f.key))} className="flex flex-wrap items-center gap-2 rounded-md border border-slate-200 bg-slate-50 p-2 text-xs">
                  <FileKindIcon kind={f.kind} />
                  <RenamableFile name={f.name} originalName={f.originalName} ruleName={f.ruleName} onRename={(name) => setFileRows(fileRows.map((x) => (x.key === f.key ? { ...x, name, kind: kindFromName(name) } : x)))}>
                    <button type="button" data-file-name title={`Xem ${f.name}`} onClick={() => viewRow(f.key)} className="block max-w-full truncate text-left font-medium text-slate-800 hover:text-indigo-700 hover:underline">{f.name}</button>
                  </RenamableFile>
                  <input
                    aria-label={`Chú thích cho ${f.name}`}
                    placeholder="Chú thích"
                    value={f.caption}
                    onChange={(e) => setFileRows(fileRows.map((x) => (x.key === f.key ? { ...x, caption: e.target.value } : x)))}
                    className="h-8 w-28 rounded border border-slate-300 bg-white px-1.5 text-xs"
                  />
                  <select
                    aria-label={`Vai trò của ${f.name}`}
                    value={f.role}
                    onChange={(e) => setFileRows(fileRows.map((x) => (x.key === f.key ? { ...x, role: e.target.value as FileRow['role'] } : x)))}
                    className="h-8 rounded border border-slate-300 bg-white px-1 text-xs"
                  >
                    {FILE_ROLE_CHOICES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                  </select>
                  <button type="button" aria-label={`Bỏ ${f.name}`} onClick={() => setFileRows(fileRows.filter((x) => x.key !== f.key))} className="rounded p-1 text-slate-500 hover:bg-slate-200">
                    <Trash2 size={14} />
                  </button>
                </ViewableRow>
              ))}
            </ul>
          </div>
        <div>
          <p className={label}>Thêm chi tiết</p>
          <div className="flex flex-wrap gap-1.5">
            {GROUPS.map((g) => (
              <button
                key={g.key}
                type="button"
                aria-pressed={open.includes(g.key)}
                onClick={() => toggleGroup(g.key)}
                className={`rounded-full border px-2.5 py-1 text-xs font-medium ${open.includes(g.key) ? 'border-indigo-600 bg-indigo-50 text-indigo-800' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}
              >
                {open.includes(g.key) ? '− ' : '+ '}{g.label}
              </button>
            ))}
          </div>
        </div>

        {open.includes('time') && (
          <div>
            <label htmlFor="nt-start" className={label}>Bắt đầu</label>
            <DateTimeField id="nt-start" value={start} onChange={setStart} onValidityChange={setStartBad} />
            {!noDue && !!start && !!due && isBefore(fromInputValue(due), fromInputValue(start)) && (
              <p className="mt-1 rounded bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900">Ngày bắt đầu sau hạn</p>
            )}
          </div>
        )}
        {open.includes('repeat') && (
          <div data-repeat-group>
            <label htmlFor="nt-repeat" className={label}>Lặp lại</label>
            <div className="grid gap-2 sm:grid-cols-2">
              <select id="nt-repeat" value={every} onChange={(e) => setEvery(e.target.value as RepeatEvery | '')} className={input}>
                <option value="">Không lặp</option>
                {Object.entries(REPEAT_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
              {every && (
                <label className="flex items-center gap-2 text-xs text-slate-600">
                  Đến
                  <DateTimeField ariaLabel="Lặp đến ngày" value={until} onChange={setUntil} onValidityChange={setUntilBad} className="flex-1" />
                </label>
              )}
            </div>
            {every && <p className="mt-1 text-xs text-slate-500">{noDue ? 'Cần có hạn mới lặp được.' : 'Xong kỳ này thì hệ thống tạo việc kỳ sau. Để trống "Đến" nếu chưa biết ngày dừng.'}</p>}
          </div>
        )}
        {open.includes('project') && (
          <div>
            <label htmlFor="nt-project" className={label}>Dự án (tuỳ chọn)</label>
            <select id="nt-project" value={projectId} onChange={(e) => setProjectId(e.target.value)} className={input}>
              <option value="">Không thuộc dự án</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        )}
        {open.includes('output') && (
          <div>
            <label htmlFor="nt-output" className={label}>Kết quả phải đạt</label>
            <textarea id="nt-output" rows={2} value={expectedOutput} onChange={(e) => setExpectedOutput(e.target.value)} className="w-full rounded-md border border-slate-300 p-2 text-sm" />
          </div>
        )}
        {open.includes('checklist') && (
          <div>
            <span className={label}>Checklist</span>
            <ul className="mb-2 space-y-1">
              {items.map((t, i) => (
                <li key={`${t}-${i}`} className="flex items-center gap-2 rounded bg-slate-50 px-2 py-1 text-sm">
                  <span className="flex-1">{t}</span>
                  <button type="button" aria-label="Xoá mục" onClick={() => setItems(items.filter((_, j) => j !== i))} className="text-slate-400 hover:text-red-600"><Trash2 size={14} /></button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <input
                value={itemDraft}
                onChange={(e) => setItemDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addItem()
                  }
                }}
                placeholder="Thêm mục checklist"
                aria-label="Thêm mục checklist"
                className="h-9 min-w-0 flex-1 rounded-md border border-slate-300 px-2 text-sm"
              />
              <Button size="md" onClick={addItem} disabled={!itemDraft.trim()}>Thêm</Button>
            </div>
          </div>
        )}
        {open.includes('deps') && (
          <div>
            <span className={label}>Phụ thuộc</span>
            {rels.length > 0 && (
              <ul className="mb-2 space-y-1">
                {rels.map((r, i) => (
                  <li key={i} className="flex items-center gap-2 rounded bg-slate-50 px-2 py-1 text-sm">
                    <span className="flex-1">
                      {describeRelationSentence(r.type, r.waitingId, r.blockerId, r.checkpointLabel)}
                    </span>
                    <button type="button" aria-label="Bỏ phụ thuộc" onClick={() => setRels(rels.filter((_, j) => j !== i))} className="text-slate-400 hover:text-red-600"><Trash2 size={14} /></button>
                  </li>
                ))}
              </ul>
            )}
            <DependencyAdder
              key={adderKey}
              selfId={newId}
              lockDirection
              tasks={tasks}
              relations={[...dependencies, ...rels]}
              onAdd={(r) => {
                setRels([...rels, r])
                setAdderKey(adderKey + 1)
              }}
            />
          </div>
        )}
        </div>
        </div>
      </div>
    </Modal>
  )
}
