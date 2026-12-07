import type { Acceptance, DepType, DocRole, Priority, StatusCode } from '../../mock/types'

export const STATUS_ORDER: StatusCode[] = ['MOI', 'DANG_LAM', 'CHO_DUYET', 'HOAN_THANH', 'DA_HUY']

export const STATUS_LABELS: Record<StatusCode, string> = {
  MOI: 'Mới',
  DANG_LAM: 'Đang làm',
  CHO_DUYET: 'Chờ duyệt',
  HOAN_THANH: 'Hoàn thành',
  DA_HUY: 'Đã huỷ',
}

export const STATUS_TONE: Record<StatusCode, string> = {
  MOI: 'bg-slate-100 text-slate-700',
  DANG_LAM: 'bg-blue-100 text-blue-800',
  CHO_DUYET: 'bg-amber-100 text-amber-800',
  HOAN_THANH: 'bg-emerald-100 text-emerald-800',
  DA_HUY: 'bg-slate-200 text-slate-500 line-through',
}

export const PRIORITY_ORDER: Priority[] = ['THAP', 'BINH_THUONG', 'CAO', 'KHAN']

export const PRIORITY_LABELS: Record<Priority, string> = {
  THAP: 'Thấp',
  BINH_THUONG: 'Bình thường',
  CAO: 'Cao',
  KHAN: 'Khẩn',
}

export const PRIORITY_TONE: Record<Priority, string> = {
  THAP: 'bg-slate-100 text-slate-600',
  BINH_THUONG: 'bg-sky-100 text-sky-800',
  CAO: 'bg-orange-100 text-orange-800',
  KHAN: 'bg-red-100 text-red-800',
}

export const DEP_ORDER: DepType[] = ['MOC', 'CHAN_CUNG', 'SONG_SONG', 'HAU_KIEM']

export const DEP_LABELS: Record<DepType, string> = {
  CHAN_CUNG: 'Chặn cứng',
  MOC: 'Mốc trung gian',
  SONG_SONG: 'Song song',
  HAU_KIEM: 'Hậu kiểm',
}

export const DEP_MEANING: Record<DepType, string> = {
  CHAN_CUNG: 'B chỉ bắt đầu khi A xong',
  MOC: 'B bắt đầu khi A đạt một mốc',
  SONG_SONG: 'A và B chạy cùng lúc, cần phối hợp',
  HAU_KIEM: 'B chạy trước, A kiểm lại sau',
}

/** YK-076: bốn nhóm tài liệu; Tham khảo gộp vào Đầu vào. */
export const ROLE_ORDER: DocRole[] = ['DAU_VAO', 'DANG_LAM', 'KET_QUA', 'CHUA_PHAN_LOAI']

export const ROLE_LABELS: Record<DocRole, string> = {
  DAU_VAO: 'Đầu vào',
  DANG_LAM: 'Đang làm',
  KET_QUA: 'Kết quả',
  THAM_KHAO: 'Đầu vào',
  CHUA_PHAN_LOAI: 'Từ trao đổi',
}

export const ACCEPTANCE_LABELS: Record<Acceptance, string> = {
  CHUA: 'Chưa nghiệm thu',
  DAT: 'Đạt',
  KHONG_DAT: 'Không đạt',
}

export const DISABLED_TIP = 'Chưa có trong bản demo'

/** Màu thanh/thẻ theo trạng thái (Lịch, Gantt). */
export const BAR_TONE: Record<StatusCode, string> = {
  MOI: 'bg-slate-200 text-slate-800',
  DANG_LAM: 'bg-blue-200 text-blue-900',
  CHO_DUYET: 'bg-amber-200 text-amber-900',
  HOAN_THANH: 'bg-emerald-200 text-emerald-900',
  DA_HUY: 'bg-slate-100 text-slate-500 line-through',
}
