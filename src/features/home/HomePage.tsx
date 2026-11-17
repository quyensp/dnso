import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DEMO_NOW, ME } from '../../mock/demoToday'
import { personById, personName } from '../../mock/directory'
import { baselineNotifications } from '../../mock/notifications'
import { useStore } from '../../mock/store'
import { daysSince, formatDate, formatShortDateTime } from '../../shared/format'
import { Badge } from '../../shared/ui/Badge'
import { PersonName } from '../people/PersonName'
import { buildNotifications } from '../notifications/notifications'
import { PRIORITY_LABELS, PRIORITY_TONE, STATUS_LABELS, STATUS_ORDER, STATUS_TONE, BAR_TONE } from '../tasks/labels'
import { firstLine, impactOf, isClosed, progressOf, toTaskMap } from '../tasks/rules'
import { isOverdue, makeCtx, matchesFilters, relatedIdsOf, type Filters } from '../tasks/selectors'

const none: Filters = { scope: 'all', statuses: [], flags: [] }

/** Mở panel Thông báo ở thanh trên (AppShell lắng nghe sự kiện này). */
export const OPEN_BELL_EVENT = 'sp007:open-bell'

/** R-123: Tổng quan `/tong-quan`: trả lời "hôm nay tôi cần làm gì?" bằng dữ liệu demo, không có nút chưa dùng được. */
export function HomePage() {
  const { tasks, dependencies, messages, readNotifs, firedReminders, mutedTasks, mutedConvs } = useStore()
  const navigate = useNavigate()
  const me = personById.get(ME)!
  const ctx = useMemo(() => makeCtx(tasks, dependencies), [tasks, dependencies])
  const byId = useMemo(() => toTaskMap(tasks), [tasks])

  const count = (f: Partial<Filters>) => tasks.filter((t) => !t.parentId && matchesFilters(t, { ...none, ...f }, '', ctx)).length
  const unreadMentions = useMemo(() => {
    const items = buildNotifications(tasks, messages, firedReminders, mutedTasks, mutedConvs).filter((n) => n.kind === 'NHAC')
    return new Set(items.filter((n) => !readNotifs.includes(n.id)).map((n) => n.taskId ?? n.convId)).size
  }, [tasks, messages, readNotifs, firedReminders, mutedTasks, mutedConvs])

  const cards: { key: string; label: string; count: number; to?: string; onClick?: () => void }[] = [
    { key: 'cho-duyet', label: 'Chờ tôi duyệt', count: count({ scope: 'approve' }), to: '/giao-viec?loc=scope:approve' },
    { key: 'qua-han', label: 'Quá hạn của tôi', count: count({ scope: 'own', flags: ['overdue'] }), to: '/giao-viec?loc=scope:own,flag:overdue' },
    { key: 'nhac', label: 'Nhắc tôi chưa đọc', count: unreadMentions, onClick: () => window.dispatchEvent(new Event(OPEN_BELL_EVENT)) },
    { key: 'xong', label: 'Xong trong tháng', count: count({ statuses: ['HOAN_THANH'] }), to: '/giao-viec?loc=st:HOAN_THANH' },
  ]

  const mine = tasks
    .filter((t) => t.ownerId === ME && !isClosed(t.status))
    .sort((a, b) => Date.parse(a.due) - Date.parse(b.due) || a.id.localeCompare(b.id))
    .slice(0, 5)

  const bottlenecks = tasks
    .map((t) => {
      const imp = impactOf(t.id, dependencies, byId)
      return { t, imp, wait: Math.max(0, ...imp.deps.map((d) => daysSince(d.since))) }
    })
    .filter((x) => x.imp.count > 0)
    .sort((a, b) => b.imp.count - a.imp.count || b.wait - a.wait || a.t.id.localeCompare(b.t.id))
    .slice(0, 3)

  const approvals = tasks
    .filter((t) => t.status === 'CHO_DUYET')
    .sort((a, b) => Date.parse(a.startDate) - Date.parse(b.startDate) || a.id.localeCompare(b.id))
    .slice(0, 3)

  const roots = tasks
  const dist = STATUS_ORDER.map((s) => ({ s, n: roots.filter((t) => t.status === s).length }))

  const activity = useMemo(() => {
    const related = new Set(tasks.filter((t) => relatedIdsOf(t).includes(ME)).map((t) => t.id))
    const fromMsgs = messages
      .filter((m) => m.taskId && related.has(m.taskId))
      .map((m) => ({
        id: m.id,
        taskId: m.taskId!,
        at: m.at,
        actorId: m.authorId,
        text: `đã nhắn trong ${m.taskId} · ${byId.get(m.taskId!)?.name ?? ''}: “${firstLine(m.text)}”`,
      }))
    const fromStatus = baselineNotifications.map((n) => ({ id: n.id, taskId: n.taskId!, at: n.at, actorId: n.actorId, text: n.text }))
    return [...fromMsgs, ...fromStatus].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 6)
  }, [tasks, messages, byId])

  const box = 'rounded-xl border border-slate-200 bg-white p-4'
  const h = 'mb-3 text-base font-semibold'
  const open = (id: string) => navigate(`/giao-viec?viec=${id}`)

  return (
    <div className="h-full overflow-y-auto bg-slate-50 px-3 py-4 md:px-6">
      <div className="mx-auto max-w-5xl space-y-4">
        <header>
          <h1 className="text-xl font-bold">Chào buổi sáng, {me.name.split(' ').slice(-1)[0]}</h1>
          <p className="text-sm text-slate-600">Hôm nay là {formatDate(DEMO_NOW)} (ngày mô phỏng). Đây là những việc cần bạn chú ý.</p>
        </header>

        <section aria-label="Số liệu nhanh" className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {cards.map((c) => {
            const inner = (
              <>
                <span className="block text-3xl font-bold leading-none">{c.count}</span>
                <span className="mt-1 block text-sm text-slate-600">{c.label}</span>
              </>
            )
            return c.to ? (
              <Link key={c.key} to={c.to} data-home-card={c.key} className={`${box} hover:border-indigo-400`}>{inner}</Link>
            ) : (
              <button key={c.key} type="button" data-home-card={c.key} onClick={c.onClick} className={`${box} text-left hover:border-indigo-400`}>{inner}</button>
            )
          })}
        </section>

        <section aria-label="Việc của tôi" className={box}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold">Việc của tôi</h2>
            <Link to="/giao-viec?loc=scope:own" className="text-sm font-medium text-indigo-700 hover:underline">Xem tất cả</Link>
          </div>
          {mine.length === 0 && <p className="text-sm text-slate-500">Bạn không có việc đang mở.</p>}
          <ul className="divide-y divide-slate-100">
            {mine.map((t) => {
              const p = progressOf(t, tasks)
              return (
                <li key={t.id}>
                  <button type="button" data-mine={t.id} onClick={() => open(t.id)} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 py-2 text-left hover:bg-slate-50">
                    <span className="w-14 text-xs font-medium text-slate-500">{t.id}</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{t.name}</span>
                    <span className={`text-xs ${isOverdue(t) ? 'font-semibold text-red-700' : 'text-slate-600'}`}>Hạn {formatDate(t.due)}{isOverdue(t) ? ' · Quá hạn' : ''}</span>
                    <Badge tone={PRIORITY_TONE[t.priority]}>{PRIORITY_LABELS[t.priority]}</Badge>
                    <span className="w-12 text-xs text-slate-500">{p ? `${p.done}/${p.total}` : '—'}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>

        <section aria-label="Điểm nghẽn" className={box}>
          <h2 className={h}>Điểm nghẽn</h2>
          <p className="mb-2 text-xs font-semibold uppercase text-slate-500">Việc đang chặn nhiều việc nhất</p>
          <ol data-bottlenecks className="space-y-1">
            {bottlenecks.map(({ t, imp, wait }) => (
              <li key={t.id}>
                <button type="button" data-bottleneck={t.id} onClick={() => open(t.id)} className="w-full rounded px-2 py-1.5 text-left text-sm hover:bg-slate-50">
                  <strong>{t.id}</strong> · {t.name} · {personName(t.ownerId)} · đang chặn {imp.count} việc của {imp.people} người · chờ lâu nhất {wait} ngày
                </button>
              </li>
            ))}
            {bottlenecks.length === 0 && <li className="text-sm text-slate-500">Không có việc nào đang chặn việc khác.</li>}
          </ol>
          <p className="mb-2 mt-4 text-xs font-semibold uppercase text-slate-500">Việc chờ duyệt lâu nhất</p>
          <ul className="space-y-1">
            {approvals.map((t) => (
              <li key={t.id}>
                <button type="button" data-approval={t.id} onClick={() => open(t.id)} className="w-full rounded px-2 py-1.5 text-left text-sm hover:bg-slate-50">
                  <strong>{t.id}</strong> · {t.name} · {t.approverId === ME ? 'chờ bạn duyệt' : `chờ ${personName(t.approverId)} duyệt`} · bắt đầu từ {formatDate(t.startDate).slice(0, 5)}
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section aria-label="Phân bổ theo trạng thái" className={box}>
          <h2 className={h}>Phân bổ theo trạng thái</h2>
          <div data-dist className="flex h-6 overflow-hidden rounded-full bg-slate-100">
            {dist.filter((d) => d.n > 0).map((d) => (
              <Link key={d.s} to={`/giao-viec?loc=st:${d.s}`} title={`${STATUS_LABELS[d.s]}: ${d.n}`} data-dist-seg={d.s} className={`h-full ${BAR_TONE[d.s].split(' ')[0]}`} style={{ width: `${(d.n / roots.length) * 100}%` }} />
            ))}
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
            {dist.map((d) => (
              <li key={d.s} className="inline-flex items-center gap-1.5">
                <span className={`inline-block h-2.5 w-2.5 rounded-sm ${BAR_TONE[d.s].split(' ')[0]}`} />
                <Badge tone={STATUS_TONE[d.s]}>{STATUS_LABELS[d.s]}</Badge> {d.n}
              </li>
            ))}
          </ul>
        </section>

        <section aria-label="Hoạt động gần đây" className={box}>
          <h2 className={h}>Hoạt động gần đây</h2>
          <ul className="space-y-1.5">
            {activity.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => open(a.taskId)} className="w-full rounded px-2 py-1 text-left text-sm hover:bg-slate-50">
                  <span className="mr-2 text-xs text-slate-400">{formatShortDateTime(a.at)}</span>
                  {a.actorId && <PersonName id={a.actorId} variant="inline" interactive={false} />}{' '}{a.text}
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
