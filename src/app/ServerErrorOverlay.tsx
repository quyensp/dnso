import { ServerCrash } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '../shared/ui/Button'

const AUTO_RETRY_SECONDS = 10

/**
 * R-100: lớp phủ "Máy chủ tạm thời không phản hồi". Chỉ che giao diện, không đụng URL,
 * lọc, việc đang mở hay nội dung đang soạn; Thử lại (hoặc đếm lùi 10 giây) gỡ lớp phủ.
 */
export function ServerErrorOverlay({ onRetry }: { onRetry: () => void }) {
  const [left, setLeft] = useState(AUTO_RETRY_SECONDS)

  useEffect(() => {
    const id = window.setInterval(() => setLeft((n) => n - 1), 1000)
    return () => window.clearInterval(id)
  }, [])

  // Chặn Esc ở pha capture (trước Drawer/Modal) và làm phần nền không thao tác được bằng phím.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation()
        e.preventDefault()
      }
    }
    window.addEventListener('keydown', onKey, true)
    const root = document.getElementById('root')
    root?.setAttribute('inert', '')
    return () => {
      window.removeEventListener('keydown', onKey, true)
      root?.removeAttribute('inert')
    }
  }, [])

  useEffect(() => {
    if (left <= 0) onRetry()
  }, [left, onRetry])

  return createPortal(
    <div role="alertdialog" aria-modal="true" aria-label="Lỗi máy chủ" className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/70 p-4">
      <div className="w-full max-w-sm rounded-xl bg-white p-6 text-center shadow-2xl">
        <ServerCrash size={40} className="mx-auto text-red-600" />
        <h2 className="mt-3 text-lg font-semibold">Máy chủ tạm thời không phản hồi</h2>
        <p className="mt-1 text-sm text-slate-600">Dữ liệu bạn đang xem vẫn được giữ</p>
        <Button variant="primary" className="mt-4" onClick={onRetry}>Thử lại</Button>
        <p className="mt-2 text-xs text-slate-500">Tự thử lại sau {left} giây</p>
      </div>
    </div>,
    document.body,
  )
}
