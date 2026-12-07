import { useMemo, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DEMO_NOW, ME } from '../../mock/demoToday'
import { personById, projectById, unitById } from '../../mock/directory'
import { baselineNotifications } from '../../mock/notifications'
import { projects } from '../../mock/projects'
import { units } from '../../mock/units'
import { useStore } from '../../mock/store'
import { dayNumber, daysSince, formatDate, formatShortDateTime } from '../../shared/format'
import { Badge } from '../../shared/ui/Badge'
import { PersonName } from '../people/PersonName'
import { buildNotifications } from '../notifications/notifications'
import { isLeader, myRole, ROLE_LABELS, type Role } from '../roles/roles'
import { PRIORITY_LABELS, PRIORITY_TONE } from '../tasks/labels'
import { blockedByOf, blockingOutOf, firstLine, impactOf, isClosed, progressOf } from '../tasks/rules'
import { GROUP_LABELS, LEAVE_STATUS_LABELS, TYPE_LABELS, describePeriod, formatAmount, isApproverOf, leaveBadgeLabel, upcomingLeaves } from '../hr/leaveRules'
import { compareDue, dueBucket, isOverdue, isPendingAcceptance, isStuck, taskUnit, makeCtx, matchesFilters, relatedIdsOf, taskFlags, type Filters } from '../tasks/selectors'
import type { Task } from '../../mock/types'

const none: Filters = { scope: 'all', statuses: [], flags: [] }
const OPEN: Filters['statuses'] = ['MOI', 'DANG_LAM', 'CHO_DUYET']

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

/** R-123, R-134, R-135: Tổng quan theo vai trò; mỗi vai 4 thẻ số + 5 khối. */
export function HomePage() {
  const { tasks, dependencies, taskDocs, docs, messages, readNotifs, firedReminders, mutedTasks, mutedConvs, leaveRequests } = useStore()
  const navigate = useNavigate()
  const role: Role = myRole()
  const me = personById.get(ME)!
  const myUnit = me.unitId
  const ctx = useMemo(() => makeCtx(tasks, dependencies, taskDocs), [tasks, dependencies, taskDocs])
  const byId = ctx.byId
  const open = (id: string) => navigate(`/giao-viec?viec=${id}`)
  const roots = tasks
  const unitOf = (t: Task) => personById.get(t.ownerId)?.unitId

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
  const pendingLeaves = leaveRequests.filter((r) => isApproverOf(r, ME))
  const approvalCard: Card = {
    key: 'cho-duyet',
    label: 'Chờ tôi duyệt',
    count: pendingTasks.length + pendingLeaves.length,
    onClick: () => document.querySelector('[data-home-block="cho-duyet"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
  }
  if (isLeader(role)) {
    cards = [
      approvalCard,
      cardOf('qua-han', 'Quá hạn toàn công ty', { flags: ['overdue'] }),
      cardOf('bi-chan', 'Điểm nghẽn', { flags: ['blocked'] }),
      cardOf('cho-nghiem-thu', 'Kết quả chờ nghiệm thu', { accept: true }),
    ]
  } else if (role === 'TRUONG_PHONG') {
    cards = [
      approvalCard,
      cardOf('qua-han', 'Quá hạn của phòng', { scope: 'unit', flags: ['overdue'] }),
      cardOf('bi-chan', 'Điểm nghẽn trong phòng', { scope: 'unit', flags: ['blocked'] }),
      cardOf('viec-cua-toi', 'Việc của tôi', { scope: 'own', statuses: OPEN }),
    ]
  } else {
    cards = [
      cardOf('viec-cua-toi', 'Việc của tôi đang mở', { scope: 'own', statuses: OPEN }),
      cardOf('qua-han', 'Quá hạn', { scope: 'own', flags: ['overdue'] }),
      cardOf('dang-cho', 'Đang chờ người khác', { scope: 'own', flags: ['blocked'] }),
      { key: 'nhac', label: 'Nhắc tôi chưa đọc', count: unreadMentions, onClick: () => window.dispatchEvent(new Event(OPEN_BELL_EVENT)) },
    ]
  }

  // ----- dữ liệu dùng chung cho các khối -----
  const bottlenecksOf = (filter: (t: Task) => boolean) =>
    tasks
      .filter(filter)
      .map((t) => {
        const imp = impactOf(t.id, dependencies, byId)
        return { t, imp, wait: Math.max(0, ...imp.deps.map((d) => daysSince(d.since))) }
      })
      .filter((x) => x.imp.count > 0)
      .sort((a, b) => b.imp.count - a.imp.count || b.wait - a.wait || a.t.id.localeCompare(b.t.id))
      .slice(0, 5)

  const mineOpen = tasks.filter((t) => (t.ownerId === ME || t.coOwnerIds?.includes(ME)) && !isClosed(t.status)).sort((a, b) => compareDue(a, b) || a.id.localeCompare(b.id))

  const activity = useMemo(() => {
    const related = new Set(tasks.filter((t) => relatedIdsOf(t).includes(ME)).map((t) => t.id))
    const fromMsgs = messages
      .filter((m) => m.taskId && !m.recalled && related.has(m.taskId))
      .map((m) => ({ id: m.id, taskId: m.taskId!, at: m.at, actorId: m.authorId, text: `đã nhắn trong ${m.taskId} · ${byId.get(m.taskId!)?.name ?? ''}: “${firstLine(m.text)}”` }))
    const fromStatus = baselineNotifications.map((n) => ({ id: n.id, taskId: n.taskId!, at: n.at, actorId: n.actorId, text: n.text }))
    return [...fromMsgs, ...fromStatus].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 6)
  }, [tasks, messages, byId])

  const taskBtn = (t: Task, attr: string, tail: ReactNode) => (
    <button type="button" {...{ [attr]: t.id }} onClick={() => open(t.id)} title={t.name} className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-left text-sm hover:bg-slate-50">
      <strong className="shrink-0">{t.id}</strong> <span className="min-w-0 flex-1 truncate">{t.name}</span> <span className="max-w-[60%] shrink-0 truncate text-xs">{tail}</span>
    </button>
  )

  const approvalRows = [
    ...pendingTasks.map((t) => ({ kind: 'task' as const, id: t.id, at: t.startDate, task: t })),
    ...pendingLeaves.map((r) => ({ kind: 'leave' as const, id: r.id, at: r.createdAt, req: r })),
  ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.id.localeCompare(b.id))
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
                <span className="shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 text-xs font-semibold text-indigo-800">Việc</span>
                <strong className="shrink-0">{row.id}</strong> <span className="min-w-0 flex-1 truncate">{row.task.name}</span>
                <span className="shrink-0 text-xs"><PersonName id={row.task.ownerId} variant="inline" interactive={false} /></span>
                <span className="shrink-0 text-xs text-slate-500">từ {formatDate(row.task.startDate).slice(0, 5)}</span>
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

  const bottleneckList = (items: ReturnType<typeof bottlenecksOf>, emptyText: string) => (
    <ol data-bottlenecks className="space-y-1">
      {items.map(({ t, imp, wait }) => (
        <li key={t.id}>
          <button type="button" data-bottleneck={t.id} onClick={() => open(t.id)} title={`${t.name} · gây nghẽn ${imp.count} việc của ${imp.people} người · chờ lâu nhất ${wait} ngày`} className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-left text-sm hover:bg-slate-50">
            <strong className="shrink-0">{t.id}</strong> <span className="min-w-0 flex-1 truncate">{t.name}</span>
            <span className="shrink-0 text-xs"><PersonName id={t.ownerId} variant="inline" interactive={false} /></span>
            <span className="shrink-0 text-xs text-slate-600">nghẽn {imp.count} việc · {wait} ngày</span>
          </button>
        </li>
      ))}
      {items.length === 0 && <li className="text-sm text-slate-500">{emptyText}</li>}
    </ol>
  )

  const mineBlock = (title: string, limit: number, grouped: boolean) => {
    const rows = mineOpen.slice(0, limit)
    const heads: string[] = []
    return (
      <Block id="viec-cua-toi" title={title} more={{ to: '/giao-viec?loc=scope:own', label: 'Xem tất cả' }}>
        {rows.length === 0 && empty('Bạn không có việc đang mở.')}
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

  const activityBlock = (
    <Block id="hoat-dong" title="Hoạt động gần đây">
      <ul className="space-y-1.5">
        {activity.map((a) => (
          <li key={a.id}>
            <button type="button" onClick={() => open(a.taskId)} className="w-full rounded px-2 py-1 text-left text-sm hover:bg-slate-50">
              <span className="mr-2 text-xs text-slate-400">{formatShortDateTime(a.at)}</span>
              {a.actorId && <PersonName id={a.actorId} variant="inline" interactive={false} />} {a.text}
            </button>
          </li>
        ))}
      </ul>
    </Block>
  )

  const bar = (n: number, max: number, tone: string) => (
    <span className="relative h-2 flex-1 rounded-full bg-slate-100">
      <span className={`absolute inset-y-0 left-0 rounded-full ${tone}`} style={{ width: `${max ? (n / max) * 100 : 0}%` }} />
    </span>
  )

  let blocks: ReactNode
  if (isLeader(role)) {
    const rows = units
      .map((u) => {
        const mine = roots.filter((t) => taskUnit(t) === u.id && !isClosed(t.status))
        return { u, open: mine.length, overdue: mine.filter(isOverdue).length, blocked: mine.filter((t) => taskFlags(t, ctx).blocked).length }
      })
      .filter((r) => r.open > 0)
    const max = Math.max(1, ...rows.map((r) => r.open))
    const accept = roots.filter((t) => isPendingAcceptance(t, taskDocs))
    const risky = projects
      .map((p) => {
        const mine = roots.filter((t) => t.projectId === p.id && !isClosed(t.status))
        return { p, first: mine.find((t) => isOverdue(t) || taskFlags(t, ctx).blocked), overdue: mine.filter(isOverdue).length, blocked: mine.filter((t) => taskFlags(t, ctx).blocked).length }
      })
      .filter((r) => r.overdue + r.blocked > 0)
    blocks = (
      <>
        {approvalsBlock}
        <Block id="diem-nghen" title="Điểm gây nghẽn toàn công ty">{bottleneckList(bottlenecksOf(() => true), 'Không có việc nào đang chặn việc khác.')}</Block>
        <Block id="tien-do-phong" title="Tiến độ theo phòng">
          <ul className="space-y-2">
            {rows.map(({ u, open: o, overdue, blocked }) => (
              <li key={u.id}>
                <Link to={`/giao-viec?loc=unit:${u.id}`} data-unit-row={u.id} className="block rounded px-2 py-1 hover:bg-slate-50">
                  <span className="flex items-center justify-between gap-2 text-sm"><span className="font-medium">{unitById.get(u.id)?.name}</span><span className="shrink-0 text-xs text-slate-500">Đang mở {o} · Quá hạn {overdue} · Nghẽn {blocked}</span></span>
                  <span className="mt-1 flex items-center gap-2">
                    {bar(o, max, 'bg-blue-400')}
                    {bar(overdue, max, 'bg-red-500')}
                    {bar(blocked, max, 'bg-amber-500')}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-slate-500">Mỗi dòng: thanh xanh = đang mở, đỏ = quá hạn, vàng = điểm nghẽn.</p>
        </Block>
        <Block id="cho-nghiem-thu" title="Kết quả chờ nghiệm thu" more={{ to: '/giao-viec?loc=acc:cho', label: 'Xem tất cả' }}>
          <ul className="space-y-1">
            {accept.map((t) => {
              const td = taskDocs.find((x) => x.taskId === t.id && x.role === 'KET_QUA')
              return <li key={t.id}>{taskBtn(t, 'data-accept', <>Kết quả: {docs.find((d) => d.id === td?.docId)?.name ?? '—'}</>)}</li>
            })}
            {accept.length === 0 && empty('Không có kết quả nào đang chờ nghiệm thu.')}
          </ul>
        </Block>
        <Block id="du-an-rui-ro" title="Dự án có rủi ro">
          <ul className="space-y-1">
            {risky.map(({ p, first, overdue, blocked }) => (
              <li key={p.id}>
                <button type="button" data-risk={p.id} onClick={() => first && open(first.id)} className="block w-full rounded px-2 py-1 text-left text-sm hover:bg-slate-50">
                  <strong>{p.code}</strong> · {projectById.get(p.id)?.name} · {overdue} quá hạn · {blocked} nghẽn
                </button>
              </li>
            ))}
            {risky.length === 0 && empty('Không có dự án nào có việc quá hạn hoặc nghẽn.')}
          </ul>
        </Block>
      </>
    )
  } else if (role === 'TRUONG_PHONG') {
    const unitTasks = roots.filter((t) => unitOf(t) === myUnit)
    const attention = unitTasks.filter((t) => !isClosed(t.status) && (isOverdue(t) || taskFlags(t, ctx).blocked)).sort(compareDue)
    const members = [...new Set(unitTasks.map((t) => t.ownerId))]
      .map((id) => {
        const mine = unitTasks.filter((t) => t.ownerId === id && !isClosed(t.status))
        return { id, open: mine.length, overdue: mine.filter(isOverdue).length }
      })
      .filter((m) => m.open > 0)
      .sort((a, b) => b.open - a.open || a.id.localeCompare(b.id))
    const max = Math.max(1, ...members.map((m) => m.open))
    blocks = (
      <>
        {approvalsBlock}
        <Block id="phong-qua-han" title="Việc của phòng quá hạn / nghẽn" more={{ to: '/giao-viec?loc=scope:unit', label: 'Xem tất cả' }}>
          <ul className="space-y-1">
            {attention.slice(0, 6).map((t) => (
              <li key={t.id}>
                {taskBtn(t, 'data-attention', <><PersonName id={t.ownerId} variant="inline" interactive={false} /> · {[isOverdue(t) ? 'quá hạn' : '', taskFlags(t, ctx).blocked ? 'nghẽn' : ''].filter(Boolean).join(' + ')}</>)}
              </li>
            ))}
            {attention.length === 0 && empty('Phòng không có việc quá hạn hoặc nghẽn.')}
          </ul>
        </Block>
        <Block id="khoi-luong" title="Khối lượng theo người">
          <ul className="space-y-1.5">
            {members.map((m) => (
              <li key={m.id}>
                <Link to={`/giao-viec?loc=owner:${m.id}`} data-workload={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded px-2 py-1 hover:bg-slate-50 md:flex-nowrap">
                  <span className="flex w-full min-w-0 items-center gap-1.5 text-sm md:w-80 md:shrink-0 lg:w-56">
                    <PersonName id={m.id} variant="inline" interactive={false} className="min-w-0 shrink" />
                    {(() => {
                      // Hiện mọi kỳ nghỉ sắp tới như PeoplePicker; không cắt chữ, chi tiết mã đơn ở tooltip.
                      const lv = upcomingLeaves(leaveRequests, m.id, dayNumber(DEMO_NOW))
                      return lv.length ? <span data-on-leave={m.id} title={`${lv.map((x) => x.id).join(', ')} · đơn nghỉ đã duyệt`} className="shrink-0 whitespace-nowrap rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-900">{leaveBadgeLabel(lv)}</span> : null
                    })()}
                  </span>
                  <span className="relative h-2.5 min-w-[6rem] flex-1 rounded-full bg-slate-100">
                    <span className="absolute inset-y-0 left-0 rounded-full bg-blue-400" style={{ width: `${(m.open / max) * 100}%` }} />
                    <span className="absolute inset-y-0 left-0 rounded-full bg-red-500" style={{ width: `${(m.overdue / max) * 100}%` }} />
                  </span>
                  <span className="w-28 shrink-0 text-right text-xs text-slate-600">Mở {m.open} · Quá hạn {m.overdue}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Block>
        <Block id="diem-nghen" title="Điểm gây nghẽn trong phòng">{bottleneckList(bottlenecksOf((t) => unitOf(t) === myUnit || impactOf(t.id, dependencies, byId).deps.some((d) => unitOf(byId.get(d.waitingId)!) === myUnit)), 'Phòng không có việc nào đang chặn việc khác.')}</Block>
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
    blocks = (
      <>
        {mineBlock('Việc của tôi theo hạn', 6, true)}
        <Block id="ai-cho-toi" title="Ai đang chờ tôi">
          <ul className="space-y-1">
            {waitingOnMe.map(({ d, blocker, waiting }) => (
              <li key={d.id}>
                <button type="button" data-waiting-on-me={waiting.id} onClick={() => open(blocker.id)} className="w-full rounded px-2 py-1 text-left text-sm hover:bg-slate-50">
                  <PersonName id={waiting.ownerId} variant="inline" interactive={false} /> đang chờ bạn {daysSince(d.since)} ngày · <strong>{waiting.id}</strong> chờ <strong>{blocker.id}</strong>
                </button>
              </li>
            ))}
            {waitingOnMe.length === 0 && empty('Chưa ai đang chờ việc của bạn.')}
          </ul>
        </Block>
        <Block id="toi-cho-ai" title="Tôi đang chờ ai">
          <ul className="space-y-1">
            {iWait.map(({ d, waiting, blocker }) => (
              <li key={d.id}>
                <button type="button" data-i-wait={blocker.id} onClick={() => open(waiting.id)} className="w-full rounded px-2 py-1 text-left text-sm hover:bg-slate-50">
                  <strong>{waiting.id}</strong> chờ <strong>{blocker.id}</strong> của <PersonName id={blocker.ownerId} variant="inline" interactive={false} /> · {daysSince(d.since)} ngày
                </button>
              </li>
            ))}
            {mineOpen.filter(isStuck).map((t) => (
              <li key={t.id}>
                <button type="button" data-i-stuck={t.id} onClick={() => open(t.id)} className="w-full rounded px-2 py-1 text-left text-sm hover:bg-slate-50">
                  <strong>{t.id}</strong> chờ: {t.stuck!.note} · {daysSince(t.stuck!.since)} ngày
                </button>
              </li>
            ))}
            {iWait.length === 0 && !mineOpen.some(isStuck) && empty('Bạn không phải chờ ai.')}
          </ul>
        </Block>
        <Block id="nhac-toi" title="Nhắc tôi">
          <ul className="space-y-1">
            {notifs.slice(0, 5).map((n) => (
              <li key={n.id}>
                <button type="button" data-reminder={n.id} onClick={() => (n.taskId ? navigate(`/giao-viec?viec=${n.taskId}&tab=trao-doi`) : navigate(`/nhan-tin?hoi-thoai=${n.convId}`))} className="w-full rounded px-2 py-1 text-left text-sm hover:bg-slate-50">
                  {n.actorId && <PersonName id={n.actorId} variant="inline" interactive={false} />} {n.text} <span className="text-xs text-slate-400">· {formatShortDateTime(n.at)}</span>
                </button>
              </li>
            ))}
            {notifs.length === 0 && empty('Không có nhắc nào chưa đọc.')}
          </ul>
        </Block>
        {activityBlock}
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
        <div className="gap-3 lg:columns-2 [&>section]:mb-3 [&>section]:break-inside-avoid">{blocks}</div>
      </div>
    </div>
  )
}
