import { X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useDispatch, useStore } from '../../mock/store'
import { formatShortDateTime } from '../../shared/format'
import { Button } from '../../shared/ui/Button'
import { useIsMobile } from '../../shared/useMediaQuery'
import { useContextMenu } from '../../shared/ui/ContextMenu'
import { TYPE_LABELS } from '../hr/leaveRules'
import { PersonName } from '../people/PersonName'
import { buildNotifications, groupNotifications, type NotifGroup } from './notifications'

type Filter = 'tat-ca' | 'chua-doc'

/** R-146/R-148: menu dòng thông báo: Mở — Đánh dấu đã đọc · Tắt thông báo của việc này. */
function NotifLi({ g, onOpen, children }: { g: NotifGroup; onOpen: (g: NotifGroup) => void; children: React.ReactNode }) {
  const dispatch = useDispatch()
  const cm = useContextMenu(() => [
    {
      label: 'Mở',
      shortcut: 'Enter',
      onClick: () => {
        dispatch({ type: 'MARK_NOTIFS_READ', keys: g.items.map((i) => i.id) })
        onOpen(g)
      },
    },
    { separator: true },
    { label: 'Đánh dấu đã đọc', disabled: g.read, reason: 'Đã đọc rồi', onClick: () => dispatch({ type: 'MARK_NOTIFS_READ', keys: g.items.map((i) => i.id) }) },
    ...(g.taskId ? [{ label: 'Tắt thông báo của việc này', onClick: () => dispatch({ type: 'MUTE_TASK_NOTIFS', taskId: g.taskId! }) }] : []),
  ])
  return (
    <li onContextMenu={cm.onContextMenu} onKeyDown={cm.onKeyDown}>
      {children}
      {cm.menu}
    </li>
  )
}

/** Số chưa đọc cho chấm trên chuông (đếm dòng đã gộp). */
export function useUnreadNotifCount(): number {
  const { tasks, messages, readNotifs, firedReminders, mutedTasks, mutedConvs, leaveRequests } = useStore()
  return useMemo(() => {
    const g = groupNotifications(buildNotifications(tasks, messages, firedReminders, mutedTasks, mutedConvs, leaveRequests), readNotifs)
    return [...g.urgent, ...g.other].filter((x) => !x.read).length
  }, [tasks, messages, readNotifs, firedReminders, mutedTasks, mutedConvs, leaveRequests])
}

/** R-114: panel Thông báo neo dưới chuông (mobile: sheet). */
export function NotificationPanel({ onClose, onOpen }: { onClose: () => void; onOpen: (g: NotifGroup) => void }) {
  const { tasks, messages, readNotifs, conversations, firedReminders, mutedTasks, mutedConvs, leaveRequests } = useStore()
  const dispatch = useDispatch()
  const mobile = useIsMobile()
  const [filter, setFilter] = useState<Filter>('tat-ca')
  const ref = useRef<HTMLDivElement>(null)

  const all = useMemo(() => buildNotifications(tasks, messages, firedReminders, mutedTasks, mutedConvs, leaveRequests), [tasks, messages, firedReminders, mutedTasks, mutedConvs, leaveRequests])
  const groups = useMemo(() => groupNotifications(all, readNotifs), [all, readNotifs])
  const titleOf = (g: NotifGroup): string => {
    if (g.taskId) return `${g.taskId} · ${tasks.find((t) => t.id === g.taskId)?.name ?? ''}`
    if (g.leaveId) {
      const r = leaveRequests.find((x) => x.id === g.leaveId)
      return `${g.leaveId} · ${r ? TYPE_LABELS[r.type] : 'Đơn từ'}`
    }
    return conversations.find((c) => c.id === g.convId)?.name ?? g.convId ?? ''
  }
  const keep = (g: NotifGroup) => filter === 'tat-ca' || !g.read

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const el = ref.current
      const target = e.target as Node
      if (el && !el.contains(target) && !(target as HTMLElement).closest?.('[data-bell]')) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [onClose])

  const section = (title: string, list: NotifGroup[]) => {
    const shown = list.filter(keep)
    if (shown.length === 0) return null
    return (
      <section aria-label={title}>
        <h3 className="bg-slate-50 px-3 py-1.5 text-xs font-semibold uppercase text-slate-500">{title}</h3>
        <ul>
          {shown.map((g) => (
            <NotifLi key={g.key} g={g} onOpen={onOpen}>
              <button
                type="button"
                data-notif={g.key}
                onClick={() => {
                  dispatch({ type: 'MARK_NOTIFS_READ', keys: g.items.map((i) => i.id) })
                  onOpen(g)
                }}
                className={`flex w-full items-start gap-2 border-b border-slate-100 px-3 py-2.5 text-left hover:bg-slate-50 ${g.read ? '' : 'bg-indigo-50/40'}`}
              >
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${g.read ? 'bg-transparent' : 'bg-indigo-600'}`} aria-label={g.read ? 'Đã đọc' : 'Chưa đọc'} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">
                    {titleOf(g)}
                    {g.items.length > 1 && <span className="ml-2 rounded bg-slate-200 px-1.5 text-xs font-semibold text-slate-700">{g.items.length} cập nhật</span>}
                  </span>
                  <span className="block truncate text-sm text-slate-600">{g.items[0].actorId && <><PersonName id={g.items[0].actorId} variant="inline" interactive={false} />{' '}</>}{g.items[0].text}</span>
                  <span className="block text-xs text-slate-400">{formatShortDateTime(g.at)}</span>
                </span>
              </button>
            </NotifLi>
          ))}
        </ul>
      </section>
    )
  }

  const urgent = section('Cần xử lý', groups.urgent)
  const other = section('Khác', groups.other)

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Thông báo"
      className={
        mobile
          ? 'fixed inset-x-0 bottom-0 top-24 z-[46] flex flex-col rounded-t-xl border border-slate-200 bg-white shadow-2xl'
          : 'absolute right-0 top-full z-[46] mt-1 flex max-h-[70vh] w-[380px] flex-col rounded-lg border border-slate-200 bg-white shadow-xl'
      }
    >
      <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2">
        <h2 className="mr-auto text-base font-semibold">Thông báo</h2>
        {(['tat-ca', 'chua-doc'] as const).map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${filter === f ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'}`}
          >
            {f === 'tat-ca' ? 'Tất cả' : 'Chưa đọc'}
          </button>
        ))}
        {mobile && (
          <button type="button" aria-label="Đóng bảng thông báo" onClick={onClose} className="rounded p-1.5 text-slate-600 hover:bg-slate-100">
            <X size={18} />
          </button>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {urgent}
        {other}
        {!urgent && !other && <p className="p-6 text-center text-sm text-slate-500">Không có thông báo</p>}
      </div>
      <div className="border-t border-slate-200 px-3 py-2 text-right">
        <Button size="sm" onClick={() => dispatch({ type: 'MARK_NOTIFS_READ', keys: all.map((i) => i.id) })}>Đánh dấu đã đọc tất cả</Button>
      </div>
    </div>
  )
}
