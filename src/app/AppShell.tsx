import { Bell, PanelLeftClose, PanelLeftOpen, RotateCcw, Search } from 'lucide-react'
import { useCallback, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { DISABLED_TIP } from '../features/tasks/labels'
import { ME } from '../mock/demoToday'
import { personById, unitNameOfPerson } from '../mock/directory'
import { useDispatch } from '../mock/store'
import { Avatar } from '../shared/ui/Avatar'
import { Button } from '../shared/ui/Button'
import { Modal } from '../shared/ui/Modal'
import { useClearToasts, useToast } from '../shared/ui/Toast'
import { DemoBanner } from './DemoBanner'
import { NAV_ITEMS, type NavItem } from './nav'

const SIDEBAR_KEY = 'sp007.sidebar.collapsed'

/** R-30: nhớ trạng thái thu/mở, lỗi thì mặc định mở. */
function readCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_KEY) === '1'
  } catch {
    return false
  }
}

function writeCollapsed(v: boolean) {
  try {
    localStorage.setItem(SIDEBAR_KEY, v ? '1' : '0')
  } catch {
    /* bỏ qua */
  }
}

function useIsActive() {
  const { pathname, search } = useLocation()
  return (item: NavItem) =>
    item.key === 'giao-viec'
      ? pathname.startsWith('/giao-viec')
      : pathname === '/chua-co' && new URLSearchParams(search).get('muc') === item.key
}

export function AppShell() {
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const [resetOpen, setResetOpen] = useState(false)
  const isActive = useIsActive()
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const toast = useToast()
  const clearToasts = useClearToasts()
  const me = personById.get(ME)!

  const toggle = () => {
    setCollapsed((c) => {
      writeCollapsed(!c)
      return !c
    })
  }

  /** R-31 */
  const doReset = useCallback(() => {
    dispatch({ type: 'RESET' })
    clearToasts()
    setResetOpen(false)
    navigate('/giao-viec', { replace: true })
    toast({ title: 'Đã khôi phục dữ liệu demo' })
  }, [dispatch, navigate, toast, clearToasts])

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-3 md:px-4">
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? 'Mở thanh bên' : 'Thu thanh bên'}
          className="hidden rounded p-2 text-slate-600 hover:bg-slate-100 md:block"
        >
          {collapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
        </button>
        <span className="text-base font-bold text-indigo-700">Demo An Phát</span>
        <div className="relative ml-4 hidden max-w-md flex-1 md:block">
          <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            disabled
            title={DISABLED_TIP}
            placeholder="Tìm kiếm chung"
            className="h-9 w-full cursor-not-allowed rounded-md border border-slate-200 bg-slate-50 pl-9 text-sm"
          />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button type="button" disabled title={DISABLED_TIP} aria-label="Thông báo" className="cursor-not-allowed rounded p-2 text-slate-400">
            <Bell size={20} />
          </button>
          <Button size="sm" onClick={() => setResetOpen(true)}>
            <RotateCcw size={14} />
            Reset demo
          </Button>
          <div className="hidden items-center gap-2 md:flex">
            <Avatar name={me.name} id={me.id} size={32} />
            <div className="leading-tight">
              <p className="text-sm font-medium">{me.name}</p>
              <p className="text-xs text-slate-500">{unitNameOfPerson(me.id)}</p>
            </div>
          </div>
          <span className="md:hidden">
            <Avatar name={me.name} id={me.id} size={32} />
          </span>
        </div>
      </header>
      <DemoBanner />
      <div className="flex min-h-0 flex-1">
        <nav aria-label="Điều hướng chính" className={`hidden shrink-0 flex-col gap-1 border-r border-slate-200 bg-white p-2 md:flex ${collapsed ? 'w-16' : 'w-60'}`}>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.key}
                to={item.to}
                title={collapsed ? item.label : undefined}
                className={`flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium ${
                  isActive(item) ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700 hover:bg-slate-100'
                } ${collapsed ? 'justify-center px-0' : ''}`}
              >
                <Icon size={20} />
                {!collapsed && item.label}
              </NavLink>
            )
          })}
        </nav>
        <main className="relative min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
      <nav aria-label="Điều hướng dưới" className="flex h-14 shrink-0 border-t border-slate-200 bg-white md:hidden">
        {NAV_ITEMS.filter((n) => n.mobile).map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.key}
              to={item.to}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                isActive(item) ? 'text-indigo-700' : 'text-slate-500'
              }`}
            >
              <Icon size={20} />
              {item.label}
            </NavLink>
          )
        })}
      </nav>
      {resetOpen && (
        <Modal
          title="Khôi phục dữ liệu demo"
          width={420}
          onClose={() => setResetOpen(false)}
          footer={
            <>
              <Button onClick={() => setResetOpen(false)}>Huỷ</Button>
              <Button variant="primary" onClick={doReset}>Khôi phục</Button>
            </>
          }
        >
          <p className="text-sm text-slate-700">Khôi phục toàn bộ dữ liệu demo về ban đầu?</p>
        </Modal>
      )}
    </div>
  )
}
