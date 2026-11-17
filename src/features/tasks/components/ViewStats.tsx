import type { StatCard } from '../viewStats'
import type { Filters } from '../selectors'

/** R-120: hàng 3 thẻ số dưới thanh công cụ, cùng kiểu ở mọi kiểu xem. Bấm thẻ = bật/tắt lọc. */
export function ViewStats({ cards, onApply }: { cards: StatCard[]; onApply: (f: Filters) => void }) {
  return (
    <div data-view-stats className="grid grid-cols-3 gap-2 border-b border-slate-200 bg-white px-3 py-2 md:px-5 md:[padding-right:calc(var(--panel-pad,0px)+1.25rem)]">
      {cards.map((c) => {
        const body = (
          <>
            <span className="block text-2xl font-bold leading-none">{c.count}</span>
            <span className="mt-1 block truncate text-xs font-medium text-slate-600">{c.label}</span>
          </>
        )
        const cls = `rounded-lg border px-3 py-2 text-left ${c.on ? 'border-indigo-600 bg-indigo-50 text-indigo-900' : 'border-slate-200 bg-slate-50'}`
        return c.next ? (
          <button key={c.key} type="button" data-stat={c.key} aria-pressed={c.on} onClick={() => onApply(c.next!)} className={`${cls} hover:border-indigo-400`}>
            {body}
          </button>
        ) : (
          <div key={c.key} data-stat={c.key} className={cls}>{body}</div>
        )
      })}
    </div>
  )
}
