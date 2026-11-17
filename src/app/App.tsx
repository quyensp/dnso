import { BrowserRouter } from 'react-router-dom'
import { StoreProvider, useStore } from '../mock/store'
import { ToastProvider } from '../shared/ui/Toast'
import { AppRoutes } from './routes'

/** R-134: đổi vai thì mount lại cả cây giao diện để mọi chỗ tính lại theo người dùng mới (không rò state người trước). */
function RoutesForMe() {
  const { meId } = useStore()
  return <AppRoutes key={meId} />
}

export function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <ToastProvider>
          <RoutesForMe />
        </ToastProvider>
      </StoreProvider>
    </BrowserRouter>
  )
}
