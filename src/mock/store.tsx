import { createContext, useContext, useMemo, useReducer, type Dispatch, type ReactNode } from 'react'
import { baselineDependencies } from './dependencies'
import { baselineDocs, baselineTaskDocs } from './docs'
import { baselineTasks } from './tasks'
import type { Dependency, Doc, Task, TaskDoc } from './types'
import { DEMO_NOW, ME } from './demoToday'

export interface StoreState {
  tasks: Task[]
  dependencies: Dependency[]
  taskDocs: TaskDoc[]
  docs: Doc[]
  /** Bộ đếm ID: về baseline khi RESET (R-75). */
  nextTaskNum: number
  nextDepNum: number
  nextDocNum: number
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

const maxNum = (ids: string[]) => Math.max(0, ...ids.map((id) => Number(id.split('-')[1])))

export function createInitialState(): StoreState {
  return {
    tasks: baselineTasks,
    dependencies: baselineDependencies,
    taskDocs: baselineTaskDocs,
    docs: baselineDocs,
    nextTaskNum: maxNum(baselineTasks.map((t) => t.id)) + 1,
    nextDepNum: maxNum(baselineDependencies.map((d) => d.id)) + 1,
    nextDocNum: maxNum(baselineDocs.map((d) => d.id)) + 1,
  }
}

const idOf = (prefix: string, n: number) => `${prefix}-${String(n).padStart(2, '0')}`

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
    case 'UPLOAD_DOC': {
      const id = idOf('F', state.nextDocNum)
      const doc: Doc = {
        id,
        name: `Tai_lieu_demo_${state.nextDocNum}.pdf`,
        caption: 'Tệp giả do bản demo tạo',
        kind: 'PDF',
        sizeKb: 120 + state.nextDocNum * 7,
        uploaderId: ME,
      }
      const td: TaskDoc = { taskId: action.taskId, docId: id, role: 'CHUA_PHAN_LOAI', primary: false, source: 'VIEC' }
      return { ...state, docs: [...state.docs, doc], taskDocs: [...state.taskDocs, td], nextDocNum: state.nextDocNum + 1 }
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
