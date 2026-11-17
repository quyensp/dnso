import { BrowserRouter } from 'react-router-dom'
import { StoreProvider } from '../mock/store'
import { ToastProvider } from '../shared/ui/Toast'
import { AppRoutes } from './routes'

export function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <ToastProvider>
          <AppRoutes />
        </ToastProvider>
      </StoreProvider>
    </BrowserRouter>
  )
}
