import { ArrowLeft, CheckCircle2, Maximize2, Minimize2, Plus, Undo2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ME } from '../../mock/demoToday'
import { personName, projectById } from '../../mock/directory'
import { useDispatch, useLookups, useStore } from '../../mock/store'
import type { DocRole, Task } from '../../mock/types'
import { useIsMobile } from '../../shared/useMediaQuery'
import { Button } from '../../shared/ui/Button'
import { Drawer } from '../../shared/ui/Drawer'
import { Modal } from '../../shared/ui/Modal'
import { useToast } from '../../shared/ui/Toast'
import { ChecklistSection } from './components/ChecklistSection'
import { DependencyPanel } from './components/DependencyPanel'
import { TaskChatTab } from './components/TaskChatTab'
import { TaskDocs } from './components/TaskDocs'
import { TaskPropertyBar } from './components/TaskPropertyBar'
import { TaskResult } from './components/TaskResult'
import { draftFromPasted, dragHasFiles } from './chatFiles'
import { ROLE_LABELS } from './labels'
import { useDrafts } from './useComposerDraft'
import type { TaskUrlState } from './useTaskUrlState'

function ApproveBlock({ task }: { task: Task }) {
  const dispatch = useDispatch()
  const toast = useToast()
  const [note, setNote] = useState('')
  if (task.status !== 'CHO_DUYET') return null
  if (task.approverId !== ME) {
    return <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">Chờ {personName(task.approverId)} duyệt</p>
  }
  return (
    <section aria-label="Duyệt" className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3">
      <h3 className="text-sm font-semibold text-amber-900">Việc này đang chờ bạn duyệt</h3>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Ghi chú khi trả lại (tuỳ chọn)" aria-label="Ghi chú khi trả lại" className="w-full rounded border border-amber-200 bg-white p-2 text-sm" />
      <div className="flex gap-2">
        <Button variant="primary" size="sm" onClick={() => dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { status: 'HOAN_THANH' } })}>
          <CheckCircle2 size={14} /> Duyệt
        </Button>
        <Button
          size="sm"
          onClick={() => {
            dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { status: 'DANG_LAM' } })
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
  const save = () => {
    dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { description: draft.trim() } })
    setEditing(false)
  }
  if (editing) {
    return (
      <section aria-label="Mô tả" className="space-y-2">
        <h3 className="text-sm font-semibold text-slate-800">Mô tả</h3>
        <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={4} aria-label="Mô tả" className="w-full rounded border border-slate-300 p-2 text-sm" />
        <div className="flex gap-2">
          <Button size="sm" variant="primary" onClick={save}>Lưu</Button>
          <Button size="sm" onClick={() => { setDraft(task.description); setEditing(false) }}>Huỷ</Button>
        </div>
      </section>
    )
  }
  if (!task.description) {
    return (
      <Button size="sm" onClick={() => { setDraft(''); setEditing(true) }}>
        <Plus size={14} /> Thêm mô tả
      </Button>
    )
  }
  return (
    <section aria-label="Mô tả" className="space-y-1">
      <h3 className="text-sm font-semibold text-slate-800">Mô tả</h3>
      <p className={`text-sm text-slate-700 ${open ? '' : 'line-clamp-2'}`}>{task.description}</p>
      <div className="flex gap-3 text-xs">
        <button type="button" className="text-indigo-700 underline" onClick={() => setOpen(!open)}>{open ? 'Thu gọn' : 'Xem thêm'}</button>
        <button type="button" className="text-slate-600 underline" onClick={() => { setDraft(task.description); setEditing(true) }}>Sửa</button>
      </div>
    </section>
  )
}

/** SCR-P-TASK-002. Overlay anh em của danh sách (R-15). */
export function TaskDetailPanel({ url }: { url: TaskUrlState }) {
  const { taskById } = useLookups()
  const mobile = useIsMobile()
  const [expanded, setExpanded] = useState(false)
  const { messages } = useStore()
  const drafts = useDrafts()
  const toast = useToast()
  /** R-127: đang kéo tệp qua panel (hiện vùng thả theo vai trò) và ảnh dán chờ xác nhận. */
  const [fileDrag, setFileDrag] = useState(false)
  const dragDepth = useRef(0)
  const [pastedImages, setPastedImages] = useState<{ name: string; sizeKb: number }[] | null>(null)
  const tab = url.tab ? 'chat' : 'detail'
  /** R-84: chip tệp trong tin → sang Chi tiết rồi cuộn tới nhóm chứa tệp. */
  const [pendingDoc, setPendingDoc] = useState<string | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const id = url.viec ?? ''
  const task = taskById.get(id)
  const prev = url.previous ? taskById.get(url.previous) : undefined

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 })
  }, [id])

  const addFiles = (files: { name: string; sizeKb: number }[], role: DocRole) => {
    if (!task || files.length === 0) return
    dispatch({ type: 'ADD_FILES_TO_TASK', taskId: task.id, role, files })
    toast({ title: `Đã thêm ${files.length} tệp vào ${ROLE_LABELS[role]}` })
  }

  // R-127: dán ảnh (Ctrl+V) khi panel mở mà không có ô nhập nào được chọn → hỏi thêm vào tài liệu của việc.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (e.defaultPrevented || document.querySelector('[aria-modal="true"]')) return
      const t = e.target as HTMLElement | null
      if (t && (t.closest('input, textarea, select, [contenteditable="true"]') || t.isContentEditable)) return
      const imgs = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith('image/'))
      if (imgs.length === 0) return
      e.preventDefault()
      setPastedImages(imgs.map((f) => draftFromPasted(f)).map((d) => ({ name: d.name, sizeKb: d.sizeKb })))
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  }, [])

  // Toast không che nút Gửi của panel: nâng toast lên khi panel mở.
  useEffect(() => {
    document.body.dataset.panel = 'open'
    return () => {
      document.body.dataset.panel = ''
    }
  }, [])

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
    const target = item?.closest<HTMLElement>('[data-role-group]') ?? root?.querySelector<HTMLElement>('section[aria-label="Tài liệu"]')
    target?.scrollIntoView({ block: 'center' })
    if (item) {
      item.classList.add('ring-2', 'ring-yellow-300')
      window.setTimeout(() => item.classList.remove('ring-2', 'ring-yellow-300'), 2000)
    }
    setPendingDoc(null)
  }, [pendingDoc, tab])

  const toolbar = (
    <div data-drag-handle className="flex cursor-grab items-center gap-2 border-b border-slate-200 px-3 py-2 active:cursor-grabbing">
      {url.previous && (
        <button type="button" data-no-drag onClick={url.goBack} className="inline-flex min-w-0 items-center gap-1 text-sm font-medium text-indigo-700 hover:underline">
          <ArrowLeft size={15} className="shrink-0" />
          <span className="truncate">Quay lại {url.previous}{prev ? ` · ${prev.name}` : ''}</span>
        </button>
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

  const parent = task.parentId ? taskById.get(task.parentId) : undefined
  const project = task.projectId ? projectById.get(task.projectId) : undefined

  return (
    <Drawer expanded={expanded} onClose={url.closePanel}>
      {toolbar}
      <div role="tablist" className="flex border-b border-slate-200">
        {([['detail', 'Chi tiết'], ['chat', `Trao đổi (${messages.filter((m) => m.taskId === task.id).length})`]] as const).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} type="button" onClick={() => url.setTab(k === 'chat' ? 'trao-doi' : null)} className={`flex-1 py-2 text-sm font-medium ${tab === k ? 'border-b-2 border-indigo-600 text-indigo-700' : 'text-slate-500'}`}>
            {label}
          </button>
        ))}
      </div>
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
          className="min-h-0 flex-1 overflow-y-auto"
          onDragEnter={(e) => {
            if (!dragHasFiles(e)) return
            e.preventDefault()
            dragDepth.current++
            setFileDrag(true)
          }}
          onDragOver={(e) => {
            if (dragHasFiles(e)) e.preventDefault()
          }}
          onDragLeave={(e) => {
            if (!dragHasFiles(e)) return
            dragDepth.current = Math.max(0, dragDepth.current - 1)
            if (dragDepth.current === 0) setFileDrag(false)
          }}
          onDrop={(e) => {
            if (!dragHasFiles(e)) return
            e.preventDefault()
            dragDepth.current = 0
            setFileDrag(false)
            // R-127: thả ở chỗ khác trong panel → Chưa phân loại.
            addFiles(Array.from(e.dataTransfer.files).map((f) => ({ name: f.name, sizeKb: Math.max(1, Math.round(f.size / 1024)) })), 'CHUA_PHAN_LOAI')
          }}
        >
          <div className="px-4 pb-2 pt-3">
            <p className="text-xs text-slate-500">
              {task.id}
              {project ? ` · ${project.name}` : ' · Không thuộc dự án'}
            </p>
            <h2 className="text-lg font-semibold leading-snug">{task.name}</h2>
            {parent && (
              <button type="button" onClick={() => url.openTask(parent.id, true)} className="mt-1 text-xs text-indigo-700 hover:underline">
                Việc nhỏ của {parent.id} · {parent.name}
              </button>
            )}
          </div>
          <TaskPropertyBar task={task} />
          <div key={task.id} className="space-y-4 px-4 py-4">
            <ApproveBlock task={task} />
            <TaskResult task={task} />
            <DependencyPanel task={task} url={url} />
            <ChecklistSection task={task} url={url} />
            <TaskDocs task={task} fileDrag={fileDrag} onDropFiles={(role, files) => { dragDepth.current = 0; setFileDrag(false); addFiles(files, role) }} />
            <Description task={task} />
          </div>
        </div>
      )}
      {pastedImages && (
        <Modal
          title="Thêm ảnh vào tài liệu của việc?"
          width={440}
          onClose={() => setPastedImages(null)}
          footer={
            <>
              <Button onClick={() => setPastedImages(null)}>Huỷ</Button>
              <Button variant="primary" onClick={() => { addFiles(pastedImages, 'CHUA_PHAN_LOAI'); setPastedImages(null) }}>Thêm</Button>
            </>
          }
        >
          <p className="text-sm">Ảnh dán ({pastedImages.map((p) => p.name).join(', ')}) sẽ vào nhóm Chưa phân loại của {task.id}.</p>
        </Modal>
      )}
    </Drawer>
  )
}
