import type { Conversation, Message } from './types'

/** R-113: 10 hội thoại (6 nhóm, 4 tin riêng), 1 nhóm ghim, 2 tin riêng có tin mới hơn mọi nhóm. */
export const baselineConversations: Conversation[] = [
  { id: 'C-01', kind: 'NHOM', name: 'Nhóm Ươm tạo 2026', memberIds: ['P-01', 'P-02', 'P-04', 'P-05', 'P-06'], pinned: true, unread: 2 },
  { id: 'C-02', kind: 'NHOM', name: 'Nhóm nghiên cứu ĐMST', memberIds: ['P-01', 'P-05'], pinned: false, unread: 0 },
  { id: 'C-03', kind: 'NHOM', name: 'Hội thảo ĐMST quý IV', memberIds: ['P-01', 'P-05', 'P-07', 'P-08'], pinned: false, unread: 3 },
  { id: 'C-04', kind: 'NHOM', name: 'Công nghệ · cổng RC1', memberIds: ['P-01', 'P-04', 'P-06'], pinned: false, unread: 0 },
  { id: 'C-05', kind: 'NHOM', name: 'Lãnh đạo Trung tâm', memberIds: ['P-01', 'P-02', 'P-03', 'P-09', 'P-26'], pinned: false, unread: 0 },
  { id: 'C-06', kind: 'NHOM', name: 'Hành chính sự kiện', memberIds: ['P-01', 'P-07', 'P-08'], pinned: false, unread: 0 },
  { id: 'C-07', kind: 'RIENG', name: 'Nguyễn Duy Văn', memberIds: ['P-01', 'P-04'], pinned: false, unread: 1 },
  { id: 'C-08', kind: 'RIENG', name: 'Phan Thái Trung', memberIds: ['P-01', 'P-02'], pinned: false, unread: 1 },
  { id: 'C-09', kind: 'RIENG', name: 'Đinh Đức Vũ', memberIds: ['P-01', 'P-05'], pinned: false, unread: 0 },
  { id: 'C-10', kind: 'RIENG', name: 'Ninh Thị Hường', memberIds: ['P-01', 'P-07'], pinned: false, unread: 0 },
]

const cm = (id: string, convId: string, authorId: string, at: string, text: string, mentionIds: string[] = []): Message => ({
  id,
  convId,
  authorId,
  at,
  text,
  mentionIds,
  ackIds: [],
})

export const baselineConvMessages: Message[] = [
  cm('CM-01', 'C-01', 'P-02', '2026-11-18T09:00:00+07:00', 'Nhắc cả nhóm: kế hoạch tổng thể cần chốt trước 30/11.'),
  cm('CM-02', 'C-01', 'P-05', '2026-11-18T09:20:00+07:00', 'Đang lập bảng mốc, chiều nay gửi cả nhóm.'),
  cm('CM-03', 'C-01', 'P-06', '2026-11-19T16:30:00+07:00', '@Lê Khắc Quyền nhờ xem giúp phần kinh phí sơ bộ.', ['P-01']),
  cm('CM-04', 'C-02', 'P-05', '2026-11-17T14:00:00+07:00', 'Báo cáo tuần đã gửi, nhờ xem giúp.'),
  cm('CM-05', 'C-02', 'P-01', '2026-11-17T14:10:00+07:00', 'Đã nhận báo cáo tuần.'),
  cm('CM-06', 'C-03', 'P-07', '2026-11-19T10:00:00+07:00', 'Danh sách khách mời đã có 42 người.'),
  cm('CM-07', 'C-03', 'P-08', '2026-11-19T10:15:00+07:00', 'Địa điểm họp đã đặt xong phòng lớn.'),
  cm('CM-08', 'C-03', 'P-05', '2026-11-19T11:00:00+07:00', 'Cần thêm người đón khách ngày 3/12.'),
  cm('CM-09', 'C-04', 'P-04', '2026-11-18T17:10:00+07:00', 'Cổng RC1 còn 2 lỗi mức cao, dự kiến 24/11.'),
  cm('CM-10', 'C-04', 'P-06', '2026-11-18T17:25:00+07:00', 'Đang xử lý lỗi gửi hồ sơ.'),
  cm('CM-11', 'C-05', 'P-02', '2026-11-16T08:30:00+07:00', 'Họp lãnh đạo thứ Hai tuần sau lúc 9 giờ.'),
  cm('CM-12', 'C-05', 'P-03', '2026-11-16T08:40:00+07:00', 'Xác nhận tham dự.'),
  cm('CM-13', 'C-06', 'P-07', '2026-11-15T15:00:00+07:00', 'Thông cáo báo chí đã gửi duyệt.'),
  cm('CM-14', 'C-06', 'P-08', '2026-11-15T15:30:00+07:00', 'Mẫu thư mời đã chỉnh xong.'),
  cm('CM-15', 'C-07', 'P-04', '2026-11-20T08:20:00+07:00', 'Số liệu hỗ trợ bên công nghệ đã có, sẽ gửi ngay.'),
  cm('CM-16', 'C-07', 'P-01', '2026-11-20T08:35:00+07:00', 'Cảm ơn, nhờ gửi vào việc T-007.'),
  cm('CM-17', 'C-07', 'P-04', '2026-11-20T08:50:00+07:00', 'Sẽ đính kèm trong chiều nay.'),
  cm('CM-18', 'C-08', 'P-02', '2026-11-20T08:05:00+07:00', 'Cuối tuần nhớ chốt bảng tổng hợp hồ sơ.'),
  cm('CM-19', 'C-09', 'P-05', '2026-11-19T13:00:00+07:00', 'Xin nghỉ phép ngày 27/11.'),
  cm('CM-20', 'C-09', 'P-01', '2026-11-19T13:20:00+07:00', 'Đồng ý, nhớ bàn giao việc trước khi nghỉ.'),
  cm('CM-21', 'C-10', 'P-07', '2026-11-15T09:10:00+07:00', 'Mẫu công văn mới đã có.'),
]
