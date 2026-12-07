import { useMemo, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DEMO_NOW, ME } from '../../mock/demoToday'
import { personById, unitById } from '../../mock/directory'
import { people } from '../../mock/people'
import { units } from '../../mock/units'
import { useStore } from '../../mock/store'
import { dayNumber, daysSince, formatDate, formatShortDateTime } from '../../shared/format'
import { Badge } from '../../shared/ui/Badge'
import { PersonName } from '../people/PersonName'
import { buildNotifications } from '../notifications/notifications'
import { isLeader, myRole, ROLE_LABELS, type Role } from '../roles/roles'
import { PRIORITY_LABELS, PRIORITY_TONE } from '../tasks/labels'
import { blockedByOf, blockingOutOf, impactOf, isClosed, progressOf } from '../tasks/rules'
import { GROUP_LABELS, LEAVE_STATUS_LABELS, TYPE_LABELS, describePeriod, formatAmount, isApproverOf, leaveBadgeLabel, upcomingLeaves } from '../hr/leaveRules'
import { compareDue, dueBucket, isOverdue, isPendingAcceptance, isStuck, taskUnit, makeCtx, matchesFilters, taskFlags, type Filters } from '../tasks/selectors'
import type { Task } from '../../mock/types'

const none: Filters = { scope: 'all', statuses: [], flags: [] }
const OPEN: Filters['statuses'] = ['MOI', 'DANG_LAM', 'CHO_DUYET']
/** Việc mình còn phải làm: đã trình duyệt thì không tính. */
const TODO: Filters['statuses'] = ['MOI', 'DANG_LAM']
const SOON_DAYS = 3

/** Mở panel Thông báo ở thanh trên (AppShell lắng nghe sự kiện này). */
export const OPEN_BELL_EVENT = 'sp007:open-bell'

interface Card {
  key: string
  label: string
  /** Đường dẫn danh sách đích; số trên thẻ luôn đếm bằng đúng bộ lọc của đường dẫn này. */
  to?: string
  count: number
  onClick?: () => void
}

const locOf = (f: Partial<Filters>): string => {
  const t: string[] = []
  if (f.scope && f.scope !== 'all') t.push(`scope:${f.scope}`)
  for (const s of f.statuses ?? []) t.push(`st:${s}`)
  for (const fl of f.flags ?? []) t.push(`flag:${fl}`)
  if (f.owner) t.push(`owner:${f.owner}`)
  if (f.unit) t.push(`unit:${f.unit}`)
  if (f.accept) t.push('acc:cho')
  return t.join(',')
}

const box = 'rounded-xl border border-slate-200 bg-white px-4 py-2.5'

function Block({ id, title, children, more }: { id: string; title: string; children: ReactNode; more?: { to: string; label: string } }) {
  return (
    <section aria-label={title} data-home-block={id} className={box}>
      <div className="mb-1 flex items-center justify-between">
        <h2 className="text-base font-semibold">{title}</h2>
        {more && <Link to={more.to} className="text-sm font-medium text-indigo-700 hover:underline">{more.label}</Link>}
      </div>
      {children}
    </section>
  )
}

const empty = (t: string) => <p className="text-sm text-slate-500">{t}</p>

/** R-123, R-134, R-135, R-185: Tổng quan theo vai trò; mỗi vai 4 thẻ số + 4 khối (Chuyên viên 5). */
export function HomePage() {
  const { tasks, dependencies, taskDocs, docs, messages, readNotifs, firedReminders, mutedTasks, mutedConvs, leaveRequests } = useStore()
  const navigate = useNavigate()
  const role: Role = myRole()
  const me = personById.get(ME)!
  const myUnit = me.unitId
  const ctx = useMemo(() => makeCtx(tasks, dependencies, taskDocs), [tasks, dependencies, taskDocs])
  const byId = ctx.byId
  const open = (id: string) => navigate(`/giao-viec?viec=${id}`)

  // Thẻ dẫn tới danh sách đã lọc (việc nhỏ khớp mở sẵn thành dòng), nên đếm mọi việc khớp, kể cả việc nhỏ.
  const count = (f: Partial<Filters>) => tasks.filter((t) => matchesFilters(t, { ...none, ...f }, '', ctx)).length

  const notifs = useMemo(
    () => buildNotifications(tasks, messages, firedReminders, mutedTasks, mutedConvs, leaveRequests).filter((n) => n.kind === 'NHAC' && !readNotifs.includes(n.id)),
    [tasks, messages, readNotifs, firedReminders, mutedTasks, mutedConvs, leaveRequests],
  )
  const unreadMentions = new Set(notifs.map((n) => n.taskId ?? n.convId)).size

  const cardOf = (key: string, label: string, f: Partial<Filters>): Card => ({ key, label, count: count(f), to: `/giao-viec?loc=${locOf(f)}` })

  let cards: Card[]
  // R-144: với Trưởng phòng và Lãnh đạo, "Chờ tôi duyệt" gộp việc và đơn từ; số trên thẻ bằng số dòng của khối gộp (thẻ cuộn tới khối).
  const pendingTasks = tasks.filter((t) => t.status === 'CHO_DUYET' && t.approverId === ME)
  const pendingAccept = tasks.filter((t) => isPendingAcceptance(t, taskDocs) && (t.approverId ?? t.assignerId) === ME)
  const pendingLeaves = leaveRequests.filter((r) => isApproverOf(r, ME))
  const approvalCard: Card = {
    key: 'cho-duyet',
    label: 'Chờ tôi duyệt',
    count: pendingTasks.length + pendingAccept.length + pendingLeaves.length,
    onClick: () => document.querySelector('[data-home-block="cho-duyet"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
  }
  if (isLeader(role)) {
    cards = [
      approvalCard,
      cardOf('qua-han', 'Quá hạn toàn công ty', { flags: ['overdue'] }),
      cardOf('bi-chan', 'Điểm nghẽn', { flags: ['blocked'] }),
      cardOf('toi-giao', 'Việc tôi giao', { scope: 'assigned', statuses: OPEN }),
    ]
  } else if (role === 'TRUONG_PHONG') {
    cards = [
      approvalCard,
      cardOf('qua-han', 'Quá hạn của phòng', { scope: 'unit', flags: ['overdue'] }),
      cardOf('bi-chan', 'Điểm nghẽn trong phòng', { scope: 'unit', flags: ['blocked'] }),
      cardOf('viec-cua-toi', 'Việc của tôi', { scope: 'own', statuses: TODO }),
    ]
  } else {
    cards = [
      cardOf('viec-cua-toi', 'Việc cần làm', { scope: 'own', statuses: TODO }),
      cardOf('qua-han', 'Quá hạn', { scope: 'own', flags: ['overdue'] }),
      cardOf('dang-cho', 'Đang chờ người khác', { scope: 'own', flags: ['blocked'] }),
      { key: 'nhac', label: 'Nhắc tôi chưa đọc', count: unreadMentions, onClick: () => window.dispatchEvent(new Event(OPEN_BELL_EVENT)) },
    ]
  }

  // ----- dữ liệu dùng chung cho các khối -----
  /** Việc đang làm nghẽn việc khác: số việc bị nghẽn, số ngày chờ lâu nhất. */
  const impact = (t: Task) => {
    const imp = impactOf(t.id, dependencies, byId)
    return { n: imp.count, days: Math.max(0, ...imp.deps.map((d) => daysSince(d.since))) }
  }
  const lateDays = (t: Task) => dayNumber(DEMO_NOW) - dayNumber(t.due)
  const isSoon = (t: Task) => TODO.includes(t.status) && !!t.due && !isOverdue(t) && dayNumber(t.due) - dayNumber(DEMO_NOW) <= SOON_DAYS
  const lateText = (t: Task) => (isOverdue(t) ? (lateDays(t) > 0 ? `trễ ${lateDays(t)} ngày` : 'trễ hôm nay') : '')
  /** YK-087: lý do một việc cần để mắt, ngắn nhất có thể. */
  const reasonOf = (t: Task): ReactNode => {
    const im = impact(t)
    const by = blockedByOf(t.id, dependencies, byId).map((d) => d.blockerId)
    const left = t.due ? dayNumber(t.due) - dayNumber(DEMO_NOW) : 0
    const rest = [
      im.n > 0 ? `nghẽn ${im.n} việc · ${im.days} ngày` : '',
      by.length > 0 ? `chờ ${by.join(', ')}` : '',
      isStuck(t) ? `chờ bên ngoài ${daysSince(t.stuck!.since)} ngày` : '',
      isSoon(t) && im.n === 0 && by.length === 0 ? (left <= 0 ? 'hạn hôm nay' : `còn ${left} ngày`) : '',
    ].filter(Boolean)
    return (
      <>
        {isOverdue(t) && <span className="font-semibold text-red-700">{lateText(t)}</span>}
        {isOverdue(t) && rest.length > 0 && ' · '}
        {rest.join(' · ')}
      </>
    )
  }
  const weight = (t: Task) => (isOverdue(t) ? 100 + lateDays(t) : 0) + (impact(t).n > 0 ? 60 + impact(t).n : 0) + (taskFlags(t, ctx).blocked ? 30 : 0)
  const byWeight = (a: Task, b: Task) => weight(b) - weight(a) || compareDue(a, b) || a.id.localeCompare(b.id)

  const mineOpen = tasks.filter((t) => (t.ownerId === ME || t.coOwnerIds?.includes(ME)) && !isClosed(t.status)).sort((a, b) => compareDue(a, b) || a.id.localeCompare(b.id))

  const taskRow = (t: Task, tail: ReactNode) => (
    <li key={t.id}>
      <button type="button" data-home-task={t.id} onClick={() => open(t.id)} title={t.name} className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-left text-sm hover:bg-slate-50">
        <strong className="shrink-0">{t.id}</strong> <span className="min-w-0 flex-1 truncate">{t.name}</span>
        <span className="shrink-0 text-xs"><PersonName id={t.ownerId} variant="inline" interactive={false} /></span>
        <span className="shrink-0 text-xs text-slate-600">{tail}</span>
      </button>
    </li>
  )
  const watchBlock = (id: string, title: string, list: Task[], limit: number, emptyText: string) => (
    <Block id={id} title={`${title} (${list.length})`}>
      <ul className="space-y-1">
        {list.slice(0, limit).map((t) => taskRow(t, reasonOf(t)))}
        {list.length > limit && <li className="px-2 text-xs text-slate-500">Còn {list.length - limit} việc</li>}
        {list.length === 0 && <li>{empty(emptyText)}</li>}
      </ul>
    </Block>
  )

  const approvalRows = [
    ...[...pendingTasks].sort(compareDue).map((t) => ({ kind: 'task' as const, id: t.id, task: t, tag: 'Việc' })),
    ...pendingAccept.map((t) => ({ kind: 'task' as const, id: t.id, task: t, tag: 'Nghiệm thu' })),
    ...[...pendingLeaves].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)).map((r) => ({ kind: 'leave' as const, id: r.id, req: r })),
  ]
  const approvalsBlock = (
    <section aria-label="Chờ tôi duyệt" data-home-block="cho-duyet" className={box}>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Chờ tôi duyệt <span data-approvals-count className="text-slate-500">({approvalRows.length})</span></h2>
        <span className="flex gap-3 text-sm font-medium">
          <Link to="/giao-viec?loc=scope:approve" data-approvals-tasks-link className="text-indigo-700 hover:underline">Xem việc ({pendingTasks.length})</Link>
          <Link to="/don-tu?pv=approve" data-approvals-leaves-link className="text-indigo-700 hover:underline">Xem đơn ({pendingLeaves.length})</Link>
        </span>
      </div>
      <ul className="space-y-1">
        {approvalRows.map((row) =>
          row.kind === 'task' ? (
            <li key={row.id} data-approval-row="task">
              <button type="button" data-approval={row.id} onClick={() => open(row.id)} title={row.task.name} className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-left text-sm hover:bg-slate-50">
                <span className="shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 text-xs font-semibold text-indigo-800">{row.tag}</span>
                <strong className="shrink-0">{row.id}</strong> <span className="min-w-0 flex-1 truncate">{row.task.name}</span>
                <span className="shrink-0 text-xs"><PersonName id={row.task.ownerId} variant="inline" interactive={false} /></span>
                {row.tag === 'Việc' && row.task.due && <span className={`shrink-0 text-xs ${isOverdue(row.task) ? 'font-semibold text-red-700' : 'text-slate-500'}`}>hạn {formatDate(row.task.due).slice(0, 5)}</span>}
              </button>
            </li>
          ) : (
            <li key={row.id} data-approval-row="leave">
              <button type="button" data-approval-leave={row.id} onClick={() => navigate(`/don-tu?don=${row.id}`)} title={`${row.id} · ${LEAVE_STATUS_LABELS[row.req.status]}`} className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-left text-sm hover:bg-slate-50">
                <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-900">{TYPE_LABELS[row.req.type]}</span>
                <span className="shrink-0 text-xs"><PersonName id={row.req.senderId} variant="inline" interactive={false} /></span>
                <span className="min-w-0 flex-1 truncate">{row.req.type === 'DE_NGHI' ? (row.req.group ? GROUP_LABELS[row.req.group] : 'Khác') : describePeriod(row.req)}{row.req.type !== 'DE_NGHI' || row.req.money ? ` · ${formatAmount(row.req)}` : ''}</span>
              </button>
            </li>
          ),
        )}
        {approvalRows.length === 0 && empty('Không có việc hay đơn nào đang chờ bạn duyệt.')}
      </ul>
    </section>
  )

  const mineBlock = (title: string, limit: number, grouped: boolean) => {
    const rows = mineOpen.filter((t) => TODO.includes(t.status)).slice(0, limit)
    const heads: string[] = []
    return (
      <Block id="viec-cua-toi" title={title} more={{ to: '/giao-viec?loc=scope:own', label: 'Xem tất cả' }}>
        {rows.length === 0 && empty('Bạn không có việc cần làm.')}
        <ul className="divide-y divide-slate-100">
          {rows.map((t) => {
            const p = progressOf(t, tasks)
            const b = dueBucket(t)
            const showHead = grouped && !heads.includes(b)
            if (showHead) heads.push(b)
            return (
              <li key={t.id}>
                {showHead && <p data-bucket={b} className="mb-0.5 mt-2 text-xs font-semibold uppercase text-slate-500">{b}</p>}
                <button type="button" data-mine={t.id} onClick={() => open(t.id)} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 py-1 text-left hover:bg-slate-50">
                  {/* Mobile: tên việc một dòng riêng ở trên, mã và hạn xuống dòng dưới (không bị ép còn một chữ). */}
                  <span className="order-2 w-14 text-xs font-medium text-slate-500 md:order-none">{t.id}</span>
                  <span className="order-1 w-full min-w-0 text-sm font-medium md:order-none md:w-auto md:flex-1 md:truncate">{t.name}</span>
                  <span className={`order-2 text-xs md:order-none ${isOverdue(t) ? 'font-semibold text-red-700' : 'text-slate-600'}`}>{t.due ? `Hạn ${formatDate(t.due)}` : 'Chưa có hạn'}{isOverdue(t) ? ' · Quá hạn' : ''}</span>
                  <span className="order-2 md:order-none"><Badge tone={PRIORITY_TONE[t.priority]}>{PRIORITY_LABELS[t.priority]}</Badge></span>
                  <span className="order-2 w-12 text-xs md:order-none text-slate-500">{p ? `${p.done}/${p.total}` : '—'}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </Block>
    )
  }

  let left: ReactNode
  let right: ReactNode
  if (isLeader(role)) {
    const rows = units
      .map((u) => {
        const mine = tasks.filter((t) => taskUnit(t) === u.id && !isClosed(t.status))
        const overdue = mine.filter(isOverdue).length
        const blocked = mine.filter((t) => taskFlags(t, ctx).blocked).length
        return { u, open: mine.length, overdue, blocked, amber: mine.filter((t) => !isOverdue(t) && taskFlags(t, ctx).blocked).length }
      })
      .filter((r) => r.open > 0)
      .sort((a, b) => b.overdue - a.overdue || b.blocked - a.blocked || b.open - a.open)
    const max = Math.max(1, ...rows.map((r) => r.open))
    const act = tasks.filter((t) => !isClosed(t.status) && (isOverdue(t) || isStuck(t) || impact(t).n > 0)).sort(byWeight)
    const given = tasks.filter((t) => t.assignerId === ME && t.ownerId !== ME && !isClosed(t.status)).sort(byWeight)
    left = (
      <>
        {approvalsBlock}
        {watchBlock('can-can-thiep', 'Cần can thiệp', act, 6, 'Không có việc nào trễ hạn hay gây nghẽn.')}
      </>
    )
    right = (
      <>
        <Block id="toi-giao" title={`Việc tôi giao (${given.length})`} more={{ to: '/giao-viec?loc=scope:assigned', label: 'Xem tất cả' }}>
          <ul className="space-y-1">
            {given.slice(0, 5).map((t) => taskRow(t, isOverdue(t) ? reasonOf(t) : t.due ? `hạn ${formatDate(t.due).slice(0, 5)}` : 'chưa có hạn'))}
            {given.length === 0 && <li>{empty('Bạn chưa giao việc nào đang mở.')}</li>}
          </ul>
        </Block>
        <Block id="tien-do-phong" title="Tình hình các phòng">
          <ul className="space-y-1">
            {rows.map(({ u, open: o, overdue, blocked, amber }) => (
              <li key={u.id}>
                <Link to={`/giao-viec?loc=unit:${u.id}`} data-unit-row={u.id} className="block rounded px-2 py-1 hover:bg-slate-50">
                  <span className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate font-medium">{unitById.get(u.id)?.name}</span>
                    <span className="shrink-0 text-xs text-slate-600">{o} việc{overdue > 0 && <span className="font-semibold text-red-700"> · {overdue} quá hạn</span>}{blocked > 0 && ` · ${blocked} nghẽn`}</span>
                  </span>
                  <span className="mt-1 flex h-2 overflow-hidden rounded-full bg-slate-100">
                    <span className="bg-red-500" style={{ width: `${(overdue / max) * 100}%` }} />
                    <span className="bg-amber-400" style={{ width: `${(amber / max) * 100}%` }} />
                    <span className="bg-blue-400" style={{ width: `${((o - overdue - amber) / max) * 100}%` }} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Block>
      </>
    )
  } else if (role === 'TRUONG_PHONG') {
    const inUnit = (t: Task | undefined) => !!t && personById.get(t.ownerId)?.unitId === myUnit
    // Việc của phòng trễ, nghẽn, sắp đến hạn; thêm việc phòng khác đang làm nghẽn việc của phòng.
    const watch = tasks
      .filter((t) => !isClosed(t.status) && (inUnit(t) ? isOverdue(t) || isSoon(t) || taskFlags(t, ctx).blocked || impact(t).n > 0 : impactOf(t.id, dependencies, byId).deps.some((d) => inUnit(byId.get(d.waitingId)))))
      .sort(byWeight)
    const members = people
      .filter((p) => p.unitId === myUnit)
      .map((p) => {
        const mine = tasks.filter((t) => t.ownerId === p.id && !isClosed(t.status))
        return { id: p.id, open: mine.length, overdue: mine.filter(isOverdue).length }
      })
      .sort((a, b) => b.open - a.open || a.id.localeCompare(b.id))
    const max = Math.max(1, ...members.map((m) => m.open))
    left = (
      <>
        {approvalsBlock}
        {watchBlock('can-xu-ly', 'Cần xử lý trong phòng', watch, 7, `Phòng không có việc trễ, nghẽn hay đến hạn trong ${SOON_DAYS} ngày.`)}
      </>
    )
    right = (
      <>
        <Block id="khoi-luong" title="Khối lượng theo người">
          <ul>
            {members.map((m) => {
              const lv = upcomingLeaves(leaveRequests, m.id, dayNumber(DEMO_NOW))
              return (
                <li key={m.id}>
                  <Link to={`/giao-viec?loc=owner:${m.id}`} data-workload={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded px-2 py-1 hover:bg-slate-50 md:flex-nowrap">
                    <span className="flex w-full min-w-0 items-center gap-1.5 text-sm md:w-80 md:shrink-0 lg:w-56">
                      <PersonName id={m.id} variant="inline" interactive={false} className="min-w-0 shrink" />
                      {lv.length > 0 && <span data-on-leave={m.id} title={`${lv.map((x) => x.id).join(', ')} · đơn nghỉ đã duyệt`} className="shrink-0 whitespace-nowrap rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-900">{leaveBadgeLabel(lv)}</span>}
                    </span>
                    <span className="relative h-2.5 min-w-[6rem] flex-1 rounded-full bg-slate-100">
                      <span className="absolute inset-y-0 left-0 rounded-full bg-blue-400" style={{ width: `${(m.open / max) * 100}%` }} />
                      <span className="absolute inset-y-0 left-0 rounded-full bg-red-500" style={{ width: `${(m.overdue / max) * 100}%` }} />
                    </span>
                    <span className="w-32 shrink-0 text-right text-xs text-slate-600">
                      {m.open === 0 ? 'Chưa có việc' : <>{m.open} việc{m.overdue > 0 && <span className="font-semibold text-red-700"> · {m.overdue} quá hạn</span>}</>}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </Block>
        {mineBlock('Việc của tôi', 5, false)}
      </>
    )
  } else {
    const waitingOnMe = mineOpen.flatMap((t) =>
      blockingOutOf(t.id, dependencies, byId)
        .map((d) => ({ d, blocker: t, waiting: byId.get(d.waitingId)! }))
        .filter((x) => x.waiting && x.waiting.ownerId !== ME),
    )
    const iWait = mineOpen.flatMap((t) => blockedByOf(t.id, dependencies, byId).map((d) => ({ d, waiting: t, blocker: byId.get(d.blockerId)! })).filter((x) => x.blocker))
    const submitted = mineOpen.filter((t) => t.status === 'CHO_DUYET')
    const myLeaves = leaveRequests.filter((r) => r.senderId === ME && r.status === 'CHO_DUYET')
    const waitNone = iWait.length + submitted.length + myLeaves.length === 0 && !mineOpen.some(isStuck)
    // Tệp bị yêu cầu sửa: chưa có bản mới hơn trong việc.
    const fixDoc = (t: Task) =>
      taskDocs.find((td) => {
        if (td.taskId !== t.id || td.review?.result !== 'CAN_SUA') return false
        const doc = docs.find((d) => d.id === td.docId)
        return !!doc && !taskDocs.some((x) => x.taskId === t.id && docs.some((d) => d.id === x.docId && d.seriesId === doc.seriesId && d.version > doc.version))
      })
    const news = mineOpen
      .filter((t) => TODO.includes(t.status))
      .flatMap((t) => {
        const fix = fixDoc(t)
        if (t.returned || fix) return [{ t, tag: 'Cần sửa', by: t.returned?.by ?? fix!.review!.by, note: t.returned?.note || fix?.review?.note || '' }]
        return t.status === 'MOI' && t.assignerId !== ME && !t.viewedBy.some((v) => v.personId === ME) ? [{ t, tag: 'Mới giao', by: t.assignerId, note: '' }] : []
      })
      .sort((a, b) => a.tag.localeCompare(b.tag) || compareDue(a.t, b.t))
    const line = 'w-full rounded px-2 py-1 text-left text-sm hover:bg-slate-50'
    left = mineBlock('Việc của tôi theo hạn', 8, true)
    right = (
      <>
        <Block id="moi-giao" title="Mới giao, cần sửa">
          <ul className="space-y-1">
            {news.map(({ t, tag, by, note }) => (
              <li key={t.id}>
                <button type="button" data-news={t.id} onClick={() => open(t.id)} title={t.name} className={line}>
                  <span className="flex items-center gap-1.5">
                    <span className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold ${tag === 'Cần sửa' ? 'bg-amber-100 text-amber-900' : 'bg-indigo-100 text-indigo-800'}`}>{tag}</span>
                    <strong className="shrink-0">{t.id}</strong> <span className="min-w-0 flex-1 truncate">{t.name}</span>
                    <span className="shrink-0 text-xs"><PersonName id={by} variant="inline" interactive={false} /></span>
                  </span>
                  {note && <span className="mt-0.5 block truncate text-xs text-slate-600">{note}</span>}
                </button>
              </li>
            ))}
            {news.length === 0 && <li>{empty('Không có việc mới giao hay cần sửa.')}</li>}
          </ul>
        </Block>
        <Block id="nhac-toi" title="Nhắc tôi">
          <ul className="space-y-1">
            {notifs.slice(0, 4).map((n) => (
              <li key={n.id}>
                <button type="button" data-reminder={n.id} onClick={() => (n.taskId ? navigate(`/giao-viec?viec=${n.taskId}&tab=trao-doi`) : navigate(`/nhan-tin?hoi-thoai=${n.convId}`))} className={line}>
                  {n.actorId && <PersonName id={n.actorId} variant="inline" interactive={false} />} {n.text} <span className="text-xs text-slate-400">· {formatShortDateTime(n.at)}</span>
                </button>
              </li>
            ))}
            {notifs.length === 0 && empty('Không có nhắc nào chưa đọc.')}
          </ul>
        </Block>
        <Block id="ai-cho-toi" title="Ai đang chờ tôi">
          <ul className="space-y-1">
            {waitingOnMe.map(({ d, blocker, waiting }) => (
              <li key={d.id}>
                <button type="button" data-waiting-on-me={waiting.id} onClick={() => open(blocker.id)} className={line}>
                  <PersonName id={waiting.ownerId} variant="inline" interactive={false} /> đang chờ bạn {daysSince(d.since)} ngày · <strong>{waiting.id}</strong> chờ <strong>{blocker.id}</strong>
                </button>
              </li>
            ))}
            {waitingOnMe.length === 0 && empty('Chưa ai đang chờ việc của bạn.')}
          </ul>
        </Block>
        <Block id="toi-cho-ai" title="Tôi đang chờ ai">
          <ul className="space-y-1">
            {submitted.map((t) => (
              <li key={t.id}>
                <button type="button" data-i-submitted={t.id} onClick={() => open(t.id)} title={t.name} className={line}>
                  <strong>{t.id}</strong> chờ <PersonName id={t.approverId ?? t.assignerId} variant="inline" interactive={false} /> duyệt
                </button>
              </li>
            ))}
            {myLeaves.map((r) => (
              <li key={r.id}>
                <button type="button" data-i-leave={r.id} onClick={() => navigate(`/don-tu?don=${r.id}`)} className={line}>
                  {TYPE_LABELS[r.type]} chờ <PersonName id={r.approverId ?? ''} variant="inline" interactive={false} /> duyệt
                </button>
              </li>
            ))}
            {iWait.map(({ d, waiting, blocker }) => (
              <li key={d.id}>
                <button type="button" data-i-wait={blocker.id} onClick={() => open(waiting.id)} className={line}>
                  <strong>{waiting.id}</strong> chờ <strong>{blocker.id}</strong> của <PersonName id={blocker.ownerId} variant="inline" interactive={false} /> · {daysSince(d.since)} ngày
                </button>
              </li>
            ))}
            {mineOpen.filter(isStuck).map((t) => (
              <li key={t.id}>
                <button type="button" data-i-stuck={t.id} onClick={() => open(t.id)} className={line}>
                  <strong>{t.id}</strong> chờ: {t.stuck!.note} · {daysSince(t.stuck!.since)} ngày
                </button>
              </li>
            ))}
            {waitNone && empty('Bạn không phải chờ ai.')}
          </ul>
        </Block>
      </>
    )
  }

  return (
    <div className="h-full overflow-y-auto bg-slate-50 px-3 py-3 md:px-6">
      <div className="mx-auto max-w-7xl space-y-3" data-home-role={role}>
        {/* YK-059: lời chào và số liệu một hàng, các khối hai cột, vừa một màn hình. */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <header className="lg:w-60 lg:shrink-0">
            <h1 className="text-lg font-bold">Chào buổi sáng, {me.name.split(' ').slice(-1)[0]}</h1>
            <p className="text-xs text-slate-600">{ROLE_LABELS[role]} · {formatDate(DEMO_NOW)}</p>
          </header>
          <section aria-label="Số liệu nhanh" className="grid flex-1 grid-cols-2 gap-3 md:grid-cols-4">
            {cards.map((c) => {
              const inner = (
                <span className="flex items-center gap-2">
                  <span data-card-count className="text-2xl font-bold leading-none">{c.count}</span>
                  <span className="text-sm leading-tight text-slate-600">{c.label}</span>
                </span>
              )
              return c.to ? (
                <Link key={c.key} to={c.to} data-home-card={c.key} className={`${box} flex items-center hover:border-indigo-400`}>{inner}</Link>
              ) : (
                <button key={c.key} type="button" data-home-card={c.key} onClick={c.onClick} className={`${box} text-left hover:border-indigo-400`}>{inner}</button>
              )
            })}
          </section>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="min-w-0 space-y-3">{left}</div>
          <div className="min-w-0 space-y-3">{right}</div>
        </div>
      </div>
    </div>
  )
}
