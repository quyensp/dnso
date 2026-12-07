import { PickParentDialog, useReparent } from './components/ParentDialogs'
import { ArrowLeft, CheckCircle2, Maximize2, Minimize2, Pencil, Plus, Undo2, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { DEMO_NOW, ME } from '../../mock/demoToday'
import { projectById } from '../../mock/directory'
import { units } from '../../mock/units'
import { useDispatch, useLookups, useStore } from '../../mock/store'
import type { Task } from '../../mock/types'
import { useIsMobile } from '../../shared/useMediaQuery'
import { Button } from '../../shared/ui/Button'
import { PersonName } from '../people/PersonName'
import { Drawer } from '../../shared/ui/Drawer'
import { useToast } from '../../shared/ui/Toast'
import { ChecklistSection, SubtaskSection } from './components/ChecklistSection'
import { DependencyPanel } from './components/DependencyPanel'
import { TaskChatTab } from './components/TaskChatTab'
import { TaskDocs } from './components/TaskDocs'
import { TaskLeaveNotes } from './components/TaskLeaveNotes'
import { RelatedPeople, TaskPropertyBar } from './components/TaskPropertyBar'
import { TaskResult } from './components/TaskResult'
import { HeadButton, SectionHead } from './components/SectionHead'
import { RichEditor, RichView } from './components/RichEditor'
import { relatedIdsOf, taskUnit } from './selectors'
import { validateTaskName } from './rules'
import { draftFromFile, dragHasFiles } from './chatFiles'
import { ROLE_LABELS } from './labels'
import { autoRole } from './docRules'
import { takeDocPrefill } from '../docs/docPrefill'
import { seriesFor, suggestForTask } from '../files/uploadPlan'
import { useDrafts } from './useComposerDraft'
import type { TaskUrlState } from './useTaskUrlState'

function ApproveBlock({ task }: { task: Task }) {
  const dispatch = useDispatch()
  const toast = useToast()
  const [note, setNote] = useState('')
  if (task.status !== 'CHO_DUYET') return null
  if (task.approverId !== ME) {
    return <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">Chờ <PersonName id={task.approverId ?? ''} variant="approver" /> duyệt</p>
  }
  return (
    <section aria-label="Duyệt" className="rounded-lg border border-amber-300 bg-amber-50 p-2">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold text-amber-900">Chờ bạn duyệt</h3>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ghi chú khi trả lại (tuỳ chọn)" aria-label="Ghi chú khi trả lại" className="h-8 min-w-40 flex-1 rounded border border-amber-200 bg-white px-2 text-sm" />
        <Button variant="primary" size="sm" onClick={() => dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { status: 'HOAN_THANH' } })}>
          <CheckCircle2 size={14} /> Duyệt
        </Button>
        <Button
          size="sm"
          onClick={() => {
            dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { status: 'DANG_LAM', returned: { by: ME, at: DEMO_NOW, note: note.trim() } } })
            toast({ title: `Đã trả lại ${task.id}`, detail: note.trim() ? `Ghi chú: ${note.trim()}` : undefined })
            setNote('')
          }}
        >
          <Undo2 size={14} /> Trả lại
        </Button>
      </div>
    </section>
  )
}

function Description({ task }: { task: Task }) {
  const dispatch = useDispatch()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(task.description)
  const box = useRef<HTMLDivElement>(null)
  const [more, setMore] = useState(false)
  useLayoutEffect(() => {
    if (box.current && !open) setMore(box.current.scrollHeight > box.current.clientHeight + 2)
  }, [task.description, open, editing])
  const save = () => {
    dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { description: draft.trim() } })
    setEditing(false)
  }
  if (editing) {
    return (
      <section aria-label="Mô tả" className="space-y-2">
        <h3 className="text-sm font-semibold text-slate-800">Mô tả</h3>
        <RichEditor autoFocus label="Mô tả" value={draft} onChange={setDraft} relatedIds={relatedIdsOf(task)} />
        <div className="flex gap-2">
          <Button size="sm" variant="primary" onClick={save}>Lưu</Button>
          <Button size="sm" onClick={() => { setDraft(task.description); setEditing(false) }}>Huỷ</Button>
        </div>
      </section>
    )
  }
  if (!task.description) {
    return (
      <section aria-label="Mô tả">
        <SectionHead title="Mô tả">
          <HeadButton onClick={() => { setDraft(''); setEditing(true) }}><Plus size={14} /> Thêm mô tả</HeadButton>
        </SectionHead>
      </section>
    )
  }
  return (
    <section aria-label="Mô tả">
      <SectionHead title="Mô tả">
        {(more || open) && <HeadButton onClick={() => setOpen(!open)}>{open ? 'Thu gọn' : 'Xem thêm'}</HeadButton>}
        <HeadButton aria-label="Sửa mô tả" onClick={() => { setDraft(task.description); setEditing(true) }}><Pencil size={13} /> Sửa</HeadButton>
      </SectionHead>
      <div ref={box} className={open ? '' : 'max-h-24 overflow-hidden'}>
        <RichView value={task.description} className="text-sm text-slate-700" />
      </div>
    </section>
  )
}

/** YK-050: bấm vào tên để sửa; Enter lưu, Esc bỏ. */
function TaskTitle({ task }: { task: Task }) {
  const dispatch = useDispatch()
  const [draft, setDraft] = useState<string | null>(null)
  if (draft === null) {
    return (
      <h2 className="text-lg font-semibold leading-snug">
        <button type="button" data-edit-title title="Bấm để sửa tên" onClick={() => setDraft(task.name)} className="-mx-1 cursor-text rounded px-1 text-left hover:bg-slate-100">
          {task.name}
        </button>
      </h2>
    )
  }
  const error = validateTaskName(draft)
  const save = () => {
    if (!error && draft.trim() !== task.name) dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { name: draft.trim() } })
    setDraft(null)
  }
  return (
    <div>
      <input
        autoFocus
        aria-label="Tên việc"
        aria-invalid={!!error}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing && !error) e.currentTarget.blur()
          if (e.key === 'Escape') {
            e.stopPropagation()
            setDraft(null)
          }
        }}
        className={`w-full rounded border px-1 text-lg font-semibold leading-snug ${error ? 'border-red-500' : 'border-slate-300'}`}
      />
      {error && <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}

/** SCR-P-TASK-002. Overlay anh em của danh sách (R-15). */
export function TaskDetailPanel({ url }: { url: TaskUrlState }) {
  const { taskById } = useLookups()
  const mobile = useIsMobile()
  const [expanded, setExpanded] = useState(false)
  const { messages, tasks, docs, taskDocs } = useStore()
  const drafts = useDrafts()
  const toast = useToast()
  /** R-127: đang kéo tệp qua panel (hiện vùng thả theo vai trò) và ảnh dán chờ xác nhận. */
  const [fileDrag, setFileDrag] = useState(false)
  const dragDepth = useRef(0)
  const tab = url.tab ? 'chat' : 'detail'
  /** R-84: chip tệp trong tin → sang Chi tiết rồi cuộn tới nhóm chứa tệp. */
  const [pendingDoc, setPendingDoc] = useState<string | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const [pickingParent, setPickingParent] = useState(false)
  const { detach } = useReparent()
  const id = url.viec ?? ''
  const task = taskById.get(id)
  const prev = url.previous ? taskById.get(url.previous) : undefined

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 })
  }, [id])

  const addFiles = (files: { name: string; sizeKb: number; fileKey?: string; originalName?: string; seriesId?: string }[]) => {
    if (!task || files.length === 0) return
    dispatch({ type: 'ADD_FILES_TO_TASK', taskId: task.id, files })
    toast({ title: files.every((f) => f.seriesId) ? `Đã tải bản mới của ${files.length} tệp` : `Đã thêm ${files.length} tệp vào ${ROLE_LABELS[autoRole(task, ME)]}` })
  }

  // Toast không che nút Gửi của panel: nâng toast lên khi panel mở.
  useEffect(() => {
    document.body.dataset.panel = 'open'
    return () => {
      document.body.dataset.panel = ''
    }
  }, [])

  // YK-077: "Gửi vào trao đổi" ở dòng tệp → ô soạn có sẵn @tệp.
  useEffect(() => {
    const docId = tab === 'chat' ? takeDocPrefill(id) : undefined
    const d = docId ? docs.find((x) => x.id === docId) : undefined
    if (!d) return
    const cur = drafts.get(id)
    drafts.patch(id, { text: `${cur.text}${cur.text && !/\s$/.test(cur.text) ? ' ' : ''}@${d.name} `, picked: [...cur.picked.filter((p) => p.id !== d.id), { id: d.id, name: d.name, title: d.caption, related: true, docKind: d.kind }] })
    // eslint-disable-next-line
  }, [tab, id])

  // R-105: mở panel một việc thì ghi P-01 đã xem.
  const exists = !!task
  const dispatch = useDispatch()
  useEffect(() => {
    if (exists) dispatch({ type: 'MARK_VIEWED', taskId: id, personId: ME })
  }, [exists, id, dispatch])

  useEffect(() => {
    if (!pendingDoc || tab !== 'detail') return
    const root = bodyRef.current
    const item = root?.querySelector<HTMLElement>(`[data-doc-id="${pendingDoc}"]`)
    const target = item ?? root?.querySelector<HTMLElement>('section[aria-label="Tài liệu"]')
    target?.scrollIntoView({ block: 'center' })
    if (item) {
      item.classList.add('ring-2', 'ring-yellow-300')
      window.setTimeout(() => item.classList.remove('ring-2', 'ring-yellow-300'), 2000)
    }
    setPendingDoc(null)
  }, [pendingDoc, tab])

  const toolbar = (
    <div data-drag-handle className="flex min-h-11 cursor-grab items-center gap-2 border-b border-slate-200 px-3 active:cursor-grabbing">
      {url.previous && (
        <button type="button" data-no-drag onClick={url.goBack} title={`Quay lại ${url.previous}${prev ? ` · ${prev.name}` : ''}`} className="inline-flex shrink-0 items-center gap-1 py-2 text-sm font-medium text-indigo-700 hover:underline">
          <ArrowLeft size={15} /> {url.previous}
        </button>
      )}
      {task && (
        <div role="tablist" data-no-drag className="flex gap-1 self-stretch">
          {([['detail', 'Chi tiết'], ['chat', `Trao đổi (${messages.filter((m) => m.taskId === task.id).length})`]] as const).map(([k, label]) => (
            <button key={k} role="tab" aria-selected={tab === k} type="button" onClick={() => url.setTab(k === 'chat' ? 'trao-doi' : null)} className={`border-b-2 px-3 text-sm font-medium ${tab === k ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
              {label}
            </button>
          ))}
        </div>
      )}
      <span className="ml-auto flex shrink-0 gap-1">
        {!mobile && (
          <button type="button" data-no-drag aria-label={expanded ? 'Thu nhỏ' : 'Mở rộng'} title={expanded ? 'Thu nhỏ' : 'Mở rộng'} onClick={() => setExpanded(!expanded)} className="rounded p-1.5 text-slate-600 hover:bg-slate-100">
            {expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
        )}
        <button type="button" data-no-drag aria-label="Đóng" onClick={url.closePanel} className="rounded p-1.5 text-slate-600 hover:bg-slate-100">
          <X size={18} />
        </button>
      </span>
    </div>
  )

  if (!task) {
    return (
      <Drawer expanded={expanded} onClose={url.closePanel}>
        {toolbar}
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
          <p className="text-base font-semibold">Không tìm thấy việc {id}</p>
          <Button variant="primary" onClick={url.closePanel}>Đóng</Button>
        </div>
      </Drawer>
    )
  }

  const hasSubs = tasks.some((t) => t.parentId === task.id)
  const parent = task.parentId ? taskById.get(task.parentId) : undefined
  const project = task.projectId ? projectById.get(task.projectId) : undefined
  /** R-136: người làm (không phải người giao/duyệt) thấy Đầu vào trước Kết quả; lãnh đạo và người giao thấy Kết quả ngay dưới dải thuộc tính. */
  const inputFirst = task.ownerId === ME && task.assignerId !== ME && task.approverId !== ME

  /** R-127: vùng thả là cả panel đang thấy (tiêu đề, tab, thân), không phụ thuộc cuộn. Tab Trao đổi có vùng thả riêng ở ô soạn. */
  const dropProps = tab === 'chat' ? {} : {
    onDragEnter: (e: React.DragEvent) => {
      if (!dragHasFiles(e)) return
      e.preventDefault()
      dragDepth.current++
      setFileDrag(true)
    },
    onDragOver: (e: React.DragEvent) => {
      if (dragHasFiles(e)) e.preventDefault()
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!dragHasFiles(e)) return
      dragDepth.current = Math.max(0, dragDepth.current - 1)
      if (dragDepth.current === 0) setFileDrag(false)
    },
    onDrop: (e: React.DragEvent) => {
      if (!dragHasFiles(e)) return
      e.preventDefault()
      dragDepth.current = 0
      setFileDrag(false)
      // YK-076: thả vào panel thì tự xếp nhóm; trùng tài liệu đã có thì thành bản mới.
      const mine = docs.filter((x) => taskDocs.some((td) => td.taskId === id && td.docId === x.id))
      addFiles(Array.from(e.dataTransfer.files).map((f) => draftFromFile(f)).map((d) => ({ name: suggestForTask(mine, d.originalName ?? d.name), sizeKb: d.sizeKb, fileKey: d.key, originalName: d.originalName, seriesId: seriesFor(mine, d.name)?.seriesId })))
    },
  }

  return (
    <Drawer expanded={expanded} onClose={url.closePanel}>
      <div {...dropProps} className="relative flex min-h-0 flex-1 flex-col">
      {toolbar}
      {tab === 'chat' ? (
        <>
          <p className="truncate border-b border-slate-100 px-4 py-1.5 text-xs text-slate-500">
            {task.id} · <span className="font-medium text-slate-700">{task.name}</span>
          </p>
          <TaskChatTab
            key={task.id}
            task={task}
            url={url}
            draft={drafts.get(task.id)}
            onDraft={(p) => drafts.patch(task.id, p)}
            onOpenFile={(docId) => {
              setPendingDoc(docId)
              url.setTab(null)
            }}
          />
        </>
      ) : (
        <div
          ref={bodyRef}
          data-detail-body
          className="@container relative min-h-0 flex-1 overflow-y-auto"
        >
          <div className="flex items-start gap-3 px-4 pb-1 pt-2">
           <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-slate-500">
              {task.id}
              {project ? ` · ${project.name}` : ' · Không thuộc dự án'}
              {' · '}
              <select
                aria-label="Đơn vị phụ trách"
                title="Đơn vị phụ trách"
                value={taskUnit(task) ?? ''}
                onChange={(e) => dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { unitId: e.target.value } })}
                className="field-sizing-content max-w-full cursor-pointer rounded border-0 bg-transparent p-0 text-xs text-slate-500 hover:text-indigo-700"
              >
                {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </p>
            <TaskTitle key={task.id} task={task} />
            {!parent && !hasSubs && (
              <button type="button" data-put-parent onClick={() => setPickingParent(true)} className="mt-0.5 text-xs text-slate-500 hover:text-indigo-700 hover:underline">+ Đưa vào việc cha</button>
            )}
            {pickingParent && <PickParentDialog ids={[task.id]} onClose={() => setPickingParent(false)} />}
            {parent && (
             <span className="flex items-baseline gap-2">
              <button type="button" onClick={() => url.openTask(parent.id, true)} className="mt-1 text-xs text-indigo-700 hover:underline">
                Việc nhỏ của {parent.id} · {parent.name}
              </button>
              <button type="button" onClick={() => setPickingParent(true)} className="shrink-0 text-xs text-slate-500 hover:underline">Đổi</button>
              <button type="button" onClick={() => detach([task.id])} className="shrink-0 text-xs text-slate-500 hover:underline">Tách ra</button>
             </span>
            )}
           </div>
           <RelatedPeople task={task} />
          </div>
          <TaskPropertyBar task={task} />
          <TaskLeaveNotes task={task} />
          <div key={task.id} data-panel-order={inputFirst ? 'dau-vao-truoc' : 'ket-qua-truoc'} className="space-y-2 px-4 pb-2 pt-2">
            <ApproveBlock task={task} />
            <TaskDocs task={task} inputFirst={inputFirst} />
            {/* YK-059: hai cột khi cửa sổ đủ rộng; hẹp (ghép với chat, điện thoại) thì một cột. */}
            <div className="grid grid-cols-1 gap-x-5 gap-y-3 @xl:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Description task={task} />
                <SubtaskSection task={task} url={url} />
                <DependencyPanel task={task} url={url} />
              </div>
              <div className="min-w-0 space-y-3">
                <ChecklistSection task={task} url={url} />
                <TaskResult task={task} />
              </div>
            </div>
          </div>
        </div>
      )}
      {fileDrag && (
        <div data-drop-overlay className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center border-2 border-dashed border-indigo-500 bg-indigo-50/90 text-sm font-semibold text-indigo-800">
          Thả tệp vào đây để đính kèm
        </div>
      )}
      </div>
    </Drawer>
  )
}
