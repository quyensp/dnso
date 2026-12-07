import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { LeavePage } from '../features/hr/LeavePage'
import { DocsPage } from '../features/docs/DocsPage'
import { HomePage } from '../features/home/HomePage'
import { MessagesPage } from '../features/messages/MessagesPage'
import { TaskListPage } from '../features/tasks/TaskListPage'
import { AppShell } from './AppShell'
import { PlaceholderPage } from './PlaceholderPage'

/** R-33: route lạ → trang "Chưa có trong bản demo" với tên mục. */
function UnknownRoute() {
  const { pathname } = useLocation()
  return <Navigate to={`/chua-co?muc=${encodeURIComponent(pathname.replace(/^\//, ''))}`} replace />
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<Navigate to="/tong-quan" replace />} />
        <Route path="/tong-quan" element={<HomePage />} />
        <Route path="/giao-viec" element={<TaskListPage />} />
        <Route path="/don-tu" element={<LeavePage />} />
        <Route path="/nhan-tin" element={<MessagesPage />} />
        <Route path="/tai-lieu" element={<DocsPage />} />
        <Route path="/chua-co" element={<PlaceholderPage />} />
        <Route path="*" element={<UnknownRoute />} />
      </Route>
    </Routes>
  )
}
