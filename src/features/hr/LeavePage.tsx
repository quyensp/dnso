import { CheckCircle2, Check, Eye, Filter, MoreHorizontal, Plus, Search, ShieldCheck, User, X, XCircle } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ME } from '../../mock/demoToday'
import { personById, personName } from '../../mock/directory'
import { leaveRemaining, type LeaveRequest, type LeaveStatus, type LeaveType } from '../../mock/leaveRequests'
import { useStore } from '../../mock/store'
import { normalize } from '../../shared/format'
import { Button } from '../../shared/ui/Button'
import { Modal } from '../../shared/ui/Modal'
import { Popover } from '../../shared/ui/Popover'
import { useToast } from '../../shared/ui/Toast'
import { DISABLED_TIP } from '../tasks/labels'
import { LeaveForm } from './LeaveForm'
import { LeavePanel } from './LeavePanel'
import { EXTRA_LABELS, LeaveTable, type ExtraCol } from './LeaveTable'
import {
  LEAVE_STATUS_LABELS,
  ROLE_LABELS,
  SCOPES_BY_ROLE,
  SCOPE_LABELS,
  STATUS_ORDER,
  TYPE_LABELS,
  TYPE_ORDER,
  formatNum,
  inScope,
  isApproverOf,
  roleOfId,
  type Scope,
} from './leaveRules'
import { useActorId, useLeaveActions } from './useLeaveActions'

/** Người mẫu để đổi vai trò khi demo (chưa có bộ đổi vai trò toàn app). */
const DEMO_ACTORS = ['P-01', 'P-05', 'P-08', 'P-04', 'P-02', 'P-03']

const toggle = <T,>(list: T[], v: T): T[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])
const chip = (on: boolean) => `rounded-full border px-2.5 py-1 text-xs font-medium ${on ? 'border-indigo-600 bg-indigo-50 text-indigo-800' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`

/** Hộp ghi chú khi từ chối: một đơn hoặc nhiều đơn (thao tác hàng loạt). Ghi chú bắt buộc (R-143). */
function RejectDialog({ targets, onClose, onConfirm }: { targets: LeaveRequest[]; onClose: () => void; onConfirm: (note: string) => void }) {
  const [note, setNote] = useState('')
  const [bad, setBad] = useState(false)
  return (
    <Modal
      title={targets.length > 1 ? `Từ chối ${targets.length} đơn` : `Từ chối ${targets[0].id}`}
      width={440}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Huỷ</Button>
          <Button
            variant="danger"
            data-act="confirm-reject"
            onClick={() => {
              if (!note.trim()) {
                setBad(true)
                return
              }
              onConfirm(note.trim())
            }}
          >
            Từ chối
          </Button>
        </>
      }
    >
      <label htmlFor="rj-note" className="mb-1 block text-xs font-semibold text-slate-600">Ghi chú gửi người nộp đơn *</label>
      <textarea
        id="rj-note"
        autoFocus
        rows={3}
        value={note}
        aria-invalid={bad}
        onChange={(e) => {
          setNote(e.target.value)
          setBad(false)
        }}
        className={`w-full rounded-md border p-2 text-sm ${bad ? 'border-red-500' : 'border-slate-300'}`}
      />
      {bad && <p role="alert" className="mt-1 text-xs font-medium text-red-700">Nhập ghi chú khi từ chối.</p>}
    </Modal>
  )
}

/** SCR-P-HR-001: Đơn từ nhân sự (R-140…R-143). Danh sách luôn mounted; panel là overlay anh em, như màn Giao việc. */
export function LeavePage() {
  const { leaveRequests } = useStore()
  const toast = useToast()
  const [sp, setSp] = useSearchParams()
  const [actorId, setActorId] = useActorId()
  const actions = useLeaveActions(actorId)
  const [cols, setCols] = useState<ExtraCol[]>([])
  const [form, setForm] = useState<{ editing?: LeaveRequest } | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [rejecting, setRejecting] = useState<LeaveRequest[] | null>(null)
  const [withdrawing, setWithdrawing] = useState<LeaveRequest | null>(null)
  const [highlightId, setHighlightId] = useState<string | null>(null)
  const [scrolled, setScrolled] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const timer = useRef<number | undefined>(undefined)

  const role = roleOfId(actorId)
  const allowed = SCOPES_BY_ROLE[role]
  const defaultScope: Scope = role === 'staff' ? 'mine' : 'approve'
  const pv = sp.get('pv') as Scope | null
  const scope: Scope = pv && allowed.includes(pv) ? pv : defaultScope
  const q = sp.get('q') ?? ''
  const statuses = (sp.get('tt') ?? '').split(',').filter((x): x is LeaveStatus => STATUS_ORDER.includes(x as LeaveStatus))
  const types = (sp.get('lo') ?? '').split(',').filter((x): x is LeaveType => TYPE_ORDER.includes(x as LeaveType))
  const don = sp.get('don')
  const tab: 'chat' | null = don && sp.get('tab') === 'trao-doi' ? 'chat' : null

  const patch = (p: Record<string, string | null>, replace = true) => {
    const next = new URLSearchParams(window.location.search)
    for (const [k, v] of Object.entries(p)) {
      if (v === null || v === '') next.delete(k)
      else next.set(k, v)
    }
    setSp(next, { replace })
  }
  const setScope = (s: Scope) => patch({ pv: s === defaultScope ? null : s })
  const openRequest = (id: string) => patch({ don: id, tab: null }, false)
  const closePanel = () => patch({ don: null, tab: null })

  // Ô tìm: debounce 300 ms như màn Giao việc (R-11).
  const [text, setText] = useState(q)
  const [seenQ, setSeenQ] = useState(q)
  if (seenQ !== q) {
    setSeenQ(q)
    setText(q)
  }
  useEffect(() => {
    if (text === q) return
    const id = window.setTimeout(() => patch({ q: text }), 300)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line
  }, [text, q])

  const matchesQuery = (r: LeaveRequest) => {
    const n = normalize(q.trim())
    if (!n) return true
    return normalize(`${r.id} ${personName(r.senderId)} ${r.reason} ${TYPE_LABELS[r.type]}`).includes(n)
  }

  // Cơ sở của dòng tóm tắt: theo phạm vi, tìm và loại, chưa áp trạng thái.
  const base = useMemo(
    () =>
      leaveRequests
        .filter((r) => inScope(r, scope, actorId) && matchesQuery(r) && (types.length === 0 || types.includes(r.type)))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id)),
    // eslint-disable-next-line
    [leaveRequests, scope, actorId, q, sp.get('lo')],
  )
  const rows = useMemo(() => base.filter((r) => statuses.length === 0 || statuses.includes(r.status)), [base, statuses.join()])
  const remaining = leaveRemaining(leaveRequests, actorId)
  const pendingCount = base.filter((r) => r.status === 'CHO_DUYET').length
  const bookedCount = base.filter((r) => r.status === 'DA_GHI_CONG').length
  const mineCount = leaveRequests.filter((r) => r.senderId === actorId).length
  const approveCount = leaveRequests.filter((r) => isApproverOf(r, actorId)).length

  const eligible = useMemo(() => new Set(rows.filter((r) => isApproverOf(r, actorId)).map((r) => r.id)), [rows, actorId])
  const chosen = rows.filter((r) => selected.has(r.id) && eligible.has(r.id))

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [q, scope, sp.get('tt'), sp.get('lo')])

  const filterCount = statuses.length + types.length + (scope !== defaultScope ? 1 : 0)
  const chips: { key: string; label: string; remove: () => void }[] = [
    ...(scope !== defaultScope ? [{ key: 'scope', label: SCOPE_LABELS[scope], remove: () => setScope(defaultScope) }] : []),
    ...statuses.map((s) => ({ key: `tt-${s}`, label: `Trạng thái: ${LEAVE_STATUS_LABELS[s]}`, remove: () => patch({ tt: toggle(statuses, s).join(',') }) })),
    ...types.map((t) => ({ key: `lo-${t}`, label: `Loại: ${TYPE_LABELS[t]}`, remove: () => patch({ lo: toggle(types, t).join(',') }) })),
    ...(q.trim() ? [{ key: 'q', label: `Tìm: "${q.trim()}"`, remove: () => patch({ q: null }) }] : []),
  ]
  const clearAll = () => patch({ q: null, tt: null, lo: null, pv: null })

  const switchActor = (id: string) => {
    setActorId(id)
    setSelected(new Set())
    setSp(new URLSearchParams(), { replace: true })
  }

  const onSent = (r: LeaveRequest) => {
    const visible = inScope(r, scope, actorId) && matchesQuery(r) && (statuses.length === 0 || statuses.includes(r.status)) && (types.length === 0 || types.includes(r.type))
    toast({
      title: `Đã gửi đơn ${r.id}`,
      detail: `Chờ ${personName(r.approverId)} duyệt${visible ? '' : ' · Không hiện trong danh sách vì bộ lọc đang bật'}`,
      action: { label: 'Xem đơn', onClick: () => openRequest(r.id) },
    })
    if (visible) {
      setHighlightId(r.id)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setHighlightId(null), 3000)
    }
  }

  const bulkApprove = () => {
    const targets = chosen
    targets.forEach((r) => actions.approve(r, true))
    setSelected(new Set())
    toast({ title: `Đã duyệt ${targets.length} đơn`, detail: targets.some((r) => r.type !== 'DE_NGHI') ? 'Đang ghi công…' : undefined })
  }

  const pin = (on: boolean, text: string, icon: React.ReactNode, onClick: () => void) => (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-3 text-sm font-medium ${on ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'}`}
    >
      {icon}
      {text}
    </button>
  )

  const request = don ? leaveRequests.find((r) => r.id === don) : undefined

  return (
    <div className="relative flex h-full flex-col bg-slate-50">
      <div data-view-header className="shrink-0 border-b border-slate-200 bg-white px-3 py-2 md:px-5">
        <div className="flex flex-wrap items-center gap-2 min-[1280px]:flex-nowrap">
          {!scrolled && <h1 className="mr-1 w-48 shrink-0 truncate text-lg font-bold">Đơn từ nhân sự</h1>}
          <div data-toolbar className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto md:overflow-visible">
            <div className="relative min-w-[200px] flex-1 shrink-0">
              <Search size={16} className="absolute left-2.5 top-2 text-slate-400" />
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Tìm theo mã đơn, người gửi hoặc lý do" aria-label="Tìm đơn" className="h-8 w-full rounded-md border border-slate-300 pl-8 pr-2 text-sm" />
            </div>
            {pin(scope === 'mine', `Đơn của tôi (${mineCount})`, <User size={15} />, () => setScope('mine'))}
            {allowed.includes('approve') && pin(scope === 'approve', `Chờ tôi duyệt (${approveCount})`, <ShieldCheck size={15} />, () => setScope('approve'))}
            <Popover
              width={320}
              trigger={({ toggle: t }) => (
                <Button size="md" onClick={t} className="h-8 shrink-0">
                  <Filter size={15} /> Bộ lọc{filterCount > 0 ? ` (${filterCount})` : ''}
                </Button>
              )}
            >
              {() => (
                <div className="space-y-3 text-sm">
                  <fieldset>
                    <legend className="mb-1 text-xs font-semibold uppercase text-slate-500">Phạm vi</legend>
                    <div className="flex flex-wrap gap-1.5">
                      {allowed.map((s) => (
                        <button key={s} type="button" data-scope={s} aria-pressed={scope === s} onClick={() => setScope(s)} className={chip(scope === s)}>{SCOPE_LABELS[s]}</button>
                      ))}
                    </div>
                  </fieldset>
                  <fieldset>
                    <legend className="mb-1 text-xs font-semibold uppercase text-slate-500">Trạng thái</legend>
                    <div className="flex flex-wrap gap-1.5">
                      {STATUS_ORDER.map((s) => (
                        <button key={s} type="button" data-status-chip={s} aria-pressed={statuses.includes(s)} onClick={() => patch({ tt: toggle(statuses, s).join(',') })} className={chip(statuses.includes(s))}>{LEAVE_STATUS_LABELS[s]}</button>
                      ))}
                    </div>
                  </fieldset>
                  <fieldset>
                    <legend className="mb-1 text-xs font-semibold uppercase text-slate-500">Loại đơn</legend>
                    <div className="flex flex-wrap gap-1.5">
                      {TYPE_ORDER.map((t) => (
                        <button key={t} type="button" aria-pressed={types.includes(t)} onClick={() => patch({ lo: toggle(types, t).join(',') })} className={chip(types.includes(t))}>{TYPE_LABELS[t]}</button>
                      ))}
                    </div>
                  </fieldset>
                </div>
              )}
            </Popover>
            <Popover
              align="right"
              width={240}
              trigger={({ toggle: t }) => (
                <Button size="md" onClick={t} className="h-8 shrink-0">
                  <Eye size={15} /> Hiển thị
                </Button>
              )}
            >
              {() => (
                <fieldset className="text-sm">
                  <legend className="mb-1 text-xs font-semibold uppercase text-slate-500">Cột phụ</legend>
                  {(Object.keys(EXTRA_LABELS) as ExtraCol[]).map((c) => (
                    <label key={c} className="flex items-center gap-2 py-0.5">
                      <input type="checkbox" checked={cols.includes(c)} onChange={() => setCols(toggle(cols, c))} />
                      {EXTRA_LABELS[c]}
                    </label>
                  ))}
                </fieldset>
              )}
            </Popover>
          </div>
          <span className="ml-auto flex shrink-0 items-center gap-2">
            <Button variant="primary" className="h-8" data-primary-action onClick={() => setForm({})}>
              <Plus size={16} /> Gửi đơn
            </Button>
            <Popover
              align="right"
              width={290}
              trigger={({ toggle: t }) => (
                <Button aria-label="Thêm" className="h-8" onClick={t}>
                  <MoreHorizontal size={16} /> Thêm
                </Button>
              )}
            >
              {(close) => (
                <div className="text-sm">
                  <button type="button" disabled title={DISABLED_TIP} className="w-full cursor-not-allowed rounded px-2 py-1.5 text-left text-slate-400">Bảng công tháng</button>
                  <p className="mt-2 px-2 text-xs font-semibold uppercase text-slate-500">Xem với tư cách (demo)</p>
                  <ul data-actor-list>
                    {DEMO_ACTORS.map((id) => {
                      const p = personById.get(id)!
                      return (
                        <li key={id}>
                          <button
                            type="button"
                            data-actor={id}
                            onClick={() => {
                              close()
                              if (id !== actorId) switchActor(id)
                            }}
                            className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-slate-100"
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-medium">{p.name}</span>
                              <span className="block truncate text-xs text-slate-500">{ROLE_LABELS[roleOfId(id)]} · {p.titleShort}</span>
                            </span>
                            {id === actorId && <Check size={15} className="text-indigo-600" />}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}
            </Popover>
          </span>
        </div>
        <div className="mt-2 md:[padding-right:var(--panel-pad,0px)]">
          <div data-view-stats className="flex h-6 min-w-0 items-center gap-1.5 overflow-x-auto whitespace-nowrap text-xs text-slate-600" aria-live="polite">
            <span data-summary-leave className="shrink-0"><span className="font-semibold text-slate-800">Còn phép {formatNum(remaining)} ngày</span></span>
            <span aria-hidden>·</span>
            <button type="button" data-stat="cho-duyet" aria-pressed={statuses.includes('CHO_DUYET')} onClick={() => patch({ tt: toggle(statuses, 'CHO_DUYET' as LeaveStatus).join(',') })} className={`shrink-0 rounded px-1 hover:bg-slate-100 ${statuses.includes('CHO_DUYET') ? 'bg-indigo-50 font-semibold text-indigo-800' : ''}`}>
              <span className="font-semibold">{pendingCount}</span> chờ duyệt
            </button>
            <span aria-hidden>·</span>
            <button type="button" data-stat="ghi-cong" aria-pressed={statuses.includes('DA_GHI_CONG')} onClick={() => patch({ tt: toggle(statuses, 'DA_GHI_CONG' as LeaveStatus).join(',') })} className={`shrink-0 rounded px-1 hover:bg-slate-100 ${statuses.includes('DA_GHI_CONG') ? 'bg-indigo-50 font-semibold text-indigo-800' : ''}`}>
              <span className="font-semibold">{bookedCount}</span> đã ghi công
            </button>
            {actorId !== ME && (
              <button type="button" data-actor-chip onClick={() => switchActor(ME)} title="Về vai trò ban đầu" className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 py-0 pl-2 pr-1 font-medium text-amber-900">
                Đang xem: {personName(actorId)} · {ROLE_LABELS[role]} <X size={12} />
              </button>
            )}
            {chips.map((c) => (
              <span key={c.key} className="inline-flex shrink-0 items-center gap-1 rounded-full bg-indigo-50 py-0 pl-2 pr-1 text-xs font-medium text-indigo-800">
                {c.label}
                <button type="button" aria-label={`Bỏ ${c.label}`} onClick={c.remove}><X size={12} /></button>
              </span>
            ))}
            {chips.length > 0 && <button type="button" onClick={clearAll} className="shrink-0 font-medium text-indigo-700 underline">Xoá lọc</button>}
          </div>
        </div>
      </div>
      <div className="relative min-h-0 flex-1">
        <div ref={scrollRef} onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 8)} className="h-full overflow-auto pb-24">
          {chosen.length > 0 && (
            <div data-bulk-bar className="sticky top-0 z-20 flex flex-wrap items-center gap-2 bg-indigo-600 px-4 py-2 text-sm text-white">
              <span className="font-semibold">Đã chọn {chosen.length} đơn</span>
              <Button size="sm" data-bulk="approve" onClick={bulkApprove}><CheckCircle2 size={14} /> Duyệt</Button>
              <Button size="sm" data-bulk="reject" onClick={() => setRejecting(chosen)}><XCircle size={14} /> Từ chối</Button>
              <button type="button" onClick={() => setSelected(new Set())} className="ml-auto text-xs underline">Bỏ chọn</button>
            </div>
          )}
          <LeaveTable
            rows={rows}
            cols={cols}
            actorId={actorId}
            selected={selected}
            eligible={eligible}
            highlightId={highlightId ?? don}
            onToggle={(id) => setSelected((s) => new Set(toggle([...s], id)))}
            onToggleAll={() => setSelected((s) => (eligible.size > 0 && [...eligible].every((id) => s.has(id)) ? new Set() : new Set(eligible)))}
            active={chips.length > 0}
            onClear={clearAll}
            onNew={() => setForm({})}
            onOpen={(r) => openRequest(r.id)}
            onReject={(r) => setRejecting([r])}
            onWithdraw={(r) => setWithdrawing(r)}
          />
        </div>
        {don && <LeavePanel id={don} request={request} actorId={actorId} tab={tab} onTab={(t) => patch({ tab: t ? 'trao-doi' : null })} onClose={closePanel} onEdit={(r) => setForm({ editing: r })} />}
      </div>
      {form && <LeaveForm actorId={actorId} editing={form.editing} onClose={() => setForm(null)} onSent={onSent} />}
      {rejecting && (
        <RejectDialog
          targets={rejecting}
          onClose={() => setRejecting(null)}
          onConfirm={(note) => {
            const many = rejecting.length > 1
            rejecting.forEach((r) => actions.reject(r, note, many))
            if (many) toast({ title: `Đã từ chối ${rejecting.length} đơn`, detail: `Ghi chú: ${note}` })
            setSelected(new Set())
            setRejecting(null)
          }}
        />
      )}
      {withdrawing && (
        <Modal
          title="Thu hồi đơn"
          width={420}
          onClose={() => setWithdrawing(null)}
          footer={
            <>
              <Button onClick={() => setWithdrawing(null)}>Giữ đơn</Button>
              <Button
                variant="danger"
                data-act="confirm-withdraw"
                onClick={() => {
                  actions.withdraw(withdrawing)
                  setWithdrawing(null)
                }}
              >
                Thu hồi
              </Button>
            </>
          }
        >
          <p className="text-sm text-slate-700">Thu hồi đơn {withdrawing.id}? Đơn chuyển sang Đã huỷ.</p>
        </Modal>
      )}
    </div>
  )
}
