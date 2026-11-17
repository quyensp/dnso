import { MoreHorizontal, Plus } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { DEMO_NOW } from '../../mock/demoToday'
import { useStore } from '../../mock/store'
import type { Dependency, Task } from '../../mock/types'
import { writeSession } from '../../shared/useSessionState'
import { Button } from '../../shared/ui/Button'
import { Popover } from '../../shared/ui/Popover'
import { useToast } from '../../shared/ui/Toast'
import type { NewRelation } from './components/DependencyAdder'
import { TaskBoard } from './components/TaskBoard'
import { TaskCalendar } from './components/TaskCalendar'
import { TaskGantt, ganttGroups } from './components/TaskGantt'
import { ViewStats } from './components/ViewStats'
import { statCards } from './viewStats'
import { TaskTable } from './components/TaskTable'
import { TaskToolbar, type ExtraColumn } from './components/TaskToolbar'
import { DISABLED_TIP } from './labels'
import { NewTaskModal } from './NewTaskModal'
import { buildList, makeCtx, matchesFilters, pinnedCounts } from './selectors'
import { TaskDetailPanel } from './TaskDetailPanel'
import { useTaskUrlState } from './useTaskUrlState'

const VIEW_TITLES = { 'danh-sach': 'Danh sách công việc', bang: 'Bảng công việc', lich: 'Lịch công việc', gantt: 'Sơ đồ Gantt' } as const

export const LAST_VIEW_KEY = 'sp007.tasks.last'

/** SCR-P-TASK-001. Danh sách luôn mounted; panel là overlay anh em (R-15). */
export function TaskListPage() {
  const { tasks, dependencies } = useStore()
  const url = useTaskUrlState()
  const toast = useToast()
  const scrollRef = useRef<HTMLDivElement>(null)
  const highlightTimer = useRef<number | null>(null)
  const [extra, setExtra] = useState<ExtraColumn[]>([])
  const [newOpen, setNewOpen] = useState(false)
  const [highlightId, setHighlightId] = useState<string | null>(null)

  const ctx = useMemo(() => makeCtx(tasks, dependencies), [tasks, dependencies])
  const list = useMemo(() => buildList(ctx, url.filters, url.q, url.nhom), [ctx, url.filters, url.q, url.nhom])
  const ganttGrouped = useMemo(() => ganttGroups(list.matched, url.gom), [list.matched, url.gom])
  const cards = useMemo(() => statCards(url.xem, ctx, url.filters, url.q, ganttGrouped.length), [url.xem, ctx, url.filters, url.q, ganttGrouped.length])
  const pinned = useMemo(() => pinnedCounts(ctx), [ctx])

  // R-115: nhớ kiểu xem + lọc dùng gần nhất trong phiên (không kèm việc đang mở). Layout effect để ghi xong trước khi người dùng kịp bấm đi chỗ khác.
  useLayoutEffect(() => {
    const p = new URLSearchParams(window.location.search)
    p.delete('viec')
    p.delete('tab')
    const q = p.toString()
    writeSession(LAST_VIEW_KEY, q ? `?${q}` : '')
  }, [url.q, url.loc, url.nhom, url.xem])

  // R-15: đổi q/loc/nhom thì cuộn danh sách về đầu.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [url.q, url.loc, url.nhom, url.xem])

  // R-73: sau khi tạo, tô sáng nếu khớp lọc, ngược lại báo trong toast và không xoá lọc.
  const onCreated = (task: Task, rels: NewRelation[]) => {
    const nextDeps: Dependency[] = rels.map((r, i) => ({
      ...r,
      id: `D-new-${i}`,
      since: DEMO_NOW,
      checkpointSatisfied: r.type === 'MOC' ? false : undefined,
    }))
    const nextCtx = makeCtx([...tasks, task], [...dependencies, ...nextDeps])
    const visible = matchesFilters(task, url.filters, url.q, nextCtx)
    toast({
      title: `Đã giao việc ${task.id}`,
      detail: visible ? undefined : 'Không hiện trong danh sách vì bộ lọc đang bật',
      action: { label: 'Xem việc', onClick: () => url.openTask(task.id) },
    })
    if (visible) {
      setHighlightId(task.id)
      if (highlightTimer.current) window.clearTimeout(highlightTimer.current)
      highlightTimer.current = window.setTimeout(() => setHighlightId(null), 3000)
    }
  }

  useEffect(() => {
    if (!highlightId) return
    scrollRef.current?.querySelector(`[data-task-id="${highlightId}"]`)?.scrollIntoView({ block: 'center' })
  }, [highlightId])

  return (
    <div className="relative flex h-full flex-col bg-slate-50">
      <div className="flex shrink-0 items-center gap-2 bg-white px-3 pb-1 pt-3 md:px-5">
        <h1 className="mr-auto min-w-0 truncate text-lg font-bold md:text-xl">{VIEW_TITLES[url.xem ?? 'danh-sach']}</h1>
        <Button variant="primary" data-primary-action onClick={() => setNewOpen(true)}>
          <Plus size={16} /> Giao việc
        </Button>
        <Popover
          align="right"
          width={220}
          trigger={({ toggle }) => (
            <Button aria-label="Thêm" onClick={toggle}>
              <MoreHorizontal size={16} /> Thêm
            </Button>
          )}
        >
          {() => (
            <ul>
              {['Nhập từ Excel', 'Kết nối trợ lý AI'].map((x) => (
                <li key={x}>
                  <button type="button" disabled title={DISABLED_TIP} className="w-full cursor-not-allowed rounded px-2 py-1.5 text-left text-sm text-slate-400">
                    {x}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Popover>
      </div>
      <TaskToolbar url={url} pinned={pinned} extra={extra} onExtraChange={setExtra} matchCount={list.matchCount} matchRoots={list.matchRoots} />
      <ViewStats cards={cards} onApply={url.setFilters} />
      <div className="relative min-h-0 flex-1">
        <div ref={scrollRef} className="h-full overflow-auto pb-24">
          {url.xem === 'lich' ? (
            <TaskCalendar tasks={list.matched} ctx={ctx} url={url} />
          ) : url.xem === 'bang' ? (
            <TaskBoard tasks={list.matched} ctx={ctx} url={url} />
          ) : url.xem === 'gantt' ? (
            <TaskGantt tasks={list.matched} ctx={ctx} url={url} groups={ganttGrouped} />
          ) : (
            <TaskTable groups={list.groups} ctx={ctx} extra={extra} url={url} active={list.active} highlightId={highlightId} />
          )}
        </div>
        {url.viec && <TaskDetailPanel url={url} />}
      </div>
      {newOpen && <NewTaskModal onClose={() => setNewOpen(false)} onCreated={onCreated} />}
    </div>
  )
}
