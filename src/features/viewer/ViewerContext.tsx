import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import type { ViewerEntry } from './items'

export interface ViewerApi {
  /** Mở trình xem với danh sách tệp cùng ngữ cảnh (mã tài liệu hoặc Doc dựng tạm), vị trí bắt đầu và mục cần nhảy tới (YK-077). */
  openViewer: (entries: ViewerEntry[], startIndex?: number, anchor?: string) => void
}

/** Trình xem nạp động ở lần mở đầu tiên để không làm nặng gói chính. */
const DocViewer = lazy(() => import('./DocViewer').then((m) => ({ default: m.DocViewer })))

const Ctx = createContext<ViewerApi>({ openViewer: () => {} })

/** R-149: một trình xem duy nhất, mount ở app shell. */
export function ViewerProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const [state, setState] = useState<{ entries: ViewerEntry[]; index: number; anchor?: string } | null>(null)
  const opener = useRef<HTMLElement | null>(null)
  const lastFocus = useRef<HTMLElement | null>(null)

  // Nhớ phần tử có tiêu điểm gần nhất ngoài menu chuột phải, để trả tiêu điểm khi mở từ menu.
  useEffect(() => {
    const onFocus = (e: FocusEvent) => {
      const t = e.target as HTMLElement | null
      if (t && t.closest && !t.closest('[data-context-menu], [data-doc-viewer]')) lastFocus.current = t
    }
    document.addEventListener('focusin', onFocus)
    return () => document.removeEventListener('focusin', onFocus)
  }, [])

  const openViewer = useCallback((entries: ViewerEntry[], startIndex = 0, anchor?: string) => {
    if (entries.length === 0) return
    const a = document.activeElement as HTMLElement | null
    opener.current = a && a !== document.body && !a.closest('[data-context-menu]') ? a : lastFocus.current
    setState({ entries, index: Math.max(0, Math.min(startIndex, entries.length - 1)), anchor })
  }, [])

  const close = useCallback(() => {
    setState(null)
    const el = opener.current
    window.requestAnimationFrame(() => {
      if (el?.isConnected) el.focus()
    })
  }, [])

  const onIndex = useCallback((index: number) => setState((s) => (s ? { ...s, index, anchor: undefined } : s)), [])
  const onReplace = useCallback((at: number, id: string) => setState((s) => (s ? { ...s, entries: s.entries.map((e, i) => (i === at ? id : e)) } : s)), [])
  const onOpenUse = useCallback(
    (path: string) => {
      setState(null)
      navigate(path)
    },
    [navigate],
  )

  const api = useMemo(() => ({ openViewer }), [openViewer])
  return (
    <Ctx.Provider value={api}>
      {children}
      {state && (
        <Suspense fallback={null}>
          <DocViewer entries={state.entries} index={state.index} anchor={state.anchor} onIndex={onIndex} onReplace={onReplace} onOpenUse={onOpenUse} onClose={close} />
        </Suspense>
      )}
    </Ctx.Provider>
  )
}

export const useDocViewer = (): ViewerApi => useContext(Ctx)
