import { X } from 'lucide-react'
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'

export interface ToastInput {
  title: string
  detail?: string
  action?: { label: string; onClick: () => void }
}

interface ToastItem extends ToastInput {
  key: number
}

const ToastCtx = createContext<(t: ToastInput) => void>(() => {})
const ClearCtx = createContext<() => void>(() => {})

/** YK-045: desktop toast nằm bên trái cột nút chat nổi (right 80px), không che nút và bong bóng; mobile xem index.css. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const counter = useRef(0)

  const dismiss = useCallback((key: number) => setItems((xs) => xs.filter((x) => x.key !== key)), [])

  const show = useCallback(
    (t: ToastInput) => {
      const key = ++counter.current
      setItems((xs) => [...xs, { ...t, key }])
      window.setTimeout(() => dismiss(key), 7000)
    },
    [dismiss],
  )

  const value = useMemo(() => show, [show])
  const clear = useCallback(() => setItems([]), [])

  return (
    <ToastCtx.Provider value={value}>
      <ClearCtx.Provider value={clear}>
      {children}
      <div aria-live="polite" className="toast-stack pointer-events-none fixed bottom-20 right-4 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2 md:bottom-4 md:right-20">
        {items.map((t) => (
          <div key={t.key} role="status" className="pointer-events-auto flex items-start gap-3 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{t.title}</p>
              {t.detail && <p className="mt-0.5 text-slate-300">{t.detail}</p>}
              {t.action && (
                <button
                  type="button"
                  className="mt-2 rounded bg-white/15 px-2 py-1 text-xs font-semibold hover:bg-white/25"
                  onClick={() => {
                    t.action?.onClick()
                    dismiss(t.key)
                  }}
                >
                  {t.action.label}
                </button>
              )}
            </div>
            <button type="button" aria-label="Đóng thông báo" className="text-slate-400 hover:text-white" onClick={() => dismiss(t.key)}>
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
      </ClearCtx.Provider>
    </ToastCtx.Provider>
  )
}

export const useToast = () => useContext(ToastCtx)
export const useClearToasts = () => useContext(ClearCtx)
