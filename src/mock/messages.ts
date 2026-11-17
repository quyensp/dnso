import type { Message } from './types'

const msg = (m: Omit<Message, 'mentionIds' | 'ackIds'> & Partial<Pick<Message, 'mentionIds' | 'ackIds'>>): Message => ({
  mentionIds: [],
  ackIds: [],
  ...m,
})

export const baselineMessages: Message[] = [
  msg({ id: 'M-01', taskId: 'T-005', authorId: 'P-06', at: '2026-11-16T10:15:00+07:00', text: 'Bản nháp báo cáo đã gửi, nhờ Lê Khắc Quyền xem giúp.' }),
  msg({ id: 'M-02', taskId: 'T-005', authorId: 'P-01', at: '2026-11-16T14:40:00+07:00', text: 'Phần 3 cần bổ sung số liệu theo vùng.' }),
  msg({ id: 'M-03', taskId: 'T-005', authorId: 'P-06', at: '2026-11-17T09:05:00+07:00', text: 'Gửi ảnh chụp kết quả khảo sát gốc để đối chiếu.', docId: 'F-09' }),
  msg({ id: 'M-04', taskId: 'T-005', authorId: 'P-01', at: '2026-11-18T16:20:00+07:00', text: 'Đã nhận, bản cuối ổn, sẽ nghiệm thu.' }),
  msg({ id: 'M-05', taskId: 'T-007', authorId: 'P-02', at: '2026-11-13T08:30:00+07:00', text: 'Cần có bảng tổng hợp này trước phiên xét chọn hồ sơ.' }),
  msg({ id: 'M-06', taskId: 'T-007', authorId: 'P-01', at: '2026-11-14T11:00:00+07:00', text: 'Đang chờ nhóm công nghệ chốt cổng đăng ký bản RC1.', replyToId: 'M-05' }),
  msg({ id: 'M-07', taskId: 'T-003', authorId: 'P-04', at: '2026-11-18T17:10:00+07:00', text: 'Bản thử còn 2 lỗi mức cao, dự kiến xong ngày 24/11.' }),
  msg({ id: 'M-08', taskId: 'T-003', authorId: 'P-02', at: '2026-11-19T09:45:00+07:00', text: 'Ưu tiên xử lý lỗi gửi hồ sơ trước.' }),
  msg({ id: 'M-09', taskId: 'T-013', authorId: 'P-07', at: '2026-11-19T15:00:00+07:00', text: 'Đã hoàn thành đề cương, nhờ Lê Duy Thành duyệt.' }),
  msg({ id: 'M-10', taskId: 'T-008', authorId: 'P-05', at: '2026-11-17T13:25:00+07:00', text: 'Chờ có bản thử ổn định để chụp màn hình hướng dẫn.' }),
  msg({ id: 'M-11', taskId: 'T-007', authorId: 'P-04', at: '2026-11-17T16:10:00+07:00', text: '@Lê Khắc Quyền nhóm công nghệ dự kiến chốt RC1 trước 24/11, hồ sơ sẽ đủ sau đó.', mentionIds: ['P-01'] }),
  msg({ id: 'M-12', taskId: 'T-007', authorId: 'P-05', at: '2026-11-18T09:20:00+07:00', text: 'Đã đối chiếu xong thành phần hồ sơ đợt 2.', ackIds: ['P-01', 'P-02'] }),
  msg({ id: 'M-13', taskId: 'T-007', authorId: 'P-02', at: '2026-11-19T10:05:00+07:00', text: 'Giữ hạn 25/11, có vướng thì báo sớm.' }),
  msg({ id: 'M-14', taskId: 'T-004', authorId: 'P-01', at: '2026-11-19T17:30:00+07:00', text: '@Đinh Đức Vũ rà lại danh sách khách mời trước khi chốt mốc, Nguyễn Ngọc Thành đang chờ để gửi thư mời.', mentionIds: ['P-05'] }),
]
