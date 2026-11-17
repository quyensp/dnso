import { Avatar } from '../../../shared/ui/Avatar'
import type { MentionCandidate } from '../selectors'

/** R-83: danh sách @ nổi phía trên ô soạn. Phím điều khiển do MessageComposer xử lý. */
export function MentionPicker({
  items,
  index,
  onPick,
  onHover,
}: {
  items: MentionCandidate[]
  index: number
  onPick: (c: MentionCandidate) => void
  onHover: (i: number) => void
}) {
  return (
    <ul role="listbox" aria-label="Nhắc tên" className="absolute bottom-full left-0 right-0 z-10 mb-1 max-h-56 overflow-y-auto rounded-lg border border-slate-300 bg-white py-1 shadow-lg">
      {items.map((c, i) => (
        <li key={c.id} role="option" aria-selected={i === index}>
          {(i === 0 || items[i - 1].related !== c.related) && (
            <p className="px-3 pb-0.5 pt-1.5 text-[11px] font-semibold uppercase text-slate-400">{c.related ? 'Liên quan đến việc' : 'Mọi người'}</p>
          )}
          <button
            type="button"
            // mousedown để không làm ô soạn mất focus trước khi chọn
            onMouseDown={(e) => {
              e.preventDefault()
              onPick(c)
            }}
            onMouseEnter={() => onHover(i)}
            className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm ${i === index ? 'bg-indigo-50' : ''}`}
          >
            <Avatar name={c.name} id={c.id} size={22} />
            <span className="font-medium">{c.name}</span>
            <span className="truncate text-xs text-slate-500">{c.title}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
