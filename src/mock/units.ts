import type { Unit } from './types'

/**
 * R-130: danh mục đơn vị TẠM (mã chuẩn đề xuất, nháp). Human sẽ chuẩn hoá danh sách phòng ban.
 * Mọi chỗ khác chỉ trỏ bằng mã (id = code); lần chuẩn hoá chỉ cần thay file này.
 */
export const units: Unit[] = [
  { id: 'HDQT', code: 'HDQT', name: 'Hội đồng quản trị' },
  { id: 'BKS', code: 'BKS', name: 'Ban Kiểm soát' },
  { id: 'BTGD', code: 'BTGD', name: 'Ban Tổng Giám đốc' },
  { id: 'HCTH', code: 'HCTH', name: 'Phòng Hành chính Tổng hợp' },
  { id: 'CN_CDS', code: 'CN_CDS', name: 'Phòng Công nghệ và Chuyển đổi số' },
  { id: 'NCPT_DMST', code: 'NCPT_DMST', name: 'Phòng Nghiên cứu, Phát triển và Đổi mới sáng tạo' },
  { id: 'DVKD', code: 'DVKD', name: 'Phòng Dịch vụ và Kinh doanh' },
  { id: 'TT_PCVM', code: 'TT_PCVM', name: 'Trung tâm Phần cứng, điện tử và vi mạch bán dẫn' },
]
