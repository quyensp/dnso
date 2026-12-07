import { TaskMenuProvider } from './taskMenu'
import { MoreHorizontal, Plus } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { DEMO_NOW } from '../../mock/demoToday'
import { useStore } from '../../mock/store'
import type { Dependency, Task } from '../../mock/types'
import { readSession, writeSession } from '../../shared/useSessionState'
import { useIsMobile } from '../../shared/useMediaQuery'
import { Button } from '../../shared/ui/Button'
import { Popover } from '../../shared/ui/Popover'
import { useToast } from '../../shared/ui/Toast'
import type { NewRelation } from './components/DependencyAdder'
import { TaskBoard } from './components/TaskBoard'
import { TaskCalendar } from './components/TaskCalendar'
import { TaskGantt, ganttGroups } from './components/TaskGantt'
import { displayedCount, statCards } from './viewStats'
import { TaskTable } from './components/TaskTable'
import { COLUMN_ORDER, DEFAULT_COLUMNS, TaskToolbar, ViewSummary, type TaskColumn } from './components/TaskToolbar'
import { DISABLED_TIP } from './labels'
import { NewTaskModal } from './NewTaskModal'
import { exportTasks } from './exportExcel'
import { buildList, isFlatGroup, makeCtx, matchesFilters, pinnedCounts, type TaskSort } from './selectors'
import { TaskDetailPanel } from './TaskDetailPanel'
import { queryString, useTaskUrlState } from './useTaskUrlState'

const VIEW_TITLES = { 'danh-sach': 'Danh sách công việc', bang: 'Bảng công việc', lich: 'Lịch công việc', gantt: 'Sơ đồ Gantt' } as const

export const LAST_VIEW_KEY = 'sp007.tasks.last'

/** YK-048: cột hiển thị của Danh sách, nhớ trong phiên (sessionStorage). */
const COLUMNS_KEY = 'sp007.tasks.cols'

function readColumns(): TaskColumn[] {
  const raw = readSession(COLUMNS_KEY)
  if (!raw) return DEFAULT_COLUMNS
  const set = new Set(raw.split(','))
  return COLUMN_ORDER.filter((c) => c === 'title' || set.has(c))
}

/** YK-052: cột đang sắp xếp, nhớ trong phiên. */
const SORT_KEY = 'sp007.tasks.sort'
function readSort(): TaskSort | null {
  const [col, dir] = (readSession(SORT_KEY) ?? '').split(':')
  return COLUMN_ORDER.some((c) => c === col) ? { col, desc: dir === 'desc' } : null
}

/** SCR-P-TASK-001. Danh sách luôn mounted; panel là overlay anh em (R-15). */
export function TaskListPage() {
  const { tasks, dependencies, taskDocs } = useStore()
  const url = useTaskUrlState()
  const toast = useToast()
  const scrollRef = useRef<HTMLDivElement>(null)
  const highlightTimer = useRef<number | null>(null)
  const mobile = useIsMobile()
  const [columns, setColumnsState] = useState<TaskColumn[]>(readColumns)
  const setColumns = (cols: TaskColumn[]) => {
    setColumnsState(cols)
    writeSession(COLUMNS_KEY, cols.join(','))
  }
  const [newOpen, setNewOpen] = useState(false)
  /** Hạn gợi ý khi mở Giao việc từ ô trống của Lịch (R-138). */
  const [newDue, setNewDue] = useState<string | undefined>(undefined)
  const [highlightId, setHighlightId] = useState<string | null>(null)
  const [scrolled, setScrolled] = useState(false)
  /** Cột Đã huỷ của Bảng đang mở? (quyết định số đếm của Bảng) */
  const [cancelledOpen, setCancelledOpen] = useState(false)

  const [sort, setSortState] = useState<TaskSort | null>(readSort)
  const setSort = (s: TaskSort | null) => {
    setSortState(s)
    writeSession(SORT_KEY, s ? `${s.col}:${s.desc ? 'desc' : 'asc'}` : '')
  }

  const ctx = useMemo(() => makeCtx(tasks, dependencies, taskDocs), [tasks, dependencies, taskDocs])
  const list = useMemo(() => buildList(ctx, url.filters, url.q, url.nhom, sort), [ctx, url.filters, url.q, url.nhom, sort])
  const ganttGrouped = useMemo(() => ganttGroups(list.matched, url.gom), [list.matched, url.gom])
  const cards = useMemo(() => statCards(url.xem, ctx, url.filters, url.q, ganttGrouped.length, cancelledOpen, isFlatGroup(url.nhom)), [url.xem, ctx, url.filters, url.q, ganttGrouped.length, cancelledOpen, url.nhom])
  /** Việc khớp theo đúng thứ tự đang hiện ở Danh sách (xuất Excel, chọn dải bằng Shift). */
  const shown = useMemo(() => list.groups.flatMap((g) => g.rows.flatMap((r) => [r, ...r.children])).filter((r) => !r.muted).map((r) => r.task), [list])
  const pinned = useMemo(() => pinnedCounts(ctx), [ctx])

  // R-115: nhớ kiểu xem + lọc dùng gần nhất trong phiên (không kèm việc đang mở). Layout effect để ghi xong trước khi người dùng kịp bấm đi chỗ khác.
  useLayoutEffect(() => {
    const p = new URLSearchParams(window.location.search)
    p.delete('viec')
    p.delete('tab')
    const q = queryString(p)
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
    const nextCtx = makeCtx([...tasks, task], [...dependencies, ...nextDeps], taskDocs)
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
      {/* R-120a: một khối tiêu đề + hàng công cụ + dòng tóm tắt; cuộn danh sách thì tiêu đề gập lại, chỉ còn hàng công cụ */}
      <div data-view-header className="@container shrink-0 border-b border-slate-200 bg-white px-3 py-2 md:px-5">
        {/* Đủ rộng thì một hàng; hẹp hơn thì hai hàng (tiêu đề + nút chính / công cụ) để không chồng nút (R-120a). Gập tiêu đề thì cần ít chỗ hơn. */}
        <div className={`flex flex-wrap items-center gap-2 ${scrolled ? '@[1120px]:flex-nowrap' : '@[1290px]:flex-nowrap'}`}>
          {!scrolled && <h1 className="mr-1 min-w-0 flex-1 truncate text-lg font-bold @[1290px]:w-48 @[1290px]:flex-none">{VIEW_TITLES[url.xem ?? 'danh-sach']}</h1>}
          <div className={`order-last min-w-0 basis-full ${scrolled ? '@[1120px]:order-none @[1120px]:basis-0' : '@[1290px]:order-none @[1290px]:basis-0'} flex-1`}>
            <TaskToolbar url={url} pinned={pinned} columns={columns} onColumnsChange={setColumns} showColumns={!mobile} />
          </div>
          <span className="ml-auto flex shrink-0 items-center gap-2">
            <Button size="sm" variant="primary" className="whitespace-nowrap" data-primary-action onClick={() => { setNewDue(undefined); setNewOpen(true) }}>
              <Plus size={16} /> Giao việc
            </Button>
            <Popover
              align="right"
              width={220}
              trigger={({ toggle }) => (
                <Button size="sm" aria-label="Thêm" className="whitespace-nowrap" onClick={toggle}>
                  <MoreHorizontal size={16} /> Thêm
                </Button>
              )}
            >
              {(close) => (
                <ul>
                  <li>
                    <button
                      type="button"
                      data-export-excel
                      disabled={shown.length === 0}
                      onClick={() => {
                        close()
                        exportTasks(shown, columns, ctx).then(
                          (name) => toast({ title: `Đã xuất ${shown.length} việc`, detail: name }),
                          () => toast({ title: 'Chưa xuất được Excel, thử lại' }),
                        )
                      }}
                      className="w-full rounded px-2 py-1.5 text-left text-sm hover:bg-slate-100 disabled:text-slate-400"
                    >
                      Xuất Excel ({shown.length} việc)
                    </button>
                  </li>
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
          </span>
        </div>
        <div className="mt-2 md:[padding-right:var(--panel-pad,0px)]">
          <ViewSummary url={url} cards={cards} total={displayedCount(url.xem, ctx, url.filters, url.q, cancelledOpen, isFlatGroup(url.nhom))} onApply={url.setFilters} />
        </div>
      </div>
      <div className="relative min-h-0 flex-1">
        <TaskMenuProvider url={url} order={url.xem ? list.matched.map((x) => x.id) : shown.map((x) => x.id)}>
        <div ref={scrollRef} onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 8)} className="h-full overflow-auto pb-24">
          {url.xem === 'lich' ? (
            <TaskCalendar tasks={list.matched} ctx={ctx} url={url} onNewTask={(iso) => { setNewDue(iso); setNewOpen(true) }} />
          ) : url.xem === 'bang' ? (
            <TaskBoard tasks={list.matched} ctx={ctx} url={url} cancelledOpen={cancelledOpen} onCancelledOpen={setCancelledOpen} />
          ) : url.xem === 'gantt' ? (
            <TaskGantt tasks={list.matched} ctx={ctx} url={url} groups={ganttGrouped} />
          ) : (
            <TaskTable groups={list.groups} ctx={ctx} columns={columns} url={url} active={list.active} highlightId={highlightId} sort={sort} onSort={setSort} />
          )}
        </div>
        </TaskMenuProvider>
        {url.viec && <TaskDetailPanel url={url} />}
      </div>
      {newOpen && <NewTaskModal onClose={() => setNewOpen(false)} onCreated={onCreated} dueIso={newDue} />}
    </div>
  )
}
