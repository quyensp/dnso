export type StatusCode = 'MOI' | 'DANG_LAM' | 'CHO_DUYET' | 'HOAN_THANH' | 'DA_HUY'
export type Priority = 'THAP' | 'BINH_THUONG' | 'CAO' | 'KHAN'
export type DepType = 'CHAN_CUNG' | 'MOC' | 'SONG_SONG' | 'HAU_KIEM'
export type RepeatEvery = 'NGAY' | 'TUAN' | 'THANG'
export type DocRole = 'DAU_VAO' | 'DANG_LAM' | 'KET_QUA' | 'THAM_KHAO' | 'CHUA_PHAN_LOAI'
export type DocSource = 'VIEC' | 'TRAO_DOI'
export type Acceptance = 'CHUA' | 'DAT' | 'KHONG_DAT'

export interface Unit {
  id: string
  code: string
  name: string
}

export interface Person {
  id: string
  name: string
  title: string
  unitId: string
  staffCode: string
  /** Email thật, chỉ khi Human yêu cầu (YK-049); không có thì hiện Gmail dạng che. */
  email?: string
  /** R-139: tên đăng nhập sinh theo quy tắc, duy nhất, cố định. */
  username: string
  /** R-139: chức danh ngắn để hiển thị (title là bản đầy đủ). */
  titleShort: string
}

export interface Project {
  id: string
  code: string
  name: string
  ownerId: string
}

export interface ChecklistItem {
  id: string
  text: string
  done: boolean
}

export interface Task {
  id: string
  name: string
  projectId?: string
  parentId?: string
  fromChecklistItemId?: string
  /** Việc nhỏ tạo từ tin nhắn (R-85). */
  fromMessageId?: string
  ownerId: string
  assignerId: string
  approverId?: string
  /** YK-064: ba vai trò độc lập. Đồng phụ trách: cùng chịu trách nhiệm; Phối hợp: cùng làm; Theo dõi (followerIds): chỉ nắm tình hình. */
  coOwnerIds?: string[]
  helperIds?: string[]
  followerIds: string[]
  status: StatusCode
  priority: Priority
  /** ISO 8601 với offset +07:00; rỗng = chưa có hạn (YK-054). */
  due: string
  /** Ngày bắt đầu (R-104). */
  startDate: string
  /** Ai đã xem việc, lúc nào (R-105). */
  viewedBy: { personId: string; at: string }[]
  description: string
  expectedOutput: string
  checklist: ChecklistItem[]
  outputAcceptance: Acceptance
  /** Đơn vị phụ trách (YK-046); không có thì theo đơn vị của người phụ trách. */
  unitId?: string
  /** YK-087: người duyệt trả lại để sửa; hết khi trạng thái đổi. */
  returned?: { by: string; at: string; note: string }
  /** Báo nghẽn vì chờ bên ngoài (YK-057). */
  stuck?: { note: string; since: string }
  /** Lặp lại (YK-053). */
  repeat?: { every: RepeatEvery; until?: string; anchorDay?: number }
  /** Việc của kỳ sau, đã sinh khi kỳ này xong. */
  repeatNextId?: string
}

export interface Dependency {
  id: string
  /** Việc A */
  blockerId: string
  /** Việc B */
  waitingId: string
  type: DepType
  since: string
  checkpointLabel?: string
  checkpointSatisfied?: boolean
}

export interface Doc {
  id: string
  name: string
  caption: string
  kind: string
  sizeKb: number
  uploaderId: string
  unitId: string
  uploadedAt: string
  version: number
  /** Các bản của cùng một tài liệu cùng seriesId (R-108). */
  seriesId: string
  /** R-149: tệp thật người dùng tải lên (nội dung ở bộ nhớ + IndexedDB, không nằm trong state). */
  fileKey?: string
  /** R-150: tên gốc lúc tải lên khi tên đã đổi theo quy tắc. */
  originalName?: string
}

export interface TaskDoc {
  taskId: string
  docId: string
  role: DocRole
  /** Không còn dùng trên giao diện (YK-076); giữ cho fixture cũ. */
  primary: boolean
  source: DocSource
  /** YK-075: ghim đầu nhóm. */
  pinned?: boolean
  /** YK-075: người giao hoặc người duyệt xem xong ghi Đạt / Cần sửa. */
  review?: DocReview
}

export interface DocReview {
  result: 'DAT' | 'CAN_SUA'
  by: string
  at: string
  note?: string
}

export interface Message {
  id: string
  /** Tin trong việc có taskId; tin trong hội thoại có convId (R-111). */
  taskId?: string
  convId?: string
  authorId: string
  at: string
  text: string
  docId?: string
  replyToId?: string
  mentionIds: string[]
  /** YK-062: tài liệu của việc được tag trong câu (@Ten_tep). */
  docMentionIds?: string[]
  /** YK-077: mục trong tài liệu được nhắc tới; bấm là mở trình xem đúng mục. */
  docAnchor?: { docId: string; text: string }
  /** YK-062: tin tự đăng khi thêm tệp vào việc. */
  fileNotice?: boolean
  ackIds: string[]
  /** Việc nhỏ đã tạo từ tin này (R-85). */
  fromSubtaskId?: string
  /** Tệp gửi kèm (R-125); `docId` cũ chỉ dùng cho fixture một tệp. */
  attachments?: MessageAttachment[]
  /** Đoạn chữ được trích dẫn từ tin gốc (R-124). */
  quote?: string
  /** Nguồn khi là tin chuyển tiếp (R-124). */
  forwardedFrom?: string
  /** Dòng hệ thống trong hội thoại (R-127). */
  system?: boolean
  /** Cảm xúc ngoài 👍 (👍 là Đã nhận, lưu ở ackIds): emoji → danh sách người (R-147). */
  reactions?: Record<string, string[]>
  /** Tin đã sửa / đã thu hồi (R-147). */
  edited?: boolean
  recalled?: boolean
}

export interface MessageAttachment {
  docId: string
  caption?: string
  /** Thanh tiến độ giả ~1 giây sau khi gửi (R-125). */
  uploading?: boolean
}

export interface Conversation {
  id: string
  kind: 'NHOM' | 'RIENG'
  name: string
  memberIds: string[]
  pinned: boolean
  unread: number
}

export interface NotificationItem {
  id: string
  kind: 'NHAC' | 'DUYET' | 'QUA_HAN' | 'TRANG_THAI' | 'TIN_MOI'
  /** Việc hoặc hội thoại để mở khi bấm. */
  taskId?: string
  convId?: string
  /** Đơn từ để mở khi bấm (R-143). */
  leaveId?: string
  /** Người thực hiện (hiện bằng PersonName, R-139). */
  actorId?: string
  text: string
  at: string
  urgent: boolean
}
