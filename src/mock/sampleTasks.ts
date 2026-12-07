import type { Task } from './types'

const base = { description: '', expectedOutput: '', checklist: [], outputAcceptance: 'CHUA' as const, followerIds: [], viewedBy: [] }
const at = (d: string, h = '17:00') => `2026-11-${d}T${h}:00+07:00`

/** YK-087: việc hư cấu để Tổng quan của Chủ tịch, Tổng Giám đốc, Chuyên viên có nội dung. Tách khỏi baseline. */
export const sampleTasks: Task[] = [
  { ...base, id: 'T-101', name: 'Kế hoạch hoạt động năm 2027', ownerId: 'P-26', assignerId: 'P-09', approverId: 'P-09', status: 'DANG_LAM', priority: 'CAO', due: at('27'), startDate: at('16', '09:00') },
  { ...base, id: 'T-102', name: 'Phương án hợp tác với doanh nghiệp công nghệ', ownerId: 'P-02', assignerId: 'P-09', approverId: 'P-09', status: 'DANG_LAM', priority: 'CAO', due: at('18'), startDate: at('09', '09:00') },
  { ...base, id: 'T-103', name: 'Dự toán ngân sách quý I năm 2027', ownerId: 'P-10', assignerId: 'P-26', approverId: 'P-26', status: 'CHO_DUYET', priority: 'CAO', due: at('23'), startDate: at('12', '09:00') },
  { ...base, id: 'T-104', name: 'Rà soát tiến độ quý IV của các phòng', ownerId: 'P-03', assignerId: 'P-26', approverId: 'P-26', status: 'DANG_LAM', priority: 'BINH_THUONG', due: at('24'), startDate: at('17', '09:00') },
  { ...base, id: 'T-105', name: 'Lập danh sách doanh nghiệp tham gia hội thảo', ownerId: 'P-05', assignerId: 'P-01', approverId: 'P-01', status: 'MOI', priority: 'BINH_THUONG', due: at('26'), startDate: at('20', '08:00') },
  { ...base, id: 'T-106', name: 'Bản tin chuyển đổi số tháng 11', ownerId: 'P-05', assignerId: 'P-01', approverId: 'P-01', status: 'DANG_LAM', priority: 'BINH_THUONG', due: at('24'), startDate: at('16', '09:00'), returned: { by: 'P-01', at: at('19', '16:00'), note: 'Rút còn một trang, thêm số liệu tháng 10.' } },
]
