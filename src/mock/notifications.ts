import type { NotificationItem } from './types'

/**
 * R-114: thông báo "Khác" (cập nhật trạng thái). Thông báo cần xử lý (nhắc tên, chờ duyệt, quá hạn)
 * và tin mới trong việc theo dõi sinh từ dữ liệu demo bằng selector, không lưu ở đây.
 */
export const baselineNotifications: NotificationItem[] = [
  { id: 'N-01', kind: 'TRANG_THAI', taskId: 'T-003', actorId: 'P-04', text: 'chuyển T-003 sang Đang làm', at: '2026-11-17T09:30:00+07:00', urgent: false },
  { id: 'N-02', kind: 'TRANG_THAI', taskId: 'T-003', actorId: 'P-02', text: 'đổi hạn T-003 thành 24/11', at: '2026-11-18T11:00:00+07:00', urgent: false },
  { id: 'N-03', kind: 'TRANG_THAI', taskId: 'T-001', actorId: 'P-05', text: 'cập nhật checklist T-001', at: '2026-11-19T14:00:00+07:00', urgent: false },
]
