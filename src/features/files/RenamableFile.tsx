import { useEffect, useRef, useState, type ReactNode } from 'react'
import { NAME_MAX, nameIssue } from './naming'

const link = 'font-medium text-indigo-700 hover:underline'

/**
 * R-150: tên tệp sau khi tự đổi theo quy tắc v02 (kiểu gợi ý tên lúc tải lên của Bitrix24 / Google Drive / SharePoint):
 * hiện tên mới, dòng nhỏ "Đã đổi tên theo quy tắc · Tên gốc: …", hai thao tác Sửa tên (sửa tại chỗ, đếm x/32, cảnh báo
 * vàng nhưng không chặn) và Giữ tên gốc. Tên gốc đã đúng quy tắc thì không hiện gì thêm.
 */
export function RenamableFile({
  name,
  originalName,
  ruleName,
  onRename,
  children,
}: {
  name: string
  originalName?: string
  ruleName?: string
  onRename: (name: string) => void
  /** Phần hiển thị tên (thường là nút mở trình xem). */
  children: ReactNode
}) {
  const [editing, setEditing] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)

  // Esc trong ô sửa chỉ huỷ sửa, không đóng hộp thoại / form phía sau (bắt trước ở window, pha capture).
  useEffect(() => {
    if (editing === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && e.target === input.current) {
        e.stopPropagation()
        e.preventDefault()
        setEditing(null)
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [editing])

  const commit = () => {
    if (editing !== null && editing.trim()) onRename(editing.trim())
    setEditing(null)
  }

  if (editing !== null) {
    const issue = nameIssue(editing.trim())
    return (
      <div data-rename-edit className="min-w-0 flex-1 basis-[calc(100%-2rem)] sm:basis-48">
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={input}
            autoFocus
            value={editing}
            aria-label="Tên tệp"
            onChange={(e) => setEditing(e.target.value)}
            onFocus={(e) => {
              const v = e.currentTarget.value
              const dot = v.lastIndexOf('.')
              e.currentTarget.setSelectionRange(0, dot > 0 ? dot : v.length)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                commit()
              }
            }}
            className={`h-8 min-w-0 flex-1 basis-40 rounded border bg-white px-1.5 text-xs ${issue ? 'border-amber-400' : 'border-slate-300'}`}
          />
          <span data-name-counter className={`text-[11px] tabular-nums ${editing.trim().length > NAME_MAX ? 'font-semibold text-amber-700' : 'text-slate-500'}`}>
            {editing.trim().length}/{NAME_MAX}
          </span>
          <button type="button" onClick={commit} className={`text-xs ${link}`}>Xong</button>
          <button type="button" onClick={() => setEditing(null)} className="text-xs text-slate-600 hover:underline">Huỷ</button>
        </div>
        {issue && <p data-name-hint className="mt-0.5 text-[11px] text-amber-700">{issue}. Vẫn lưu được.</p>}
      </div>
    )
  }

  const renamed = !!originalName && !!ruleName && ruleName !== originalName
  const issue = renamed && name !== ruleName ? nameIssue(name) : null
  return (
    <div className="min-w-0 flex-1 basis-[calc(100%-2rem)] sm:basis-40">
      {children}
      {renamed && (
        <p data-rename-note className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
          <span className="min-w-0 break-all">
            {name === originalName ? `Đang giữ tên gốc · Theo quy tắc: ${ruleName}` : `${name === ruleName ? 'Đã đổi tên theo quy tắc' : 'Tên tự đặt'} · Tên gốc: ${originalName}`}
          </span>
          <button type="button" onClick={() => setEditing(name)} className={link}>Sửa tên</button>
          {name !== originalName ? (
            <button type="button" onClick={() => onRename(originalName)} className={link}>Giữ tên gốc</button>
          ) : (
            <button type="button" onClick={() => onRename(ruleName)} className={link}>Đổi theo quy tắc</button>
          )}
        </p>
      )}
      {issue && <p data-name-hint className="text-[11px] text-amber-700">{issue}</p>}
    </div>
  )
}
