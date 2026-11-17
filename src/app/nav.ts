import { BarChart3, CheckSquare, FileText, Home, MessageSquare, Users, type LucideIcon } from 'lucide-react'

export interface NavItem {
  key: string
  label: string
  to: string
  icon: LucideIcon
  /** Có trong thanh điều hướng dưới trên mobile (5 mục). */
  mobile: boolean
}

const placeholder = (key: string) => `/chua-co?muc=${key}`

export const NAV_ITEMS: NavItem[] = [
  { key: 'trang-chu', label: 'Trang chủ', to: placeholder('trang-chu'), icon: Home, mobile: true },
  { key: 'nhan-su', label: 'Nhân sự', to: placeholder('nhan-su'), icon: Users, mobile: true },
  { key: 'van-ban', label: 'Văn bản', to: placeholder('van-ban'), icon: FileText, mobile: true },
  { key: 'bao-cao', label: 'Báo cáo', to: placeholder('bao-cao'), icon: BarChart3, mobile: true },
  { key: 'giao-viec', label: 'Giao việc', to: '/giao-viec', icon: CheckSquare, mobile: true },
  { key: 'nhan-tin', label: 'Nhắn tin', to: placeholder('nhan-tin'), icon: MessageSquare, mobile: false },
]
