import { BarChart3, CheckSquare, FileText, FolderOpen, LayoutDashboard, MessageSquare, Users, type LucideIcon } from 'lucide-react'

export interface NavItem {
  key: string
  label: string
  /** Nhãn ngắn cho thanh điều hướng dưới (mobile). */
  short?: string
  to: string
  icon: LucideIcon
  /** Có trong thanh điều hướng dưới trên mobile (5 mục). */
  mobile: boolean
  /** Lối vào con hiện dưới mục trên sidebar (R-140). */
  subs?: { label: string; to: string }[]
}

const placeholder = (key: string) => `/chua-co?muc=${key}`

export const NAV_ITEMS: NavItem[] = [
  // R-123: Tổng quan là mục đầu, không còn placeholder.
  { key: 'tong-quan', label: 'Tổng quan', to: '/tong-quan', icon: LayoutDashboard, mobile: true },
  { key: 'nhan-su', label: 'Nhân sự', to: '/don-tu', icon: Users, mobile: true, subs: [{ label: 'Đơn từ nhân sự', to: '/don-tu' }] },
  { key: 'van-ban', label: 'Văn bản', to: placeholder('van-ban'), icon: FileText, mobile: true },
  { key: 'bao-cao', label: 'Báo cáo', to: placeholder('bao-cao'), icon: BarChart3, mobile: false },
  // R-116: tên phân hệ theo bảng nháp Ten_chuc_nang; địa chỉ giữ /giao-viec.
  { key: 'giao-viec', label: 'Quản lý công việc', short: 'Công việc', to: '/giao-viec', icon: CheckSquare, mobile: true },
  // YK-075
  { key: 'tai-lieu', label: 'Tài liệu', to: '/tai-lieu', icon: FolderOpen, mobile: false },
  // R-113: mục ít dùng nhất (Báo cáo) nhường chỗ cho Nhắn tin trên thanh dưới mobile.
  { key: 'nhan-tin', label: 'Nhắn tin', to: '/nhan-tin', icon: MessageSquare, mobile: true },
]

/** R-115: lối vào con của phân hệ Quản lý công việc. */
export type TaskSubKey = 'danh-sach' | 'bang' | 'lich' | 'gantt' | 'cho-duyet' | 'qua-han' | 'phong-toi'

export const TASK_SUBS: { key: TaskSubKey; label: string; search: string; counted: boolean }[] = [
  { key: 'danh-sach', label: 'Danh sách công việc', search: '', counted: false },
  { key: 'bang', label: 'Bảng công việc', search: '?xem=bang', counted: false },
  { key: 'lich', label: 'Lịch công việc', search: '?xem=lich', counted: false },
  { key: 'gantt', label: 'Sơ đồ Gantt', search: '?xem=gantt', counted: false },
  { key: 'cho-duyet', label: 'Chờ tôi duyệt', search: '?loc=scope:approve', counted: true },
  { key: 'qua-han', label: 'Quá hạn', search: '?loc=flag:overdue', counted: true },
]

/** R-136: Trưởng phòng thấy "Phòng tôi" thay cho "Quá hạn" (vẫn 6 lối vào). */
export const subsForRole = (role: string) =>
  role === 'TRUONG_PHONG' ? TASK_SUBS.map((s) => (s.key === 'qua-han' ? { key: 'phong-toi' as const, label: 'Phòng tôi', search: '?loc=scope:unit', counted: true } : s)) : role === 'CHUYEN_VIEN' ? TASK_SUBS.map((s) => (s.key === 'qua-han' ? { ...s, search: '?loc=scope:own,flag:overdue' } : s)) : TASK_SUBS

/** Lối vào con đang hoạt động theo URL hiện tại. */
export function activeTaskSub(search: string): TaskSubKey | null {
  const p = new URLSearchParams(search)
  if (p.get('xem') === 'lich') return 'lich'
  if (p.get('xem') === 'gantt') return 'gantt'
  if (p.get('xem') === 'bang') return 'bang'
  const loc = p.get('loc') ?? ''
  if (loc === 'scope:approve') return 'cho-duyet'
  if (loc === 'flag:overdue' || loc === 'scope:own,flag:overdue') return 'qua-han'
  if (loc === 'scope:unit') return 'phong-toi'
  return 'danh-sach'
}
