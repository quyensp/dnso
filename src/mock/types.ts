export type StatusCode = 'MOI' | 'DANG_LAM' | 'CHO_DUYET' | 'HOAN_THANH' | 'DA_HUY'
export type Priority = 'THAP' | 'BINH_THUONG' | 'CAO' | 'KHAN'
export type DepType = 'CHAN_CUNG' | 'MOC' | 'SONG_SONG' | 'HAU_KIEM'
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
  followerIds: string[]
  status: StatusCode
  priority: Priority
  /** ISO 8601 với offset +07:00 */
  due: string
  description: string
  expectedOutput: string
  checklist: ChecklistItem[]
  outputAcceptance: Acceptance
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
}

export interface TaskDoc {
  taskId: string
  docId: string
  role: DocRole
  primary: boolean
  source: DocSource
}

export interface Message {
  id: string
  taskId: string
  authorId: string
  at: string
  text: string
  docId?: string
  replyToId?: string
  mentionIds: string[]
  ackIds: string[]
  /** Việc nhỏ đã tạo từ tin này (R-85). */
  fromSubtaskId?: string
}
