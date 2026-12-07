import { DEMO_NOW } from '../../mock/demoToday'
import { personById } from '../../mock/directory'
import type { LeaveRequest, LeaveStatus, LeaveType, ProposalGroup } from '../../mock/leaveRequests'
import { people } from '../../mock/people'
import type { Person } from '../../mock/types'
import { dayNumberOf, dayParts, dayNumber } from '../../shared/format'
import { buildValue, parseValue } from '../../shared/dateTimeValue'
import { roleOfPerson, type Role } from '../roles/roles'

export const TYPE_ORDER: LeaveType[] = ['NGHI_PHEP_NAM', 'NGHI_OM', 'NGHI_VIEC_RIENG', 'DI_MUON_VE_SOM', 'LAM_THEM_GIO', 'DE_NGHI']

export const TYPE_LABELS: Record<LeaveType, string> = {
  NGHI_PHEP_NAM: 'Nghỉ phép năm',
  NGHI_OM: 'Nghỉ ốm',
  NGHI_VIEC_RIENG: 'Nghỉ việc riêng',
  DI_MUON_VE_SOM: 'Đi muộn / về sớm',
  LAM_THEM_GIO: 'Làm thêm giờ',
  DE_NGHI: 'Đề nghị',
}

/** Nghỉ tính theo ngày, đi muộn / làm thêm theo giờ, Đề nghị không có thời gian. */
export const isDayType = (t: LeaveType) => t === 'NGHI_PHEP_NAM' || t === 'NGHI_OM' || t === 'NGHI_VIEC_RIENG'
export const isHourType = (t: LeaveType) => t === 'DI_MUON_VE_SOM' || t === 'LAM_THEM_GIO'
/** R-143: Đề nghị đã duyệt thì không ghi công. */
export const booksTime = (t: LeaveType) => t !== 'DE_NGHI'

export const STATUS_ORDER: LeaveStatus[] = ['NHAP', 'CHO_DUYET', 'DA_DUYET', 'TU_CHOI', 'DA_HUY', 'DA_GHI_CONG']
export const LEAVE_STATUS_LABELS: Record<LeaveStatus, string> = {
  NHAP: 'Nháp',
  CHO_DUYET: 'Chờ duyệt',
  DA_DUYET: 'Đã duyệt',
  TU_CHOI: 'Từ chối',
  DA_HUY: 'Đã huỷ',
  DA_GHI_CONG: 'Đã ghi công',
}
export const LEAVE_STATUS_TONE: Record<LeaveStatus, string> = {
  NHAP: 'bg-slate-100 text-slate-600',
  CHO_DUYET: 'bg-amber-100 text-amber-800',
  DA_DUYET: 'bg-sky-100 text-sky-800',
  TU_CHOI: 'bg-red-100 text-red-800',
  DA_HUY: 'bg-slate-200 text-slate-500',
  DA_GHI_CONG: 'bg-emerald-100 text-emerald-800',
}

export const GROUP_ORDER: ProposalGroup[] = ['MUA_SAM', 'TAM_UNG', 'PHONG_HOP_THIET_BI', 'Y_TUONG', 'KHAC']
export const GROUP_LABELS: Record<ProposalGroup, string> = {
  MUA_SAM: 'Mua sắm',
  TAM_UNG: 'Tạm ứng',
  PHONG_HOP_THIET_BI: 'Sử dụng phòng họp / thiết bị',
  Y_TUONG: 'Ý tưởng cải tiến',
  KHAC: 'Khác',
}
export const hasMoney = (g?: ProposalGroup) => g === 'MUA_SAM' || g === 'TAM_UNG'

// ---- Số ngày / giờ ----

/** Giờ làm việc trong ngày (phút): sáng 08:00–12:00, chiều 13:00–17:00 = 8 giờ = 1 ngày. */
const WORK: [number, number][] = [
  [8 * 60, 12 * 60],
  [13 * 60, 17 * 60],
]
const DAY_MIN = 8 * 60
const round2 = (n: number) => Math.round(n * 100) / 100

/** Thứ Hai = 0 … Chủ nhật = 6 theo số ngày kể từ 1970-01-01 (một ngày Năm). */
const weekdayOf = (dn: number) => (dn + 3) % 7

const parse = (value: string) => {
  const p = parseValue(value)
  return p ? { dn: dayNumberOf(p.y, p.m, p.d), min: p.hh * 60 + p.mm } : null
}

/** Số ngày nghỉ giữa hai mốc `YYYY-MM-DDTHH:mm`: bỏ Thứ Bảy, Chủ nhật, chỉ tính giờ làm việc (Sáng 0,5; Chiều 0,5; Cả ngày 1). */
export function calcDays(fromV: string, toV: string): number {
  const a = parse(fromV)
  const b = parse(toV)
  if (!a || !b || a.dn * 1440 + a.min >= b.dn * 1440 + b.min) return 0
  let total = 0
  for (let dn = a.dn; dn <= b.dn; dn++) {
    if (weekdayOf(dn) >= 5) continue
    const lo = dn === a.dn ? a.min : 0
    const hi = dn === b.dn ? b.min : 1440
    for (const [s, e] of WORK) total += Math.max(0, Math.min(hi, e) - Math.max(lo, s))
  }
  return round2(total / DAY_MIN)
}

/** Số giờ giữa hai mốc (đi muộn, làm thêm), không bỏ cuối tuần. */
export function calcHours(fromV: string, toV: string): number {
  const a = parse(fromV)
  const b = parse(toV)
  if (!a || !b) return 0
  const minutes = b.dn * 1440 + b.min - (a.dn * 1440 + a.min)
  return minutes > 0 ? round2(minutes / 60) : 0
}

/** Số ngày (nghỉ) hoặc số giờ (đi muộn, làm thêm); 0 với Đề nghị. */
export function calcAmount(type: LeaveType, fromV: string, toV: string): number {
  return isDayType(type) ? calcDays(fromV, toV) : isHourType(type) ? calcHours(fromV, toV) : 0
}

/** Số theo kiểu Việt Nam: dấu phẩy thập phân. */
export const formatNum = (n: number): string => String(round2(n)).replace('.', ',')
export const formatMoney = (n: number): string => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} đ`

export function formatAmount(r: Pick<LeaveRequest, 'type' | 'amount' | 'group' | 'money'>): string {
  if (r.type === 'DE_NGHI') return r.money ? formatMoney(r.money) : '—'
  return `${formatNum(r.amount)} ${isDayType(r.type) ? 'ngày' : 'giờ'}`
}

// ---- Hiển thị thời gian ----

const pad = (n: number) => String(n).padStart(2, '0')
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
const hm = (iso: string) => iso.slice(11, 16)

/** "20/11 – 21/11" khi cả ngày; "24/11 · Chiều"; "19/11 08:00–09:30" khi nhập giờ. */
export function describePeriod(r: Pick<LeaveRequest, 'type' | 'from' | 'to'>): string {
  if (!r.from || !r.to) return '—'
  const f = r.from
  const t = r.to
  const sameDay = f.slice(0, 10) === t.slice(0, 10)
  if (isDayType(r.type)) {
    const half = (s: string, e: string) => (s === '08:00' && e === '12:00' ? 'Sáng' : s === '13:00' && e === '17:00' ? 'Chiều' : null)
    if (sameDay) {
      const h = half(hm(f), hm(t))
      return `${dm(f)} · ${h ?? (hm(f) === '08:00' && hm(t) === '17:00' ? 'Cả ngày' : `${hm(f)}–${hm(t)}`)}`
    }
    const start = hm(f) === '13:00' ? `${dm(f)} chiều` : hm(f) === '08:00' ? dm(f) : `${dm(f)} ${hm(f)}`
    const end = hm(t) === '12:00' ? `${dm(t)} sáng` : hm(t) === '17:00' ? dm(t) : `${dm(t)} ${hm(t)}`
    return `${start} – ${end}`
  }
  return sameDay ? `${dm(f)} ${hm(f)}–${hm(t)}` : `${dm(f)} ${hm(f)} – ${dm(t)} ${hm(t)}`
}

/** Nhãn ngắn cho R-144: "Nghỉ 20–21/11". */
export function leaveSpanLabel(r: Pick<LeaveRequest, 'from' | 'to'>): string {
  if (!r.from || !r.to) return ''
  const a = dm(r.from)
  const b = dm(r.to)
  return a === b ? `Nghỉ ${a}` : `Nghỉ ${a.slice(0, 2)}–${b}`
}

/** Ngày làm việc kế tiếp (sau ngày mô phỏng) dạng `YYYY-MM-DD`. */
export function nextWorkday(): string {
  let dn = dayNumber(DEMO_NOW) + 1
  while (weekdayOf(dn) >= 5) dn++
  const p = dayParts(dn)
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`
}

export const todayValue = (hhmm: string) => `${DEMO_NOW.slice(0, 10)}T${hhmm}`

export interface DayPreset {
  key: 'SANG' | 'CHIEU' | 'CA_NGAY'
  label: string
  from: string
  to: string
}
export const DAY_PRESETS: { key: DayPreset['key']; label: string; from: string; to: string }[] = [
  { key: 'SANG', label: 'Sáng', from: '08:00', to: '12:00' },
  { key: 'CHIEU', label: 'Chiều', from: '13:00', to: '17:00' },
  { key: 'CA_NGAY', label: 'Cả ngày', from: '08:00', to: '17:00' },
]

/** Áp chip Sáng / Chiều / Cả ngày lên ngày bắt đầu hiện tại: giữ ngày, đổi giờ cả hai đầu. */
export function applyPreset(fromV: string, key: DayPreset['key']): { from: string; to: string } {
  const p = DAY_PRESETS.find((x) => x.key === key)!
  const day = (parseValue(fromV) ? fromV : `${nextWorkday()}T08:00`).slice(0, 10)
  return { from: `${day}T${p.from}`, to: `${day}T${p.to}` }
}

/** Mở rộng khoảng theo chip: giữ ngày đầu, ngày cuối; chiều → bắt đầu 13:00; sáng → kết thúc 12:00; cả ngày → 08:00 / 17:00. */
export function snapEnds(fromV: string, toV: string, which: 'from' | 'to', key: DayPreset['key']): string {
  const p = DAY_PRESETS.find((x) => x.key === key)!
  const src = which === 'from' ? fromV : toV
  const pv = parseValue(src)
  if (!pv) return src
  const time = which === 'from' ? p.from : p.to
  return buildValue({ ...pv, hh: +time.slice(0, 2), mm: +time.slice(3, 5) })
}

// ---- Vai trò, phạm vi, quyền ----

export type HrRole = 'staff' | 'manager' | 'leader'

const TGD_ID = 'P-26'
const CHU_TICH_ID = 'P-09'

/** Vai trò dùng chung với bộ đổi vai trò toàn app (R-134): xem `features/roles/roles.ts`. */
const HR_OF: Record<Role, HrRole> = { CHUYEN_VIEN: 'staff', TRUONG_PHONG: 'manager', PHO_TGD: 'leader', TONG_GIAM_DOC: 'leader', CHU_TICH: 'leader' }
export function roleOf(p: Person | undefined): HrRole {
  return HR_OF[roleOfPerson(p)]
}
export const roleOfId = (id: string): HrRole => roleOf(personById.get(id))

export const ROLE_LABELS: Record<HrRole, string> = { staff: 'Chuyên viên', manager: 'Trưởng phòng', leader: 'Lãnh đạo' }

/** R-142: chuyên viên → Trưởng phòng của đơn vị (không có thì PTGĐ phụ trách); Trưởng phòng → PTGĐ phụ trách; PTGĐ → Tổng Giám đốc; Tổng Giám đốc → Chủ tịch; Chủ tịch → Tổng Giám đốc (nhận để phối hợp). */
export function defaultApprover(senderId: string): string {
  const s = personById.get(senderId)
  if (!s) return 'P-02'
  const role = roleOf(s)
  if (role === 'staff') return people.find((p) => p.unitId === s.unitId && roleOf(p) === 'manager')?.id ?? 'P-02'
  if (role === 'manager') return 'P-02'
  const r = roleOfPerson(s)
  if (r === 'PHO_TGD') return TGD_ID
  if (r === 'TONG_GIAM_DOC') return CHU_TICH_ID
  return TGD_ID
}

export type Scope = 'mine' | 'approve' | 'unit' | 'all'
export const SCOPE_LABELS: Record<Scope, string> = { mine: 'Đơn của tôi', approve: 'Chờ tôi duyệt', unit: 'Phòng tôi', all: 'Tất cả' }
export const SCOPES_BY_ROLE: Record<HrRole, Scope[]> = {
  staff: ['mine'],
  manager: ['mine', 'approve', 'unit'],
  leader: ['mine', 'approve', 'all'],
}

export function inScope(r: LeaveRequest, scope: Scope, actorId: string): boolean {
  const actor = personById.get(actorId)
  // Nháp là riêng của người gửi.
  if (r.status === 'NHAP' && r.senderId !== actorId) return false
  switch (scope) {
    case 'mine':
      return r.senderId === actorId
    case 'approve':
      return r.approverId === actorId && r.status === 'CHO_DUYET'
    case 'unit':
      return personById.get(r.senderId)?.unitId === actor?.unitId
    case 'all':
      return true
  }
}

export const isApproverOf = (r: LeaveRequest, actorId: string) => r.status === 'CHO_DUYET' && r.approverId === actorId
export const canWithdraw = (r: LeaveRequest, actorId: string) => r.status === 'CHO_DUYET' && r.senderId === actorId
export const isMine = (r: LeaveRequest, actorId: string) => r.senderId === actorId

/** Mã đơn kế tiếp: lớn nhất hiện có + 1. */
export function nextLeaveCode(requests: LeaveRequest[]): string {
  const max = Math.max(0, ...requests.map((r) => Number(r.id.split('-')[2])))
  return `DT-2026-${String(max + 1).padStart(4, '0')}`
}

/** Tháng ghi công của đơn (theo ngày bắt đầu, vắng thì tháng mô phỏng). */
export const bookingMonth = (r: LeaveRequest): number => Number((r.from ?? DEMO_NOW).slice(5, 7))

// ---- R-144: nối đơn nghỉ với công việc ----

/** Đơn nghỉ (theo ngày) đã duyệt hoặc đã ghi công: người này vắng trong khoảng from–to. */
export const isLeaveAbsence = (r: LeaveRequest): boolean => isDayType(r.type) && (r.status === 'DA_DUYET' || r.status === 'DA_GHI_CONG') && !!r.from && !!r.to

/** Đơn nghỉ của một người phủ ngày `dn` (số ngày theo giờ VN). */
export function leaveOnDay(requests: LeaveRequest[], personId: string, dn: number): LeaveRequest | undefined {
  return requests.find((r) => r.senderId === personId && isLeaveAbsence(r) && dayNumber(r.from!) <= dn && dayNumber(r.to!) >= dn)
}

/** Các đơn nghỉ còn hiệu lực từ ngày `fromDn` trở đi, sớm trước. */
export function upcomingLeaves(requests: LeaveRequest[], personId: string, fromDn: number): LeaveRequest[] {
  return requests
    .filter((r) => r.senderId === personId && isLeaveAbsence(r) && dayNumber(r.to!) >= fromDn)
    .sort((a, b) => a.from!.localeCompare(b.from!))
}

/** Nhãn ở PeoplePicker: "Nghỉ 20–21/11, 24–25/11". */
export function leaveBadgeLabel(rs: LeaveRequest[]): string {
  return `Nghỉ ${rs.map((r) => leaveSpanLabel(r).replace('Nghỉ ', '')).join(', ')}`
}

/** Cảnh báo khi hạn việc rơi vào ngày nghỉ của người phụ trách; chọn vẫn được (R-144a). */
export function leaveDueWarning(requests: LeaveRequest[], personId: string, dueIso: string): string | null {
  if (!dueIso) return null
  const r = leaveOnDay(requests, personId, dayNumber(dueIso))
  return r ? `${personById.get(personId)?.name ?? personId} có đơn nghỉ ${leaveSpanLabel(r).replace('Nghỉ ', '')} (${r.id}): hạn việc rơi vào ngày nghỉ.` : null
}
