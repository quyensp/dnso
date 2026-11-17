import { calcAmount } from '../features/hr/leaveRules'
import { DEMO_NOW } from './demoToday'
import { personById } from './directory'
import { baselineTasks } from './tasks'

/** R-140…R-145: đơn từ nhân sự (nghỉ phép, đi muộn, làm thêm, đề nghị). Mock, không có máy chủ. */
export type LeaveType = 'NGHI_PHEP_NAM' | 'NGHI_OM' | 'NGHI_VIEC_RIENG' | 'DI_MUON_VE_SOM' | 'LAM_THEM_GIO' | 'DE_NGHI'
export type LeaveStatus = 'NHAP' | 'CHO_DUYET' | 'DA_DUYET' | 'TU_CHOI' | 'DA_HUY' | 'DA_GHI_CONG'
export type ProposalGroup = 'MUA_SAM' | 'TAM_UNG' | 'PHONG_HOP_THIET_BI' | 'Y_TUONG' | 'KHAC'

export interface LeaveFile {
  name: string
  sizeKb: number
  kind: string
  /** R-149: tệp thật đã tải lên. */
  fileKey?: string
  /** R-150: tên gốc lúc tải lên. */
  originalName?: string
}

export interface LeaveRequest {
  /** Mã đơn dạng DT-2026-0001, cũng là khoá hội thoại của đơn. */
  id: string
  type: LeaveType
  senderId: string
  approverId: string
  status: LeaveStatus
  /** ISO +07:00; vắng với Đề nghị. */
  from?: string
  to?: string
  /** Số ngày (nghỉ) hoặc số giờ (đi muộn, làm thêm); 0 với Đề nghị. */
  amount: number
  reason: string
  group?: ProposalGroup
  /** Số tiền (đồng), chỉ Mua sắm và Tạm ứng. */
  money?: number
  files: LeaveFile[]
  handoverId?: string
  taskId?: string
  /** Ghi chú khi từ chối. */
  decisionNote?: string
  createdAt: string
  decidedAt?: string
}

/** Số ngày phép năm còn lại trước khi trừ các đơn đang giữ chỗ; mặc định 12. */
export const annualLeaveBase: Record<string, number> = { 'P-01': 10 }
export const DEFAULT_ANNUAL_LEAVE = 12

const at = (md: string, hhmm: string) => `2026-${md}T${hhmm}:00+07:00`
const v = (iso: string) => iso.slice(0, 16)

function leave(
  n: number,
  type: LeaveType,
  senderId: string,
  approverId: string,
  status: LeaveStatus,
  from: string,
  to: string,
  reason: string,
  extra: Partial<LeaveRequest> = {},
): LeaveRequest {
  return {
    id: `DT-2026-${String(n).padStart(4, '0')}`,
    type,
    senderId,
    approverId,
    status,
    from,
    to,
    amount: calcAmount(type, v(from), v(to)),
    reason,
    files: [],
    createdAt: DEMO_NOW,
    ...extra,
  }
}

export const baselineLeaveRequests: LeaveRequest[] = [
  // Chuyên viên P-05 nghỉ 20–21/11 (trùng ngày mô phỏng), đã duyệt, có người nhận bàn giao.
  leave(1, 'NGHI_PHEP_NAM', 'P-05', 'P-01', 'DA_DUYET', at('11-20', '08:00'), at('11-21', '17:00'), 'Việc gia đình ở quê.', {
    handoverId: 'P-08',
    taskId: 'T-001',
    createdAt: at('11-17', '15:10'),
    decidedAt: at('11-17', '16:30'),
  }),
  // P-01 (Trưởng phòng): đơn của chính mình chờ PTGĐ duyệt (còn phép 10 − 2 = 8 ngày).
  leave(2, 'NGHI_PHEP_NAM', 'P-01', 'P-02', 'CHO_DUYET', at('11-26', '08:00'), at('11-27', '17:00'), 'Nghỉ phép năm, đã bàn giao đầu mối cho Chuyên viên Nguyễn Ngọc Thành.', { createdAt: at('11-19', '10:00') }),
  leave(3, 'NGHI_OM', 'P-08', 'P-01', 'DA_GHI_CONG', at('11-18', '08:00'), at('11-18', '17:00'), 'Sốt, có giấy khám bệnh.', {
    files: [{ name: 'Giay_kham_benh_18_11.pdf', sizeKb: 412, kind: 'PDF' }],
    createdAt: at('11-18', '07:40'),
    decidedAt: at('11-18', '08:15'),
  }),
  // Hai đơn chờ P-01 duyệt.
  leave(4, 'NGHI_PHEP_NAM', 'P-11', 'P-01', 'CHO_DUYET', at('11-23', '08:00'), at('11-25', '17:00'), 'Đưa gia đình đi khám sức khoẻ định kỳ.', { createdAt: at('11-19', '14:20') }),
  leave(5, 'DI_MUON_VE_SOM', 'P-15', 'P-01', 'DA_GHI_CONG', at('11-19', '08:00'), at('11-19', '09:30'), 'Đưa con đi khám.', { createdAt: at('11-18', '17:30'), decidedAt: at('11-18', '18:00') }),
  leave(6, 'LAM_THEM_GIO', 'P-18', 'P-01', 'CHO_DUYET', at('11-21', '08:00'), at('11-21', '12:00'), 'Hoàn thiện tài liệu khoá đào tạo trước hạn nộp.', { createdAt: at('11-20', '08:05') }),
  leave(7, 'NGHI_VIEC_RIENG', 'P-04', 'P-02', 'CHO_DUYET', at('11-24', '13:00'), at('11-24', '17:00'), 'Giải quyết thủ tục hành chính cá nhân.', { createdAt: at('11-20', '08:30') }),
  leave(8, 'NGHI_PHEP_NAM', 'P-06', 'P-02', 'TU_CHOI', at('11-16', '08:00'), at('11-17', '17:00'), 'Nghỉ cùng gia đình.', {
    decisionNote: 'Trùng đợt nghiệm thu dự án, đề nghị dời sang tuần sau.',
    createdAt: at('11-13', '09:00'),
    decidedAt: at('11-13', '11:00'),
  }),
  leave(9, 'NGHI_PHEP_NAM', 'P-12', 'P-02', 'DA_HUY', at('11-30', '08:00'), at('12-01', '17:00'), 'Du lịch cuối tháng (người gửi đã thu hồi).', { createdAt: at('11-16', '09:00') }),
  {
    id: 'DT-2026-0010',
    type: 'DE_NGHI',
    senderId: 'P-07',
    approverId: 'P-02',
    status: 'DA_DUYET',
    amount: 0,
    group: 'MUA_SAM',
    money: 12800000,
    reason: 'Mua 04 màn hình 24 inch cho phòng họp nhỏ, thay thiết bị đã hỏng.',
    files: [{ name: 'Bao_gia_man_hinh_T11.pdf', sizeKb: 268, kind: 'PDF' }],
    createdAt: at('11-17', '09:30'),
    decidedAt: at('11-18', '10:00'),
  },
  {
    id: 'DT-2026-0011',
    type: 'DE_NGHI',
    senderId: 'P-16',
    approverId: 'P-02',
    status: 'CHO_DUYET',
    amount: 0,
    group: 'Y_TUONG',
    reason: 'Tạo một trang cập nhật tiến độ chung hằng tuần để các phòng khỏi hỏi nhau qua tin nhắn.',
    files: [],
    createdAt: at('11-19', '16:45'),
  },
  // Tầng lãnh đạo: PTGĐ Điều hành xin nghỉ → Tổng Giám đốc duyệt; Tổng Giám đốc gửi đề nghị → Chủ tịch duyệt.
  leave(13, 'NGHI_PHEP_NAM', 'P-03', 'P-26', 'CHO_DUYET', at('11-27', '08:00'), at('11-27', '17:00'), 'Nghỉ phép năm, đã giao Phó Tổng Giám đốc Phan Thái Trung điều hành thay trong ngày.', { createdAt: at('11-19', '09:15') }),
  {
    id: 'DT-2026-0014',
    type: 'DE_NGHI',
    senderId: 'P-26',
    approverId: 'P-09',
    status: 'CHO_DUYET',
    amount: 0,
    group: 'MUA_SAM',
    money: 186000000,
    reason: 'Đầu tư bộ thiết bị phòng lab trải nghiệm chuyển đổi số cho doanh nghiệp, theo kế hoạch quý IV.',
    files: [{ name: 'To_trinh_thiet_bi_lab_Q4.pdf', sizeKb: 534, kind: 'PDF' }],
    createdAt: at('11-19', '11:00'),
  },
  // Nháp của P-05 (chưa gửi).
  leave(12, 'NGHI_PHEP_NAM', 'P-05', 'P-01', 'NHAP', at('12-04', '08:00'), at('12-04', '17:00'), 'Nghỉ phép năm đầu tháng 12.', { createdAt: at('11-20', '08:50') }),
]

/** Số ngày phép năm còn lại của một người: gốc trừ các đơn nghỉ phép năm đang giữ chỗ (Chờ duyệt, Đã duyệt, Đã ghi công). */
export function leaveRemaining(requests: LeaveRequest[], personId: string): number {
  const held = requests
    .filter((r) => r.senderId === personId && r.type === 'NGHI_PHEP_NAM' && (r.status === 'CHO_DUYET' || r.status === 'DA_DUYET' || r.status === 'DA_GHI_CONG'))
    .reduce((s, r) => s + r.amount, 0)
  return (annualLeaveBase[personId] ?? DEFAULT_ANNUAL_LEAVE) - held
}

/** Bất biến riêng của đơn từ (R-145). Trả về danh sách vi phạm, rỗng là sạch. */
export function validateLeaveFixtures(): string[] {
  const errors: string[] = []
  const fail = (msg: string) => errors.push(`INV-16: ${msg}`)
  const rs = baselineLeaveRequests
  const ids = rs.map((r) => r.id)
  if (new Set(ids).size !== ids.length) fail('mã đơn trùng')
  for (const r of rs) {
    if (!/^DT-2026-\d{4}$/.test(r.id)) fail(`${r.id} sai dạng mã`)
    if (!personById.has(r.senderId) || !personById.has(r.approverId)) fail(`${r.id} trỏ người không có`)
    if (r.handoverId && !personById.has(r.handoverId)) fail(`${r.id}.handoverId`)
    if (r.taskId && !baselineTasks.some((t) => t.id === r.taskId)) fail(`${r.id}.taskId`)
    if (r.status === 'CHO_DUYET' && !r.approverId) fail(`${r.id} chờ duyệt mà không có người duyệt`)
    if (r.approverId === r.senderId) fail(`${r.id} người gửi tự duyệt`)
    if (r.type === 'DE_NGHI') {
      if (!r.group) fail(`${r.id} đề nghị thiếu nhóm`)
      if ((r.group === 'MUA_SAM' || r.group === 'TAM_UNG') && !(r.money && r.money > 0)) fail(`${r.id} thiếu số tiền`)
      if (r.status === 'DA_GHI_CONG') fail(`${r.id} đề nghị không có ghi công`)
    } else {
      if (!r.from || !r.to || !(r.from < r.to)) fail(`${r.id} khoảng thời gian không hợp lệ`)
      else if (calcAmount(r.type, v(r.from), v(r.to)) !== r.amount) fail(`${r.id} số ngày/giờ không khớp (bỏ T7, CN)`)
      if (!(r.amount > 0)) fail(`${r.id} số ngày/giờ phải > 0`)
    }
    if (r.status === 'TU_CHOI' && !r.decisionNote?.trim()) fail(`${r.id} từ chối phải có ghi chú`)
  }
  for (const p of new Set(rs.map((r) => r.senderId))) if (leaveRemaining(rs, p) < 0) fail(`${p} âm ngày phép`)
  const waitP01 = rs.filter((r) => r.approverId === 'P-01' && r.status === 'CHO_DUYET').length
  if (waitP01 !== 2) fail(`P-01 phải có đúng 2 đơn chờ mình duyệt (hiện ${waitP01})`)
  if (!rs.some((r) => r.senderId === 'P-01' && r.status === 'CHO_DUYET' && r.approverId === 'P-02')) fail('P-01 thiếu đơn của mình chờ PTGĐ')
  if (!rs.some((r) => r.type === 'NGHI_PHEP_NAM' && r.status === 'DA_DUYET' && r.from?.startsWith('2026-11-20') && r.to?.startsWith('2026-11-21'))) fail('thiếu đơn nghỉ Đã duyệt 20–21/11')
  if (rs.filter((r) => r.type === 'DE_NGHI').length < 2 || !rs.some((r) => r.group === 'MUA_SAM' && r.money) || !rs.some((r) => r.group === 'Y_TUONG')) fail('thiếu 2 đề nghị (Mua sắm có tiền, Ý tưởng)')
  // R-145: người nghỉ đã duyệt đang là owner một việc đang mở có hạn trong ngày nghỉ (ngày làm việc, không phải T7/CN)
  const overlap = rs.some(
    (r) =>
      r.type === 'NGHI_PHEP_NAM' &&
      (r.status === 'DA_DUYET' || r.status === 'DA_GHI_CONG') &&
      baselineTasks.some((t) => {
        const d = t.due.slice(0, 10)
        const dow = new Date(`${d}T00:00:00Z`).getUTCDay()
        return t.ownerId === r.senderId && t.status !== 'HOAN_THANH' && t.status !== 'DA_HUY' && d >= r.from!.slice(0, 10) && d <= r.to!.slice(0, 10) && dow !== 0 && dow !== 6
      }),
  )
  if (!overlap) fail('thiếu ca trùng: người nghỉ đã duyệt là owner một việc đang mở có hạn vào ngày làm việc trong ngày nghỉ')
  for (const s of ['NHAP', 'CHO_DUYET', 'DA_DUYET', 'TU_CHOI', 'DA_HUY', 'DA_GHI_CONG'] as const) if (!rs.some((r) => r.status === s)) fail(`thiếu trạng thái ${s}`)
  return errors
}
