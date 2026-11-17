import { Eye, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { useContextMenu, type MenuItem } from '../../shared/ui/ContextMenu'

/**
 * R-149: dòng tệp đính kèm trong form (Giao việc, Gửi đơn) hoặc trong đơn: chuột phải có "Xem" đứng đầu,
 * "Bỏ tệp" (nếu có) đứng cuối, chữ đỏ.
 */
export function ViewableRow({ onView, onRemove, extra = [], className, children, ...data }: { onView: () => void; onRemove?: () => void; extra?: MenuItem[]; className: string; children: ReactNode } & Record<`data-${string}`, string>) {
  const cm = useContextMenu(() => [
    { label: 'Xem', icon: <Eye size={14} />, shortcut: 'Enter', onClick: onView },
    ...extra,
    ...(onRemove ? [{ separator: true as const }, { label: 'Bỏ tệp', icon: <Trash2 size={14} />, danger: true, onClick: onRemove }] : []),
  ])
  return (
    <li {...data} onContextMenu={cm.onContextMenu} onKeyDown={cm.onKeyDown} className={className}>
      {children}
      {cm.menu}
    </li>
  )
}

/** Nút "Xem" nhỏ cạnh tên tệp. */
export function ViewButton({ name, onView }: { name: string; onView: () => void }) {
  return (
    <button type="button" aria-label={`Xem ${name}`} title="Xem" onClick={onView} className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-indigo-700">
      <Eye size={14} />
    </button>
  )
}
