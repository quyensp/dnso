import { createContext, useContext, useMemo, useReducer, type Dispatch, type ReactNode } from 'react'
import { baselineDependencies } from './dependencies'
import { baselineDocs, baselineTaskDocs } from './docs'
import { baselineMessages } from './messages'
import { baselineTasks } from './tasks'
import type { Dependency, Doc, Message, Task, TaskDoc } from './types'
import { DEMO_NOW, ME } from './demoToday'
import { fakeDocName, messageAt } from '../features/tasks/rules'

export interface StoreState {
  tasks: Task[]
  dependencies: Dependency[]
  taskDocs: TaskDoc[]
  docs: Doc[]
  messages: Message[]
  /** Bộ đếm ID: về baseline khi RESET (R-75). */
  nextTaskNum: number
  nextDepNum: number
  nextDocNum: number
  nextMsgNum: number
  /** Bộ đếm phút của tin mới: giờ tin = DEMO_NOW + số phút (R-80, R-27). */
  nextMinute: number
}

export type StoreAction =
  | { type: 'RESET' }
  | { type: 'ADD_TASK'; task: Task }
  | { type: 'UPDATE_TASK'; id: string; patch: Partial<Task> }
  | { type: 'ADD_DEP'; dep: Omit<Dependency, 'id' | 'since'> }
  | { type: 'UPDATE_DEP'; id: string; patch: Partial<Dependency> }
  | { type: 'REMOVE_DEP'; id: string }
  | { type: 'SET_TASKDOCS'; taskDocs: TaskDoc[] }
  | { type: 'UPLOAD_DOC'; taskId: string }
  | { type: 'SEND_MESSAGE'; taskId: string; text: string; replyToId?: string; mentionIds: string[]; attach: boolean }
  | { type: 'TOGGLE_ACK'; messageId: string; personId: string }
  | { type: 'ADD_SUBTASK_FROM_MESSAGE'; task: Task; messageId: string }

const maxNum = (ids: string[]) => Math.max(0, ...ids.map((id) => Number(id.split('-')[1])))

export function createInitialState(): StoreState {
  return {
    tasks: baselineTasks,
    dependencies: baselineDependencies,
    taskDocs: baselineTaskDocs,
    docs: baselineDocs,
    messages: baselineMessages,
    nextTaskNum: maxNum(baselineTasks.map((t) => t.id)) + 1,
    nextDepNum: maxNum(baselineDependencies.map((d) => d.id)) + 1,
    nextDocNum: maxNum(baselineDocs.map((d) => d.id)) + 1,
    nextMsgNum: maxNum(baselineMessages.map((m) => m.id)) + 1,
    nextMinute: 0,
  }
}

const idOf = (prefix: string, n: number) => `${prefix}-${String(n).padStart(2, '0')}`

/** Tạo tệp giả + quan hệ taskDoc (R-64, R-84). */
function withFakeDoc(state: StoreState, taskId: string, source: TaskDoc['source']): { state: StoreState; docId: string } {
  const id = idOf('F', state.nextDocNum)
  const doc: Doc = {
    id,
    name: fakeDocName(state.nextDocNum),
    caption: 'Tệp giả do bản demo tạo',
    kind: 'PDF',
    sizeKb: 120 + state.nextDocNum * 7,
    uploaderId: ME,
  }
  const td: TaskDoc = { taskId, docId: id, role: 'CHUA_PHAN_LOAI', primary: false, source }
  return { state: { ...state, docs: [...state.docs, doc], taskDocs: [...state.taskDocs, td], nextDocNum: state.nextDocNum + 1 }, docId: id }
}

function reducer(state: StoreState, action: StoreAction): StoreState {
  switch (action.type) {
    case 'RESET':
      return createInitialState()
    case 'ADD_TASK':
      return { ...state, tasks: [...state.tasks, action.task], nextTaskNum: state.nextTaskNum + 1 }
    case 'UPDATE_TASK':
      return { ...state, tasks: state.tasks.map((t) => (t.id === action.id ? { ...t, ...action.patch } : t)) }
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
    case 'UPLOAD_DOC':
      return withFakeDoc(state, action.taskId, 'VIEC').state
    case 'SEND_MESSAGE': {
      const withDoc = action.attach ? withFakeDoc(state, action.taskId, 'TRAO_DOI') : { state, docId: undefined }
      const message: Message = {
        id: idOf('M', state.nextMsgNum),
        taskId: action.taskId,
        authorId: ME,
        at: messageAt(state.nextMinute),
        text: action.text,
        docId: withDoc.docId,
        replyToId: action.replyToId,
        mentionIds: action.mentionIds,
        ackIds: [],
      }
      return { ...withDoc.state, messages: [...state.messages, message], nextMsgNum: state.nextMsgNum + 1, nextMinute: state.nextMinute + 1 }
    }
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
  }
}

const StateCtx = createContext<StoreState | null>(null)
const DispatchCtx = createContext<Dispatch<StoreAction> | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, createInitialState)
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
