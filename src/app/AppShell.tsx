import { Bell, ChevronDown, ChevronRight, MessageSquare, PanelLeftClose, PanelLeftOpen, RotateCcw, Search } from 'lucide-react'
import { useCallback, useEffect, useMemo, useReducer, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { OPEN_BELL_EVENT } from '../features/home/HomePage'
import { clearAvatarImages } from '../mock/avatarStore'
import { setPrefill } from '../features/messages/chatPrefill'
import { OPEN_CHAT_EVENT, PersonName } from '../features/people/PersonName'
import { ChatDock } from '../features/messages/ChatDock'
import { ChatLauncher } from '../features/messages/ChatLauncher'
import { clearUploads } from '../features/viewer/fileStore'
import { ViewerProvider } from '../features/viewer/ViewerContext'
import { EMPTY_DOCK, dockReducer } from '../features/messages/dockState'
import { MessagePopover, useUnreadMessageCount } from '../features/messages/MessagePopover'
import { NotificationPanel, useUnreadNotifCount } from '../features/notifications/NotificationPanel'
import type { NotifGroup } from '../features/notifications/notifications'
import { DISABLED_TIP } from '../features/tasks/labels'
import { makeCtx, pinnedCounts } from '../features/tasks/selectors'
import { LAST_VIEW_KEY } from '../features/tasks/TaskListPage'
import { queryString } from '../features/tasks/useTaskUrlState'
import { ME } from '../mock/demoToday'
import { personById } from '../mock/directory'
import { useDispatch, useStore } from '../mock/store'
import { Avatar } from '../shared/ui/Avatar'
import { Button } from '../shared/ui/Button'
import { Modal } from '../shared/ui/Modal'
import { Popover } from '../shared/ui/Popover'
import { useClearToasts, useToast } from '../shared/ui/Toast'
import { LAUNCHER_EDGE } from '../shared/ui/windowLayout'
import { useIsMobile } from '../shared/useMediaQuery'
import { readSession } from '../shared/useSessionState'
import { DEMO_NOW_LABEL } from '../shared/format'
import { NAV_ITEMS, activeTaskSub, subsForRole, type NavItem } from './nav'
import { myRole, PERSONA_IDS, ROLE_LABELS, roleOf } from '../features/roles/roles'
import { ServerErrorOverlay } from './ServerErrorOverlay'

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
      : item.key === 'tong-quan'
        ? pathname.startsWith('/tong-quan')
        : item.key === 'nhan-su'
        ? pathname.startsWith('/don-tu')
        : item.key === 'nhan-tin'
        ? pathname.startsWith('/nhan-tin')
        : item.key === 'tai-lieu'
        ? pathname.startsWith('/tai-lieu')
        : pathname === '/chua-co' && new URLSearchParams(search).get('muc') === item.key
}

/** R-115: về đúng kiểu xem + lọc dùng gần nhất trong phiên. */
const lastTasksTarget = () => `/giao-viec${readSession(LAST_VIEW_KEY) ?? ''}`

export function AppShell() {
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const [resetOpen, setResetOpen] = useState(false)
  const [rolesOpen, setRolesOpen] = useState(false)
  const [serverDown, setServerDown] = useState(false)
  const [bellOpen, setBellOpen] = useState(false)
  const [msgOpen, setMsgOpen] = useState(false)
  /** Danh sách hội thoại nhanh mở từ nút trên thanh trên hay từ nút chat nổi (YK-047). */
  const [msgAnchor, setMsgAnchor] = useState<'top' | 'launcher'>('top')
  const [dock, dockDispatch] = useReducer(dockReducer, EMPTY_DOCK)
  const unreadMsgs = useUnreadMessageCount()
  const isActive = useIsActive()
  const dispatch = useDispatch()
  const { tasks, dependencies } = useStore()
  const unreadNotifs = useUnreadNotifCount()
  const navigate = useNavigate()
  const mobile = useIsMobile()
  const { pathname, search } = useLocation()
  const toast = useToast()
  const clearToasts = useClearToasts()
  const me = personById.get(ME)!
  const counts = useMemo(() => pinnedCounts(makeCtx(tasks, dependencies)), [tasks, dependencies])

  /** R-134: đổi người dùng hiện tại; cây giao diện mount lại (App.tsx), về /tong-quan, toast tên vai. */
  const switchPersona = (id: string) => {
    const p = personById.get(id)
    dispatch({ type: 'SET_ME', personId: id })
    navigate('/tong-quan', { replace: true })
    toast({ title: `Đang xem với vai trò ${ROLE_LABELS[roleOf(id)]}`, detail: p?.name })
  }
  const inTasks = pathname.startsWith('/giao-viec')
  const activeSub = inTasks ? activeTaskSub(search) : null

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
    setBellOpen(false)
    setMsgOpen(false)
    dockDispatch({ type: 'CLEAR' })
    clearAvatarImages()
    clearUploads()
    // R-119/R-137: Reset đóng hết khung chat và đưa panel/khung chat về vị trí mặc định.
    try {
      Object.keys(sessionStorage).filter((k) => k.startsWith('sp007.win.')).forEach((k) => sessionStorage.removeItem(k))
    } catch {
      /* bỏ qua */
    }
    navigate('/giao-viec', { replace: true })
    toast({ title: 'Đã khôi phục dữ liệu demo' })
  }, [dispatch, navigate, toast, clearToasts])

  /** R-114: mở việc ở panel 002 (giữ lọc đang có nếu đang ở danh sách) hoặc mở hội thoại. */
  const openNotification = (g: NotifGroup) => {
    setBellOpen(false)
    if (g.taskId) {
      const p = new URLSearchParams(inTasks ? search : '')
      p.set('viec', g.taskId)
      p.delete('tab')
      navigate(`/giao-viec?${queryString(p)}`)
    } else if (g.leaveId) {
      navigate(`/don-tu?don=${g.leaveId}`)
    } else if (g.convId) {
      dispatch({ type: 'OPEN_CONV', convId: g.convId })
      navigate(`/nhan-tin?hoi-thoai=${g.convId}`)
    }
  }

  // Mobile: mở danh sách tin nhắn / thông báo thì thu nhỏ khung chat đang mở để panel không bị che.
  useEffect(() => {
    if (!mobile || !(msgOpen || bellOpen) || dock.chats.length === 0) return
    dockDispatch({ type: 'MINIMISE', id: dock.chats[dock.chats.length - 1] })
  }, [mobile, msgOpen, bellOpen, dock.chats])

  // R-139: "Nhắn tin" từ thẻ người mở khung chat nổi với người đó (tạo hội thoại 1-1 nếu chưa có).
  const { conversations } = useStore()
  useEffect(() => {
    const onChat = (e: Event) => {
      const detail = (e as CustomEvent<{ personId: string; prefillMessageId?: string }>).detail
      const personId = detail.personId
      const existing = conversations.find((c) => c.kind === 'RIENG' && c.memberIds.includes(personId))
      const id = existing?.id ?? `C-${personId}`
      if (!existing) dispatch({ type: 'ENSURE_DM', personId })
      if (dock.chats.length === 0 && !document.querySelector('aside[data-panel]')) {
        try {
          sessionStorage.removeItem(`sp007.win.chat.${id}`)
        } catch {
          /* bỏ qua */
        }
      }
      if (detail.prefillMessageId) setPrefill(id, detail.prefillMessageId)
      dispatch({ type: 'OPEN_CONV', convId: id })
      dockDispatch({ type: 'OPEN', id })
      setMsgOpen(false)
    }
    window.addEventListener(OPEN_CHAT_EVENT, onChat)
    return () => window.removeEventListener(OPEN_CHAT_EVENT, onChat)
  }, [conversations, dispatch, dock.chats])

  // R-123: thẻ "Nhắc tôi chưa đọc" ở Tổng quan mở panel Thông báo.
  useEffect(() => {
    const open = () => {
      setMsgOpen(false)
      setBellOpen(true)
    }
    window.addEventListener(OPEN_BELL_EVENT, open)
    return () => window.removeEventListener(OPEN_BELL_EVENT, open)
  }, [])

  // R-100: lớp phủ lỗi che cả thanh trên, nên không để panel thông báo mở phía sau.
  useEffect(() => {
    if (serverDown) setBellOpen(false)
  }, [serverDown])

  /** R-119: mở một hội thoại thành khung chat nổi, không rời trang đang làm. */
  const forgetChatRect = (id: string) => {
    // Không cửa sổ nổi nào đang hiện: chat mới luôn mở ở dưới–phải, bỏ vị trí đã kéo trước đó.
    if (dock.chats.length === 0 && !document.querySelector('aside[data-panel]')) {
      try {
        sessionStorage.removeItem(`sp007.win.chat.${id}`)
      } catch {
        /* bỏ qua */
      }
    }
  }
  const openChat = (id: string) => {
    forgetChatRect(id)
    dispatch({ type: 'OPEN_CONV', convId: id })
    dockDispatch({ type: 'OPEN', id })
    setMsgOpen(false)
  }
  const expandChat = (id: string) => {
    dispatch({ type: 'OPEN_CONV', convId: id })
    dockDispatch({ type: 'CLOSE', id })
    navigate(`/nhan-tin?hoi-thoai=${id}`)
  }
  const onMessagesButton = () => {
    setBellOpen(false)
    if (pathname.startsWith('/nhan-tin')) {
      // Đang ở Nhắn tin: chỉ đưa về đầu danh sách.
      setMsgOpen(false)
      document.querySelector<HTMLElement>('ul[aria-label="Hội thoại"]')?.scrollTo({ top: 0 })
      document.querySelector<HTMLElement>('input[aria-label="Tìm hội thoại"]')?.focus()
      return
    }
    if (msgOpen && msgAnchor !== 'top') {
      setMsgAnchor('top')
      return
    }
    setMsgAnchor('top')
    setMsgOpen((o) => !o)
  }
  /** YK-047: nút chat nổi: bấm mở/đóng cùng danh sách, neo phía trên nút. */
  const onLauncher = () => {
    setBellOpen(false)
    if (msgOpen && msgAnchor !== 'launcher') {
      setMsgAnchor('launcher')
      return
    }
    setMsgAnchor('launcher')
    setMsgOpen((o) => !o)
  }
  const msgPopover = (placement: 'below' | 'above') => (
    <MessagePopover
      placement={placement}
      onClose={() => setMsgOpen(false)}
      onPick={(c) => openChat(c.id)}
      onOpenPage={() => {
        setMsgOpen(false)
        navigate('/nhan-tin')
      }}
    />
  )
  // YK-047: ẩn nút chat nổi ở trang Nhắn tin (như Bitrix24) và trên điện thoại khi sheet danh sách / sheet chat đang mở.
  const lastChat = dock.chats[dock.chats.length - 1]
  const mobileChatOpen = mobile && !!lastChat && !dock.min.includes(lastChat)
  const mobileChatMin = mobile && !!lastChat && dock.min.includes(lastChat)
  const launcherShown = !pathname.startsWith('/nhan-tin') && !(mobile && (msgOpen || mobileChatOpen))
  // Mobile: trên thanh điều hướng dưới (56px), hoặc trên thanh chat thu nhỏ (đáy 64 + cao 40).
  const launcherBottom = !mobile ? LAUNCHER_EDGE : mobileChatMin ? 104 + 12 : 56 + LAUNCHER_EDGE

  const rowClass = (active: boolean, extra = '') =>
    `flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium ${active ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700 hover:bg-slate-100'} ${extra}`

  return (
    <ViewerProvider>
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="relative z-[45] flex h-14 shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-3 md:px-4">
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? 'Mở thanh bên' : 'Thu thanh bên'}
          className="hidden rounded p-2 text-slate-600 hover:bg-slate-100 md:block"
        >
          {collapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
        </button>
        <span className="min-w-0 truncate whitespace-nowrap text-base font-bold text-indigo-700">dnso</span>
        <div className="relative ml-4 hidden max-w-md flex-1 md:block">
          <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            disabled
            title={DISABLED_TIP}
            placeholder="Tìm kiếm chung"
            className="h-9 w-full cursor-not-allowed rounded-md border border-slate-200 bg-slate-50 pl-9 text-sm"
          />
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <div className="relative">
            <button
              type="button"
              data-msg-btn
              aria-label="Tin nhắn"
              aria-expanded={msgOpen}
              onClick={onMessagesButton}
              className="relative rounded p-2 text-slate-600 hover:bg-slate-100"
            >
              <MessageSquare size={20} />
              {unreadMsgs > 0 && (
                <span data-msg-count className="absolute right-0.5 top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white">
                  {unreadMsgs}
                </span>
              )}
            </button>
            {msgOpen && (mobile || msgAnchor === 'top') && msgPopover('below')}
          </div>
          <div className="relative">
            <button
              type="button"
              data-bell
              aria-label="Thông báo"
              aria-expanded={bellOpen}
              onClick={() => setBellOpen((o) => !o)}
              className="relative rounded p-2 text-slate-600 hover:bg-slate-100"
            >
              <Bell size={20} />
              {unreadNotifs > 0 && (
                <span data-bell-count className="absolute right-0.5 top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                  {unreadNotifs}
                </span>
              )}
            </button>
            {bellOpen && <NotificationPanel onClose={() => setBellOpen(false)} onOpen={openNotification} />}
          </div>
          <span className="inline-flex">
            <Button size="sm" onClick={() => setResetOpen(true)} className="rounded-r-none">
              <RotateCcw size={14} />
              Reset demo
            </Button>
            <Popover
              align="right"
              width={220}
              trigger={({ toggle: t }) => (
                <Button size="sm" aria-label="Tuỳ chọn demo" onClick={t} className="rounded-l-none border-l-0 px-1.5">
                  <ChevronDown size={14} />
                </Button>
              )}
            >
              {(close) => (
                <ul>
                  <li data-sim-date className="px-2 py-1.5 text-xs font-medium text-slate-500">Ngày mô phỏng: {DEMO_NOW_LABEL}</li>
                  <li>
                    <button type="button" data-role-menu aria-expanded={rolesOpen} onClick={() => setRolesOpen((o) => !o)} className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-sm hover:bg-slate-100">
                      Xem với vai trò <ChevronRight size={14} className={rolesOpen ? 'rotate-90' : ''} />
                    </button>
                    {rolesOpen && (
                      <ul className="mb-1 ml-2 border-l border-slate-200 pl-1">
                        {PERSONA_IDS.map((id) => {
                          const p = personById.get(id)!
                          return (
                            <li key={id}>
                              <button type="button" data-persona={id} aria-pressed={id === ME} onClick={() => { close(); switchPersona(id) }} className={`w-full rounded px-2 py-1.5 text-left text-sm hover:bg-slate-100 ${id === ME ? 'font-semibold text-indigo-700' : ''}`}>
                                {ROLE_LABELS[roleOf(id)]} · {p.name}
                                <span className="block text-xs font-normal text-slate-500">{p.titleShort}</span>
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </li>
                  <li>
                    <button
                      type="button"
                      data-fire-reminders
                      className="w-full rounded px-2 py-1.5 text-left text-sm hover:bg-slate-100"
                      onClick={() => {
                        close()
                        dispatch({ type: 'FIRE_REMINDERS' })
                        toast({ title: 'Đến giờ nhắc: các tin đã đặt nhắc hiện trong Thông báo' })
                      }}
                    >
                      Đến giờ nhắc
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      className="w-full rounded px-2 py-1.5 text-left text-sm hover:bg-slate-100"
                      onClick={() => {
                        close()
                        setServerDown(true)
                      }}
                    >
                      Mô phỏng lỗi máy chủ
                    </button>
                  </li>
                </ul>
              )}
            </Popover>
          </span>
          <div className="hidden items-center gap-2 md:flex">
            <PersonName id={me.id} variant="row" size={32} />
          </div>
          {/* R-130: tên tổ chức nằm ở menu tài khoản, thanh trên chỉ có tên ứng dụng */}
          <Popover
            align="right"
            width={260}
            trigger={({ toggle: t }) => (
              <button type="button" data-account-menu aria-label="Menu tài khoản" onClick={t} className="inline-flex items-center gap-0.5 rounded p-1 text-slate-600 hover:bg-slate-100">
                <span className="md:hidden"><Avatar name={me.name} id={me.id} size={32} /></span>
                <ChevronDown size={14} className="hidden md:block" />
              </button>
            )}
          >
            {() => (
              <div data-account-panel className="text-sm">
                <p data-org-name className="border-b border-slate-200 px-2 pb-2 text-xs font-semibold text-slate-500">Trung tâm ĐMST Thanh Hóa</p>
                <div className="px-2 pt-2">
                  <p className="font-semibold">{me.name}</p>
                  <p className="text-xs text-slate-600">{me.titleShort}</p>
                  <p className="text-xs text-slate-500">{ROLE_LABELS[myRole()]}</p>
                </div>
              </div>
            )}
          </Popover>
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        <nav aria-label="Điều hướng chính" className={`hidden shrink-0 flex-col gap-1 overflow-y-auto border-r border-slate-200 bg-white p-2 md:flex ${collapsed ? 'w-16' : 'w-60'}`}>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const isTasks = item.key === 'giao-viec'
            return (
              <div key={item.key}>
                <NavLink
                  to={isTasks ? lastTasksTarget() : item.to}
                  onClick={isTasks ? (e) => { e.preventDefault(); navigate(lastTasksTarget()) } : undefined}
                  title={collapsed ? item.label : undefined}
                  className={rowClass(isActive(item), collapsed ? 'justify-center px-0' : '')}
                >
                  <Icon size={20} />
                  {!collapsed && item.label}
                </NavLink>
                {item.subs && !collapsed && (
                  <ul aria-label={item.label} className="mb-1 ml-5 mt-0.5 space-y-0.5 border-l border-slate-200 pl-2">
                    {item.subs.map((s) => (
                      <li key={s.to}>
                        <NavLink to={s.to} className={({ isActive: on }) => `flex h-8 items-center rounded-md px-2 text-sm ${on ? 'bg-indigo-50 font-medium text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`}>
                          {s.label}
                        </NavLink>
                      </li>
                    ))}
                  </ul>
                )}
                {isTasks && !collapsed && (
                  <ul aria-label="Quản lý công việc" className="mb-1 ml-5 mt-0.5 space-y-0.5 border-l border-slate-200 pl-2">
                    {subsForRole(myRole()).map((s) => {
                      const count = s.key === 'cho-duyet' ? counts.approve : s.key === 'qua-han' ? counts.overdue : s.key === 'phong-toi' ? counts.unit : null
                      return (
                        <li key={s.key}>
                          <NavLink
                            to={`/giao-viec${s.search}`}
                            data-sub={s.key}
                            className={`flex h-8 items-center gap-2 rounded-md px-2 text-sm ${activeSub === s.key ? 'bg-indigo-50 font-medium text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`}
                          >
                            <span className="flex-1 truncate">{s.label}</span>
                            {count !== null && <span className="rounded-full bg-slate-200 px-1.5 text-xs font-semibold text-slate-700">{count}</span>}
                          </NavLink>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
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
              to={item.key === 'giao-viec' ? lastTasksTarget() : item.to}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                isActive(item) ? 'text-indigo-700' : 'text-slate-500'
              }`}
            >
              <Icon size={20} />
              {item.short ?? item.label}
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
      <ChatDock dock={dock} dispatch={dockDispatch} onExpand={expandChat} launcherShown={launcherShown} />
      {launcherShown && (
        <ChatLauncher count={unreadMsgs} open={msgOpen && msgAnchor === 'launcher'} onToggle={onLauncher} bottom={launcherBottom}>
          {msgOpen && !mobile && msgAnchor === 'launcher' && msgPopover('above')}
        </ChatLauncher>
      )}
      {serverDown && <ServerErrorOverlay onRetry={() => setServerDown(false)} />}
    </div>
    </ViewerProvider>
  )
}
