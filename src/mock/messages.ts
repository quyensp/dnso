import type { Message } from './types'

export const messages: Message[] = [
  { id: 'M-01', taskId: 'T-005', authorId: 'P-06', at: '2026-11-16T10:15:00+07:00', text: 'Em đã gửi bản nháp báo cáo, chị xem giúp em.' },
  { id: 'M-02', taskId: 'T-005', authorId: 'P-01', at: '2026-11-16T14:40:00+07:00', text: 'Phần 3 cần bổ sung số liệu theo vùng.' },
  { id: 'M-03', taskId: 'T-005', authorId: 'P-06', at: '2026-11-17T09:05:00+07:00', text: 'Em gửi ảnh chụp kết quả khảo sát gốc để đối chiếu.', docId: 'F-09' },
  { id: 'M-04', taskId: 'T-005', authorId: 'P-01', at: '2026-11-18T16:20:00+07:00', text: 'Đã nhận, bản cuối ổn. Chị nghiệm thu nhé.' },
  { id: 'M-05', taskId: 'T-007', authorId: 'P-02', at: '2026-11-13T08:30:00+07:00', text: 'Cần có số liệu này trước khi dựng bản demo.' },
  { id: 'M-06', taskId: 'T-007', authorId: 'P-01', at: '2026-11-14T11:00:00+07:00', text: 'Đang chờ nhóm Kỹ thuật chốt bản dựng RC1.' },
  { id: 'M-07', taskId: 'T-003', authorId: 'P-04', at: '2026-11-18T17:10:00+07:00', text: 'Bản dựng còn 2 lỗi mức cao, dự kiến xong ngày 24/11.' },
  { id: 'M-08', taskId: 'T-003', authorId: 'P-02', at: '2026-11-19T09:45:00+07:00', text: 'Ưu tiên xử lý lỗi thanh toán trước.' },
  { id: 'M-09', taskId: 'T-013', authorId: 'P-07', at: '2026-11-19T15:00:00+07:00', text: 'Đã hoàn thành đề cương, nhờ Phó Giám đốc duyệt.' },
  { id: 'M-10', taskId: 'T-008', authorId: 'P-05', at: '2026-11-17T13:25:00+07:00', text: 'Chờ có bản dựng ổn định để chụp màn hình hướng dẫn.' },
]
