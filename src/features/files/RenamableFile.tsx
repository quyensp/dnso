import { useEffect, useRef, useState, type ReactNode } from 'react'
import { externalName, nameError, nameIssue, nameLimit, suggestFileName } from './naming'

const link = 'font-medium text-indigo-700 hover:underline'

/**
 * R-150: tên tệp sau khi tự đổi theo quy tắc v02 (kiểu gợi ý tên lúc tải lên của Bitrix24 / Google Drive / SharePoint):
 * hiện tên mới, dòng nhỏ "Đã đổi tên theo quy tắc · Tên gốc: …", hai thao tác Sửa tên (sửa tại chỗ, đếm ký tự; quá dài thì
 * chặn kèm nút Rút gọn, YK-079) và Giữ tên gốc. Tên gốc đã đúng quy tắc thì không hiện gì thêm.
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
    if (editing !== null && nameError(editing.trim(), originalName)) return
    if (editing !== null && editing.trim()) onRename(editing.trim())
    setEditing(null)
  }

  if (editing !== null) {
    const error = nameError(editing.trim(), originalName)
    const limit = nameLimit(editing.trim(), originalName)
    const issue = limit > 32 ? null : nameIssue(editing.trim())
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
            className={`h-8 min-w-0 flex-1 basis-40 rounded border bg-white px-1.5 text-xs ${error ? 'border-red-500' : issue ? 'border-amber-400' : 'border-slate-300'}`}
          />
          <span data-name-counter className={`text-[11px] tabular-nums ${error ? 'font-semibold text-red-700' : 'text-slate-500'}`}>
            {editing.trim().length}/{limit}
          </span>
          <button type="button" disabled={!!error} onClick={commit} className={`text-xs disabled:opacity-40 ${link}`}>Xong</button>
          <button type="button" onClick={() => setEditing(null)} className="text-xs text-slate-600 hover:underline">Huỷ</button>
        </div>
        {error ? (
          <p data-name-error role="alert" className="mt-0.5 text-[11px] text-red-700">{error}. <button type="button" onClick={() => setEditing(suggestFileName(editing))} className={link}>Rút gọn</button></p>
        ) : (
          issue && <p data-name-hint className="mt-0.5 text-[11px] text-amber-700">{issue}. Vẫn lưu được.</p>
        )}
      </div>
    )
  }

  const renamed = !!originalName && !!ruleName && ruleName !== originalName
  const kept = !!originalName && name === externalName(originalName)
  const issue = renamed && name !== ruleName && !kept ? nameIssue(name) : null
  return (
    <div className="min-w-0 flex-1 basis-[calc(100%-2rem)] sm:basis-40">
      {children}
      {renamed && (
        <p data-rename-note className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
          <span className="min-w-0 break-all">
            {kept && name === ruleName ? `Văn bản ngoài, giữ tên gốc: ${originalName}` : kept ? `Đang giữ tên gốc · Theo quy tắc: ${ruleName}` : `${name === ruleName ? 'Đã đổi tên theo quy tắc' : 'Tên tự đặt'} · Tên gốc: ${originalName}`}
          </span>
          <button type="button" onClick={() => setEditing(name)} className={link}>Sửa tên</button>
          {!kept ? (
            <button type="button" onClick={() => onRename(externalName(originalName))} className={link}>Giữ tên gốc</button>
          ) : (
            <button type="button" onClick={() => onRename(ruleName === name ? suggestFileName(originalName) : ruleName)} className={link}>Đổi theo quy tắc</button>
          )}
        </p>
      )}
      {issue && <p data-name-hint className="text-[11px] text-amber-700">{issue}</p>}
    </div>
  )
}
