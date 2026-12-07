import { MessageSquare, Paperclip } from 'lucide-react'
import { useEffect, useRef, useState, type MouseEvent, type SyntheticEvent } from 'react'
import { createPortal } from 'react-dom'
import { ME } from '../../../mock/demoToday'
import { personName } from '../../../mock/directory'
import { useStore } from '../../../mock/store'
import type { Task } from '../../../mock/types'
import { formatDate, formatSize } from '../../../shared/format'
import { useDocViewer } from '../../viewer/ViewerContext'
import { firstLine } from '../rules'
import { latestDocs, unreadOf } from '../signals'
import type { TaskUrlState } from '../useTaskUrlState'
import { FileKindIcon } from './AttachStrip'

const stop = (e: SyntheticEvent) => e.stopPropagation()
const WIDTH = 340
/** Mỗi lúc chỉ một danh sách tệp mở. */
const OPEN_EVENT = 'sp007:files-panel'

/** 📎: rê chuột hiện tên, chú thích từng tệp; bấm tệp là mở. Cảm ứng: chạm để hiện danh sách. */
function FilesBadge({ tasks }: { tasks: Task[] }) {
  const store = useStore()
  const { openViewer } = useDocViewer()
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number; max: number } | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const btn = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const files = tasks.flatMap((t) => latestDocs(store, t.id).map((doc) => ({ doc, task: t })))
  const ids = [...new Set(files.map((f) => f.doc.id))]

  const show = () => {
    const r = btn.current?.getBoundingClientRect()
    if (!r) return
    window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: btn.current }))
    const left = Math.max(8, Math.min(r.left, window.innerWidth - WIDTH - 8))
    const below = window.innerHeight - r.bottom - 12
    const above = r.top - 12
    setPos(below < 220 && above > below ? { left, bottom: window.innerHeight - r.top, max: above } : { left, top: r.bottom, max: below })
  }
  const later = (run: () => void, ms: number) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(run, ms)
  }
  const hide = () => {
    window.clearTimeout(timer.current)
    setPos(null)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const shown = !!pos
  useEffect(() => {
    if (!shown) return
    const away = (e: Event) => {
      const t = e.target as Node
      if (!panel.current?.contains(t) && !btn.current?.contains(t)) setPos(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setPos(null)
      }
    }
    const other = (e: Event) => (e as CustomEvent).detail !== btn.current && setPos(null)
    window.addEventListener(OPEN_EVENT, other)
    document.addEventListener('scroll', away, true)
    document.addEventListener('mousedown', away)
    document.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener(OPEN_EVENT, other)
      document.removeEventListener('scroll', away, true)
      document.removeEventListener('mousedown', away)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [shown])

  if (ids.length === 0) return null
  const open = (docId: string) => {
    hide()
    openViewer(ids, Math.max(0, ids.indexOf(docId)))
  }
  const onClick = (e: MouseEvent) => {
    e.stopPropagation()
    if (window.matchMedia('(hover: none)').matches) {
      if (pos) hide()
      else show()
    } else open(ids[0])
  }
  return (
    <span onClick={stop} onKeyDown={stop} onContextMenu={stop} onTouchStart={stop} onMouseEnter={() => later(show, 120)} onMouseLeave={() => later(hide, 250)}>
      <button ref={btn} type="button" data-files-badge aria-label={`${ids.length} tệp đính kèm`} onClick={onClick} className="inline-flex h-5 items-center gap-0.5 rounded-full px-1 text-xs text-slate-500 hover:bg-slate-200 hover:text-slate-800">
        <Paperclip size={13} /> {ids.length}
      </button>
      {pos &&
        createPortal(
          <div ref={panel} data-files-panel style={{ width: Math.min(WIDTH, window.innerWidth - 16), left: pos.left, top: pos.top, bottom: pos.bottom, maxHeight: Math.min(360, pos.max) }} className="fixed z-[57] overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
            <ul aria-label="Tệp đính kèm">
              {files.map(({ doc, task }) => (
                <li key={`${task.id}-${doc.id}`}>
                  <button type="button" data-file={doc.id} onClick={() => open(doc.id)} className="flex w-full items-start gap-2 rounded px-2 py-1.5 text-left hover:bg-indigo-50">
                    <span className="mt-0.5"><FileKindIcon kind={doc.kind} size={22} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-slate-900 [overflow-wrap:anywhere]">{doc.name}</span>
                      {doc.caption && doc.caption !== 'Tệp giả do bản demo tạo' && <span className="block text-xs text-slate-700">{doc.caption}</span>}
                      <span className="block text-[11px] text-slate-500">
                        {formatSize(doc.sizeKb)} · {personName(doc.uploaderId)} · {formatDate(doc.uploadedAt)}
                        {tasks.length > 1 && task.id !== tasks[0].id ? ` · ${task.id}` : ''}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>,
          document.body,
        )}
    </span>
  )
}

/** 💬: xám khi đã đọc, đậm kèm số chưa đọc khi có tin mới, đỏ khi có tin nhắc tên mình. Bấm là vào Trao đổi. */
function ChatBadge({ tasks, url }: { tasks: Task[]; url: TaskUrlState }) {
  const store = useStore()
  const all = store.messages.filter((m) => !m.system && !m.recalled && tasks.some((t) => t.id === m.taskId))
  if (all.length === 0) return null
  const unread = tasks.flatMap((t) => unreadOf(store, t))
  const called = unread.some((m) => m.mentionIds.includes(ME))
  const byTime = (a: { at: string }, b: { at: string }) => Date.parse(b.at) - Date.parse(a.at)
  // Đi tới việc có tin nhắc tên, rồi tin mới, rồi tin gần nhất.
  const target = [...unread.filter((m) => m.mentionIds.includes(ME)).sort(byTime), ...[...unread].sort(byTime), ...[...all].sort(byTime)][0]
  const tip = `${personName(target.authorId)}: ${firstLine(target.text) || 'tệp đính kèm'}`
  const label = unread.length ? `${unread.length} tin chưa đọc${called ? ', có nhắc tên bạn' : ''}` : `${all.length} tin`
  return (
    <button
      type="button"
      data-chat-badge={called ? 'called' : unread.length ? 'unread' : 'read'}
      aria-label={label}
      title={`${label}\n${tip}`}
      onClick={(e) => {
        e.stopPropagation()
        url.openTask(target.taskId!, false, 'trao-doi')
      }}
      onKeyDown={stop}
      className={`inline-flex h-5 items-center gap-0.5 rounded-full px-1.5 text-xs ${called ? 'bg-red-600 font-semibold text-white hover:bg-red-700' : unread.length ? 'bg-indigo-600 font-semibold text-white hover:bg-indigo-700' : 'text-slate-500 hover:bg-slate-200 hover:text-slate-800'}`}
    >
      <MessageSquare size={13} /> {unread.length || all.length}
    </button>
  )
}

/** YK-069: dấu hiệu tệp đính kèm và trao đổi dưới tên việc. `tasks`: việc của dòng, thêm việc nhỏ khi dòng đang thu gọn. */
export function TaskSignals({ tasks, url }: { tasks: Task[]; url: TaskUrlState }) {
  return (
    <span className="inline-flex items-center gap-1">
      <FilesBadge tasks={tasks} />
      <ChatBadge tasks={tasks} url={url} />
    </span>
  )
}
