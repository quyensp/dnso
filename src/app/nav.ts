import { BarChart3, CheckSquare, FileText, LayoutDashboard, MessageSquare, Users, type LucideIcon } from 'lucide-react'

export interface NavItem {
  key: string
  label: string
  /** Nhãn ngắn cho thanh điều hướng dưới (mobile). */
  short?: string
  to: string
  icon: LucideIcon
  /** Có trong thanh điều hướng dưới trên mobile (5 mục). */
  mobile: boolean
}

const placeholder = (key: string) => `/chua-co?muc=${key}`

export const NAV_ITEMS: NavItem[] = [
  // R-123: Tổng quan là mục đầu, không còn placeholder.
  { key: 'tong-quan', label: 'Tổng quan', to: '/tong-quan', icon: LayoutDashboard, mobile: true },
  { key: 'nhan-su', label: 'Nhân sự', to: placeholder('nhan-su'), icon: Users, mobile: true },
  { key: 'van-ban', label: 'Văn bản', to: placeholder('van-ban'), icon: FileText, mobile: true },
  { key: 'bao-cao', label: 'Báo cáo', to: placeholder('bao-cao'), icon: BarChart3, mobile: false },
  // R-116: tên phân hệ theo bảng nháp Ten_chuc_nang; địa chỉ giữ /giao-viec.
  { key: 'giao-viec', label: 'Quản lý công việc', short: 'Công việc', to: '/giao-viec', icon: CheckSquare, mobile: true },
  // R-113: mục ít dùng nhất (Báo cáo) nhường chỗ cho Nhắn tin trên thanh dưới mobile.
  { key: 'nhan-tin', label: 'Nhắn tin', to: '/nhan-tin', icon: MessageSquare, mobile: true },
]

/** R-115: lối vào con của phân hệ Quản lý công việc. */
export type TaskSubKey = 'danh-sach' | 'bang' | 'cho-duyet' | 'qua-han'

export const TASK_SUBS: { key: TaskSubKey; label: string; search: string; counted: boolean }[] = [
  { key: 'danh-sach', label: 'Danh sách công việc', search: '', counted: false },
  { key: 'bang', label: 'Bảng công việc', search: '?xem=bang', counted: false },
  { key: 'cho-duyet', label: 'Chờ tôi duyệt', search: '?loc=scope:approve', counted: true },
  { key: 'qua-han', label: 'Quá hạn', search: '?loc=flag:overdue', counted: true },
]

/** Lối vào con đang hoạt động theo URL hiện tại. */
/** Lịch và Gantt không có lối vào riêng (§0c: 4 lối vào con); chúng nằm ở nút đổi kiểu xem. */
export function activeTaskSub(search: string): TaskSubKey | null {
  const p = new URLSearchParams(search)
  if (p.get('xem') === 'lich' || p.get('xem') === 'gantt') return null
  if (p.get('xem') === 'bang') return 'bang'
  const loc = p.get('loc') ?? ''
  if (loc === 'scope:approve') return 'cho-duyet'
  if (loc === 'flag:overdue') return 'qua-han'
  return 'danh-sach'
}
