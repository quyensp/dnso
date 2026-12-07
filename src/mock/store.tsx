import { createContext, useContext, useEffect, useMemo, useReducer, type Dispatch, type ReactNode } from 'react'
import { baselineDependencies } from './dependencies'
import { baselineDocs, baselineTaskDocs } from './docs'
import { sampleMdDocs, sampleMdTaskDocs } from './sampleMd'
import { sampleFileDocs, sampleFileMessages, sampleFileTaskDocs } from './sampleFiles'
import { baselineConversations, baselineConvMessages } from './conversations'
import { baselineMessages } from './messages'
import { baselineLeaveRequests, type LeaveRequest, type LeaveStatus } from './leaveRequests'
import { personById } from './directory'
import { sampleTasks } from './sampleTasks'
import { baselineTasks } from './tasks'
import type { Conversation, DocRole, Dependency, Doc, Message, MessageAttachment, Task, TaskDoc } from './types'
import { DEFAULT_ME, DEMO_NOW, setMe } from './demoToday'
import { isPersona } from '../features/roles/roles'
import { readSession, writeSession } from '../shared/useSessionState'
import { autoRole, kindFromName, migrateTaskDocs, resultLocked, seriesDocIds } from '../features/tasks/docRules'
import type { DraftFile } from '../features/tasks/useComposerDraft'
import { nextOccurrence } from '../features/tasks/repeat'
import { canRecall, fakeDocName, formatTaskId, messageAt } from '../features/tasks/rules'
import { persistUpload } from '../features/viewer/fileStore'

export interface StoreState {
  /** YK-087: phiên cũ chưa có việc mẫu thì thêm một lần. */
  sampleTasksAdded?: boolean
  tasks: Task[]
  dependencies: Dependency[]
  taskDocs: TaskDoc[]
  docs: Doc[]
  messages: Message[]
  conversations: Conversation[]
  /** Đơn từ nhân sự (R-145); RESET về baseline. */
  leaveRequests: LeaveRequest[]
  /** Khoá thông báo đã đọc (R-114). */
  readNotifs: string[]
  /** Nhắc tôi sau (R-147): đến hạn theo bộ đếm phút demo, và đã bắn. */
  reminders: { id: string; messageId: string; due: number }[]
  firedReminders: string[]
  mutedConvs: string[]
  mutedTasks: string[]
  /** Tin ghim theo việc hoặc hội thoại, tối đa 3 (R-124). */
  pins: Record<string, string[]>
  /** Bộ đếm ID: về baseline khi RESET (R-75). */
  nextTaskNum: number
  nextDepNum: number
  nextDocNum: number
  nextMsgNum: number
  /** Người dùng hiện tại (R-134): đổi bằng "Xem với vai trò", lưu trong phiên, Reset về P-01. */
  meId: string
  /** Số tin chưa đọc theo người xem: personId -> convId -> số (R-134). */
  unreadBy: Record<string, Record<string, number>>
  /** YK-069: Trao đổi của việc đã đọc đến lúc nào: personId -> taskId -> giờ. */
  chatRead?: Record<string, Record<string, string>>
  /** YK-075: tệp đã xem theo người, mới xem ở cuối. */
  docSeen?: Record<string, string[]>
  /** Bộ đếm phút của tin mới: giờ tin = DEMO_NOW + số phút (R-80, R-27). */
  nextMinute: number
}

export type StoreAction =
  | { type: 'RESET' }
  | { type: 'SET_ME'; personId: string }
  | { type: 'ADD_TASK'; task: Task }
  | { type: 'UPDATE_TASK'; id: string; patch: Partial<Task> }
  | { type: 'ADD_DEP'; dep: Omit<Dependency, 'id' | 'since'> }
  | { type: 'UPDATE_DEP'; id: string; patch: Partial<Dependency> }
  | { type: 'REMOVE_DEP'; id: string }
  | { type: 'SET_TASKDOCS'; taskDocs: TaskDoc[] }
  /** YK-078: đổi nhóm, ghim… theo từng cặp việc, tệp (Hoàn tác cũng dùng). */
  | { type: 'PATCH_TASKDOCS'; items: { taskId: string; docId: string; patch: Partial<Pick<TaskDoc, 'role' | 'pinned' | 'review'>> }[] }
  | { type: 'REVIEW_DOC'; taskId: string; docId: string; result: 'DAT' | 'CAN_SUA'; note?: string }
  | { type: 'DOC_SEEN'; docId: string }
  | { type: 'SET_CAPTION'; docId: string; caption: string }
  | { type: 'RENAME_DOCS'; names: Record<string, string> }
  | { type: 'REMOVE_TASK'; id: string }
  | { type: 'ENSURE_DM'; personId: string }
  | { type: 'TOGGLE_REACTION'; messageId: string; emoji: string; personId: string }
  | { type: 'EDIT_MESSAGE'; messageId: string; text: string }
  | { type: 'RECALL_MESSAGE'; messageId: string }
  | { type: 'ADD_REMINDER'; messageId: string; minutes: number }
  | { type: 'FIRE_REMINDERS' }
  | { type: 'SET_CONV_UNREAD'; convId: string; unread: number }
  | { type: 'TOGGLE_PIN_CONV'; convId: string }
  | { type: 'TOGGLE_MUTE_CONV'; convId: string }
  | { type: 'MUTE_TASK_NOTIFS'; taskId: string }
  | { type: 'FORWARD_DOC'; docId: string; from: string; to: { taskId: string } | { convId: string } }
  | { type: 'MARK_VIEWED'; taskId: string; personId: string }
  | { type: 'SET_CHAT_READ'; taskId: string; at: string }
  | { type: 'OPEN_CONV'; convId: string }
  | { type: 'LINK_MESSAGE_TASK'; messageId: string; taskId: string }
  | { type: 'MARK_NOTIFS_READ'; keys: string[] }
  | { type: 'SEND_MESSAGE'; taskId?: string; convId?: string; text: string; replyToId?: string; quote?: string; mentionIds: string[]; docMentionIds?: string[]; docAnchor?: Message['docAnchor']; files: DraftFile[] }
  | { type: 'SETTLE_UPLOADS'; messageId: string }
  | { type: 'TOGGLE_PIN'; key: string; messageId: string }
  | { type: 'FORWARD_MESSAGE'; messageId: string; from: string; to: { taskId: string } | { convId: string } }
  | { type: 'SYSTEM_MESSAGE'; convId?: string; taskId?: string; text: string }
  | { type: 'ADD_FILES_TO_TASK'; taskId: string; /** Bỏ trống: tự xếp nhóm (YK-076). */ role?: DocRole; files: { name: string; sizeKb: number; caption?: string; fileKey?: string; originalName?: string; seriesId?: string }[] }
  | { type: 'ATTACH_DOC_TO_TASK'; taskId: string; docId: string }
  | { type: 'TOGGLE_ACK'; messageId: string; personId: string }
  | { type: 'ADD_SUBTASK_FROM_MESSAGE'; task: Task; messageId: string }
  | { type: 'LEAVE_ADD'; request: LeaveRequest }
  /** `ifStatus`: chỉ áp khi đơn còn đúng trạng thái đó (bước ghi công mô phỏng không đè lên Reset). */
  | { type: 'LEAVE_UPDATE'; id: string; patch: Partial<LeaveRequest>; ifStatus?: LeaveStatus }

const maxNum = (ids: string[]) => Math.max(0, ...ids.map((id) => Number(id.split('-')[1])))

/** Chưa đọc ban đầu của ba vai demo (P-01 lấy từ `unread` của hội thoại). */
const baselineUnread = (): Record<string, Record<string, number>> => ({
  'P-01': Object.fromEntries(baselineConversations.map((c) => [c.id, c.unread])),
  'P-02': { 'C-01': 1, 'C-05': 1 },
  'P-05': { 'C-01': 1, 'C-09': 1 },
})

const SAMPLE_DOCS = [...sampleMdDocs, ...sampleFileDocs]
const SAMPLE_TASK_DOCS = [...sampleMdTaskDocs, ...sampleFileTaskDocs]

export function createInitialState(): StoreState {
  return {
    meId: DEFAULT_ME,
    unreadBy: baselineUnread(),
    tasks: [...baselineTasks, ...sampleTasks],
    sampleTasksAdded: true,
    dependencies: baselineDependencies,
    taskDocs: migrateTaskDocs([...baselineTaskDocs, ...SAMPLE_TASK_DOCS]),
    docs: [...baselineDocs, ...SAMPLE_DOCS],
    messages: [...baselineMessages, ...baselineConvMessages, ...sampleFileMessages],
    conversations: baselineConversations,
    leaveRequests: baselineLeaveRequests,
    readNotifs: [],
    reminders: [],
    firedReminders: [],
    mutedConvs: [],
    mutedTasks: [],
    pins: {},
    nextTaskNum: maxNum(baselineTasks.map((t) => t.id)) + 1,
    nextDepNum: maxNum(baselineDependencies.map((d) => d.id)) + 1,
    nextDocNum: maxNum(baselineDocs.map((d) => d.id)) + 1,
    nextMsgNum: maxNum(baselineMessages.map((m) => m.id)) + 1,
    nextMinute: 0,
  }
}

const idOf = (prefix: string, n: number) => `${prefix}-${String(n).padStart(2, '0')}`

interface DocOpt {
  name?: string
  caption?: string
  seriesId?: string
  version?: number
  sizeKb?: number
  fileKey?: string
  originalName?: string
}

/** Thêm một Doc (chưa gắn vào việc nào). */
function addDoc(state: StoreState, opt: DocOpt = {}): { state: StoreState; docId: string } {
  const id = idOf('F', state.nextDocNum)
  const name = opt.name ?? fakeDocName(state.nextDocNum)
  const doc: Doc = {
    id,
    name,
    caption: opt.caption ?? '',
    kind: opt.name ? kindFromName(name) : 'PDF',
    sizeKb: opt.sizeKb ?? 120 + state.nextDocNum * 7,
    uploaderId: state.meId,
    unitId: personById.get(state.meId)?.unitId ?? 'NCPT_DMST',
    uploadedAt: messageAt(state.nextMinute),
    version: opt.version ?? 1,
    seriesId: opt.seriesId || id,
    ...(opt.fileKey ? { fileKey: opt.fileKey } : {}),
    ...(opt.originalName && opt.originalName !== name ? { originalName: opt.originalName } : {}),
  }
  return { state: { ...state, docs: [...state.docs, doc], nextDocNum: state.nextDocNum + 1, nextMinute: state.nextMinute + 1 }, docId: id }
}

/** Tạo tệp giả + quan hệ taskDoc (R-64, R-84, R-108, R-127). */
function withFakeDoc(
  state: StoreState,
  taskId: string,
  source: TaskDoc['source'],
  opt: DocOpt = {},
  role: DocRole = 'CHUA_PHAN_LOAI',
): { state: StoreState; docId: string } {
  const added = addDoc(state, opt)
  const td: TaskDoc = { taskId, docId: added.docId, role, primary: false, source }
  return { state: { ...added.state, taskDocs: [...added.state.taskDocs, td] }, docId: added.docId }
}

/** YK-076: bản mới của tài liệu đã có thì vào đúng nhóm của nó, số bản nối tiếp; nhóm đã khoá thì thành tài liệu mới. */
function seriesSlot(state: StoreState, taskId: string | undefined, seriesId: string | undefined): { role: DocRole; seriesId: string; version: number } | null {
  if (!taskId || !seriesId) return null
  const own = state.docs.filter((d) => d.seriesId === seriesId && state.taskDocs.some((td) => td.taskId === taskId && td.docId === d.id)).sort((a, b) => b.version - a.version)
  const td = state.taskDocs.find((x) => x.taskId === taskId && x.docId === own[0]?.id)
  const task = state.tasks.find((t) => t.id === taskId)
  if (!td || !task || (td.role === 'KET_QUA' && resultLocked(task))) return null
  return { role: td.role, seriesId, version: own[0].version + 1 }
}

/** R-125, R-126: tệp gửi kèm tin. Tệp từ máy/kho tạo Doc mới (vào Chưa phân loại nếu là chat của việc); tệp chọn từ tài liệu việc chỉ liên kết. */
function attachFiles(state: StoreState, taskId: string | undefined, files: DraftFile[]): { state: StoreState; attachments: MessageAttachment[] } {
  let cur = state
  const attachments: MessageAttachment[] = []
  for (const f of files) {
    if (f.source === 'VIEC' && f.docId) {
      attachments.push({ docId: f.docId, caption: f.caption || undefined, uploading: true })
      continue
    }
    const slot = seriesSlot(cur, taskId, f.seriesId)
    const r = taskId
      ? withFakeDoc(cur, taskId, 'TRAO_DOI', { name: f.name, sizeKb: f.sizeKb, caption: f.caption, fileKey: f.source === 'MAY' ? f.key : undefined, originalName: f.originalName, seriesId: slot?.seriesId, version: slot?.version }, slot?.role)
      : addDoc(cur, { name: f.name, sizeKb: f.sizeKb, caption: f.caption, fileKey: f.source === 'MAY' ? f.key : undefined, originalName: f.originalName })
    cur = r.state
    attachments.push({ docId: r.docId, caption: f.caption || undefined, uploading: true })
  }
  return { state: cur, attachments }
}

const pushMessage = (state: StoreState, m: Partial<Message> & { text: string }): StoreState => ({
  ...state,
  messages: [...state.messages, { mentionIds: [], ackIds: [], authorId: state.meId, ...m, id: idOf('M', state.nextMsgNum), at: messageAt(state.nextMinute) }],
  nextMsgNum: state.nextMsgNum + 1,
  nextMinute: state.nextMinute + 1,
})

/** YK-053: xong một kỳ thì sinh kỳ sau; mở lại (hoặc Hoàn tác) thì bỏ kỳ sau nếu chưa ai làm. */
function settleRepeat(state: StoreState, before: Task): StoreState {
  const t = state.tasks.find((x) => x.id === before.id)!
  if (before.status === t.status) return state
  const child = t.repeatNextId ? state.tasks.find((x) => x.id === t.repeatNextId) : undefined
  if (t.status === 'HOAN_THANH' && t.repeat && !child) {
    const id = formatTaskId(state.nextTaskNum)
    const made = nextOccurrence(t, id)
    if (!made) return state
    return { ...state, tasks: [...state.tasks.map((x) => (x.id === t.id ? { ...x, repeatNextId: id } : x)), made], nextTaskNum: state.nextTaskNum + 1 }
  }
  if (before.status === 'HOAN_THANH' && child && child.status === 'MOI' && child.viewedBy.length === 0) {
    const cleaned = reducer(state, { type: 'REMOVE_TASK', id: child.id })
    return { ...cleaned, tasks: cleaned.tasks.map((x) => (x.id === t.id ? { ...x, repeatNextId: undefined } : x)) }
  }
  return state
}

function reducer(state: StoreState, action: StoreAction): StoreState {
  switch (action.type) {
    case 'RESET':
      return createInitialState()
    case 'SET_ME':
      return isPersona(action.personId) ? { ...state, meId: action.personId } : state
    case 'ADD_TASK':
      return { ...state, tasks: [...state.tasks, action.task], nextTaskNum: state.nextTaskNum + 1 }
    case 'UPDATE_TASK': {
      const before = state.tasks.find((t) => t.id === action.id)
      // YK-087: đổi trạng thái thì hết nhãn Cần sửa, trừ khi chính lần đổi này là trả lại.
      const patch = before && action.patch.status && action.patch.status !== before.status ? { returned: undefined, ...action.patch } : action.patch
      const next = { ...state, tasks: state.tasks.map((t) => (t.id === action.id ? { ...t, ...patch } : t)) }
      if (!before) return next
      return settleRepeat(next, before)
    }
    case 'ADD_DEP':
      return {
        ...state,
        dependencies: [
          ...state.dependencies,
          { ...action.dep, id: idOf('D', state.nextDepNum), since: DEMO_NOW },
        ],
        nextDepNum: state.nextDepNum + 1,
      }
    case 'UPDATE_DEP':
      return {
        ...state,
        dependencies: state.dependencies.map((d) => (d.id === action.id ? { ...d, ...action.patch } : d)),
      }
    case 'REMOVE_DEP':
      return { ...state, dependencies: state.dependencies.filter((d) => d.id !== action.id) }
    case 'SET_TASKDOCS':
      return { ...state, taskDocs: action.taskDocs }
    case 'PATCH_TASKDOCS':
      return {
        ...state,
        taskDocs: state.taskDocs.map((td) => {
          const hit = action.items.find((x) => x.taskId === td.taskId && x.docId === td.docId)
          return hit ? { ...td, ...hit.patch } : td
        }),
      }
    case 'REVIEW_DOC': {
      const task = state.tasks.find((t) => t.id === action.taskId)
      const doc = state.docs.find((d) => d.id === action.docId)
      if (!task || !doc) return state
      const ids = seriesDocIds(state.taskDocs, state.docs, action.taskId, action.docId)
      const review = { result: action.result, by: state.meId, at: messageAt(state.nextMinute), note: action.note }
      const taskDocs = state.taskDocs.map((td) =>
        td.taskId !== action.taskId || !ids.includes(td.docId)
          ? td
          : { ...td, ...(action.result === 'CAN_SUA' ? { role: 'DANG_LAM' as const } : {}), ...(td.docId === action.docId ? { review } : {}) },
      )
      if (action.result === 'DAT') return { ...state, taskDocs, nextMinute: state.nextMinute + 1 }
      // Cần sửa: tệp về Đang làm, báo người phụ trách trong Trao đổi.
      const owner = personById.get(task.ownerId)?.name ?? ''
      return pushMessage({ ...state, taskDocs }, { taskId: task.id, text: `@${owner} cần sửa @${doc.name}: ${action.note ?? ''}`, mentionIds: [task.ownerId], docMentionIds: [doc.id] })
    }
    case 'DOC_SEEN': {
      const mine = state.docSeen?.[state.meId] ?? []
      if (mine[mine.length - 1] === action.docId || !state.docs.some((d) => d.id === action.docId)) return state
      return { ...state, docSeen: { ...state.docSeen, [state.meId]: [...mine.filter((x) => x !== action.docId), action.docId] } }
    }
    case 'SET_CAPTION':
      return { ...state, docs: state.docs.map((d) => (d.id === action.docId ? { ...d, caption: action.caption } : d)) }
    case 'RENAME_DOCS': {
      const old = new Map(state.docs.map((d) => [d.id, d.name]))
      return {
        ...state,
        docs: state.docs.map((d) => {
          const name = action.names[d.id]
          if (!name || name === d.name) return d
          const original = d.originalName ?? d.name
          return { ...d, name, originalName: original === name ? undefined : original }
        }),
        // Tệp đã tag trong tin đổi theo tên mới để liên kết không hỏng.
        messages: state.messages.map((m) => {
          const hit = m.docMentionIds?.filter((id) => action.names[id])
          return hit?.length ? { ...m, text: hit.reduce((t, id) => t.split(`@${old.get(id)}`).join(`@${action.names[id]}`), m.text) } : m
        }),
      }
    }
    case 'SEND_MESSAGE': {
      const att = attachFiles(state, action.taskId, action.files)
      return pushMessage(att.state, {
        taskId: action.taskId,
        convId: action.convId,
        text: action.text,
        replyToId: action.replyToId,
        quote: action.quote,
        mentionIds: action.mentionIds,
        docMentionIds: action.docMentionIds?.length ? action.docMentionIds : undefined,
        docAnchor: action.docAnchor,
        attachments: att.attachments.length ? att.attachments : undefined,
      })
    }
    case 'SETTLE_UPLOADS':
      return {
        ...state,
        messages: state.messages.map((m) =>
          m.id === action.messageId && m.attachments ? { ...m, attachments: m.attachments.map((a) => ({ ...a, uploading: false })) } : m,
        ),
      }
    case 'TOGGLE_PIN': {
      const cur = state.pins[action.key] ?? []
      const next = cur.includes(action.messageId) ? cur.filter((x) => x !== action.messageId) : cur.length >= 3 ? cur : [...cur, action.messageId]
      return { ...state, pins: { ...state.pins, [action.key]: next } }
    }
    case 'FORWARD_MESSAGE': {
      const src = state.messages.find((m) => m.id === action.messageId)
      if (!src) return state
      const atts = src.attachments ?? (src.docId ? [{ docId: src.docId }] : undefined)
      let next = state
      // Chuyển tiếp tin có tệp vào một việc: tệp vào Chưa phân loại của việc đó.
      if ('taskId' in action.to && atts) {
        const taskId = action.to.taskId
        for (const a of atts) {
          if (!next.taskDocs.some((td) => td.taskId === taskId && td.docId === a.docId)) {
            next = { ...next, taskDocs: [...next.taskDocs, { taskId, docId: a.docId, role: 'CHUA_PHAN_LOAI', primary: false, source: 'TRAO_DOI' }] }
          }
        }
      }
      return pushMessage(next, { ...action.to, text: src.text, docMentionIds: src.docMentionIds, docAnchor: src.docAnchor, forwardedFrom: action.from, attachments: atts })
    }
    case 'SYSTEM_MESSAGE':
      return pushMessage(state, { convId: action.convId, taskId: action.taskId, text: action.text, system: true })
    case 'ADD_FILES_TO_TASK': {
      let cur = state
      const added: MessageAttachment[] = []
      const role = action.role ?? autoRole(state.tasks.find((t) => t.id === action.taskId), state.meId)
      for (const f of action.files) {
        const slot = seriesSlot(cur, action.taskId, f.seriesId)
        const r = withFakeDoc(cur, action.taskId, 'VIEC', { name: f.name, sizeKb: f.sizeKb, caption: f.caption, fileKey: f.fileKey, originalName: f.originalName, seriesId: slot?.seriesId, version: slot?.version }, slot?.role ?? role)
        cur = r.state
        added.push({ docId: r.docId, caption: f.caption })
      }
      if (added.length === 0) return cur
      // YK-062: tệp thêm vào việc hiện luôn trong Trao đổi; thêm liên tiếp thì gộp vào một tin.
      const last = cur.messages[cur.messages.length - 1]
      if (last?.fileNotice && !last.recalled && last.taskId === action.taskId && last.authorId === cur.meId) {
        return { ...cur, messages: [...cur.messages.slice(0, -1), { ...last, attachments: [...(last.attachments ?? []), ...added] }] }
      }
      return pushMessage(cur, { taskId: action.taskId, text: 'Đã thêm tệp vào việc', attachments: added, fileNotice: true })
    }
    case 'ATTACH_DOC_TO_TASK':
      return state.taskDocs.some((td) => td.taskId === action.taskId && td.docId === action.docId)
        ? state
        : { ...state, taskDocs: [...state.taskDocs, { taskId: action.taskId, docId: action.docId, role: 'CHUA_PHAN_LOAI', primary: false, source: 'TRAO_DOI' }] }
    case 'REMOVE_TASK':
      return {
        ...state,
        tasks: state.tasks.filter((t) => t.id !== action.id),
        dependencies: state.dependencies.filter((d) => d.blockerId !== action.id && d.waitingId !== action.id),
        taskDocs: state.taskDocs.filter((td) => td.taskId !== action.id),
        messages: state.messages
          .filter((m) => m.taskId !== action.id)
          .map((m) => (m.fromSubtaskId === action.id ? { ...m, fromSubtaskId: undefined } : m)),
      }
    case 'TOGGLE_REACTION':
      return {
        ...state,
        messages: state.messages.map((m) => {
          if (m.id !== action.messageId) return m
          const cur = m.reactions?.[action.emoji] ?? []
          const next = cur.includes(action.personId) ? cur.filter((x) => x !== action.personId) : [...cur, action.personId]
          const reactions = { ...m.reactions, [action.emoji]: next }
          if (next.length === 0) delete reactions[action.emoji]
          return { ...m, reactions }
        }),
      }
    case 'EDIT_MESSAGE':
      return { ...state, messages: state.messages.map((m) => (m.id === action.messageId ? { ...m, text: action.text, edited: true } : m)) }
    case 'RECALL_MESSAGE': {
      const target = state.messages.find((m) => m.id === action.messageId)
      if (!target || target.authorId !== state.meId || !canRecall(target, state.nextMinute)) return state
      const docIds = (target.attachments ?? (target.docId ? [{ docId: target.docId }] : [])).map((a) => a.docId)
      return {
        ...state,
        messages: state.messages.map((m) => (m.id === action.messageId ? { ...m, recalled: true, text: '', attachments: undefined, docId: undefined, reactions: undefined, mentionIds: [], docMentionIds: undefined, docAnchor: undefined, quote: undefined } : m.replyToId === action.messageId ? { ...m, quote: undefined } : m)),
        pins: Object.fromEntries(Object.entries(state.pins).map(([k, ids]) => [k, ids.filter((id) => id !== action.messageId)])),
        reminders: state.reminders.filter((r) => r.messageId !== action.messageId),
        // Tệp gửi trong việc bị gỡ khỏi Chưa phân loại nếu chưa đổi vai trò
        taskDocs: state.taskDocs.filter((td) => !(td.taskId === target.taskId && docIds.includes(td.docId) && td.role === 'CHUA_PHAN_LOAI' && td.source === 'TRAO_DOI')),
      }
    }
    case 'ADD_REMINDER':
      return {
        ...state,
        reminders: [...state.reminders, { id: `R-${state.reminders.length + 1}`, messageId: action.messageId, due: state.nextMinute + action.minutes }],
      }
    case 'FIRE_REMINDERS':
      return { ...state, firedReminders: [...state.firedReminders, ...state.reminders.map((r) => r.messageId)], reminders: [] }
    case 'SET_CONV_UNREAD':
      return { ...state, unreadBy: { ...state.unreadBy, [state.meId]: { ...state.unreadBy[state.meId], [action.convId]: action.unread } } }
    case 'TOGGLE_PIN_CONV': {
      const cur = state.conversations.find((c) => c.id === action.convId)
      if (!cur) return state
      if (!cur.pinned && state.conversations.filter((c) => c.pinned).length >= 2) return state
      return { ...state, conversations: state.conversations.map((c) => (c.id === action.convId ? { ...c, pinned: !c.pinned } : c)) }
    }
    case 'TOGGLE_MUTE_CONV':
      return { ...state, mutedConvs: state.mutedConvs.includes(action.convId) ? state.mutedConvs.filter((x) => x !== action.convId) : [...state.mutedConvs, action.convId] }
    case 'MUTE_TASK_NOTIFS':
      return { ...state, mutedTasks: state.mutedTasks.includes(action.taskId) ? state.mutedTasks : [...state.mutedTasks, action.taskId] }
    case 'FORWARD_DOC': {
      let next = state
      if ('taskId' in action.to) {
        const taskId = action.to.taskId
        if (!next.taskDocs.some((td) => td.taskId === taskId && td.docId === action.docId)) {
          next = { ...next, taskDocs: [...next.taskDocs, { taskId, docId: action.docId, role: 'CHUA_PHAN_LOAI', primary: false, source: 'TRAO_DOI' }] }
        }
      }
      return pushMessage(next, { ...action.to, text: '', forwardedFrom: action.from, attachments: [{ docId: action.docId }] })
    }
    case 'ENSURE_DM': {
      const id = `C-${action.personId}`
      if (state.conversations.some((c) => c.id === id || (c.kind === 'RIENG' && c.memberIds.includes(action.personId) && c.memberIds.includes(state.meId)))) return state
      const p = personById.get(action.personId)
      if (!p) return state
      return { ...state, conversations: [...state.conversations, { id, kind: 'RIENG', name: p.name, memberIds: [state.meId, action.personId], pinned: false, unread: 0 }] }
    }
    case 'MARK_VIEWED':
      return {
        ...state,
        tasks: state.tasks.map((t) =>
          t.id !== action.taskId || t.viewedBy.some((v) => v.personId === action.personId)
            ? t
            : { ...t, viewedBy: [...t.viewedBy, { personId: action.personId, at: messageAt(state.nextMinute) }] },
        ),
        nextMinute: state.tasks.some((t) => t.id === action.taskId && !t.viewedBy.some((v) => v.personId === action.personId)) ? state.nextMinute + 1 : state.nextMinute,
      }
    case 'SET_CHAT_READ':
      return { ...state, chatRead: { ...state.chatRead, [state.meId]: { ...state.chatRead?.[state.meId], [action.taskId]: action.at } } }
    case 'OPEN_CONV':
      return { ...state, unreadBy: { ...state.unreadBy, [state.meId]: { ...state.unreadBy[state.meId], [action.convId]: 0 } } }
    case 'LINK_MESSAGE_TASK':
      return { ...state, messages: state.messages.map((m) => (m.id === action.messageId ? { ...m, fromSubtaskId: action.taskId } : m)) }
    case 'MARK_NOTIFS_READ':
      return { ...state, readNotifs: [...new Set([...state.readNotifs, ...action.keys])] }
    case 'TOGGLE_ACK':
      return {
        ...state,
        messages: state.messages.map((m) =>
          m.id !== action.messageId
            ? m
            : { ...m, ackIds: m.ackIds.includes(action.personId) ? m.ackIds.filter((x) => x !== action.personId) : [...m.ackIds, action.personId] },
        ),
      }
    case 'ADD_SUBTASK_FROM_MESSAGE':
      return {
        ...state,
        tasks: [...state.tasks, action.task],
        nextTaskNum: state.nextTaskNum + 1,
        messages: state.messages.map((m) => (m.id === action.messageId ? { ...m, fromSubtaskId: action.task.id } : m)),
      }
    case 'LEAVE_ADD':
      return { ...state, leaveRequests: [...state.leaveRequests, action.request] }
    case 'LEAVE_UPDATE':
      return {
        ...state,
        leaveRequests: state.leaveRequests.map((r) => (r.id !== action.id || (action.ifStatus && r.status !== action.ifStatus) ? r : { ...r, ...action.patch })),
      }
  }
}

const StateCtx = createContext<StoreState | null>(null)
const DispatchCtx = createContext<Dispatch<StoreAction> | null>(null)

export const ME_SESSION_KEY = 'sp007.me'

/** R-134: hội thoại thấy được với người đang xem (là thành viên); tin riêng đặt tên theo người kia; chưa đọc theo người xem. */
function conversationsFor(state: StoreState): Conversation[] {
  return state.conversations
    .filter((c) => c.memberIds.includes(state.meId))
    .map((c) => {
      const other = c.kind === 'RIENG' ? c.memberIds.find((m) => m !== state.meId) : undefined
      return { ...c, name: other ? (personById.get(other)?.name ?? c.name) : c.name, unread: state.unreadBy[state.meId]?.[c.id] ?? 0 }
    })
}

/**
 * R-149: dữ liệu demo nhớ trong phiên (sessionStorage) để tải lại trang vẫn còn việc/tệp vừa tạo và xem lại được tệp đã tải lên.
 * Reset demo ghi đè bằng dữ liệu ban đầu. Đổi `STATE_VERSION` khi cấu trúc state đổi.
 */
export const STATE_SESSION_KEY = 'sp007.state'
const STATE_VERSION = 1

function readSavedState(): StoreState | null {
  try {
    const raw = readSession(STATE_SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { v: number; state: StoreState }
    if (parsed.v !== STATE_VERSION || !parsed.state || !Array.isArray(parsed.state.tasks)) return null
    const st = { ...createInitialState(), ...parsed.state }
    // YK-070: phiên mở từ trước chưa có tệp mẫu thì thêm vào, khỏi phải Reset.
    const missing = SAMPLE_DOCS.filter((d) => !st.docs.some((x) => x.id === d.id))
    if (missing.length > 0) {
      st.docs = [...st.docs, ...missing]
      st.taskDocs = [...st.taskDocs, ...SAMPLE_TASK_DOCS.filter((td) => missing.some((d) => d.id === td.docId) && st.tasks.some((t) => t.id === td.taskId))]
    }
    // YK-087: như trên, cho việc mẫu của vai lãnh đạo và chuyên viên.
    if (!parsed.state.sampleTasksAdded) st.tasks = [...st.tasks, ...sampleTasks.filter((x) => !st.tasks.some((t) => t.id === x.id))]
    const known = new Set(st.messages.map((m) => m.id))
    st.messages = [...st.messages, ...sampleFileMessages.filter((m) => !known.has(m.id) && st.tasks.some((t) => t.id === m.taskId))]
    st.taskDocs = migrateTaskDocs(st.taskDocs)
    // Thanh tiến độ giả bị ngắt giữa chừng khi tải lại: coi như đã gửi xong.
    return { ...st, messages: st.messages.map((m) => (m.attachments?.some((a) => a.uploading) ? { ...m, attachments: m.attachments.map((a) => ({ ...a, uploading: false })) } : m)) }
  } catch {
    return null
  }
}

function initState(): StoreState {
  const s = readSavedState() ?? createInitialState()
  const saved = readSession(ME_SESSION_KEY)
  return isPersona(saved) ? { ...s, meId: saved } : s
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [raw, dispatch] = useReducer(reducer, undefined, initState)
  // Gán người dùng hiện tại ngay trong lúc render để mọi con đọc `ME` thấy đúng người ở cùng lượt vẽ.
  setMe(raw.meId)
  useEffect(() => writeSession(ME_SESSION_KEY, raw.meId), [raw.meId])
  useEffect(() => writeSession(STATE_SESSION_KEY, JSON.stringify({ v: STATE_VERSION, state: raw })), [raw])
  // R-149: tệp thật vừa thành tài liệu → ghi nội dung vào IndexedDB theo mã tài liệu (tệp của đơn từ theo khoá tệp).
  useEffect(() => {
    for (const d of raw.docs) if (d.fileKey) persistUpload(d.id, d.fileKey)
    for (const r of raw.leaveRequests) for (const f of r.files) if (f.fileKey) persistUpload(f.fileKey, f.fileKey)
  }, [raw.docs, raw.leaveRequests])
  const state = useMemo(() => ({ ...raw, conversations: conversationsFor(raw) }), [raw])
  return (
    <StateCtx.Provider value={state}>
      <DispatchCtx.Provider value={dispatch}>{children}</DispatchCtx.Provider>
    </StateCtx.Provider>
  )
}

export function useStore(): StoreState {
  const s = useContext(StateCtx)
  if (!s) throw new Error('StoreProvider missing')
  return s
}

export function useDispatch(): Dispatch<StoreAction> {
  const d = useContext(DispatchCtx)
  if (!d) throw new Error('StoreProvider missing')
  return d
}

/** Tra cứu tiện dụng cho UI; không chứa quy tắc nghiệp vụ. */
export function useLookups() {
  const s = useStore()
  return useMemo(() => {
    const taskById = new Map(s.tasks.map((t) => [t.id, t]))
    const docById = new Map(s.docs.map((d) => [d.id, d]))
    return { taskById, docById }
  }, [s.tasks, s.docs])
}
