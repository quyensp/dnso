import { Pin, Search, Users } from 'lucide-react'
import { personName } from '../../mock/directory'
import type { Conversation } from '../../mock/types'
import { Avatar } from '../../shared/ui/Avatar'
import { ConvMenuLi } from './ConvMenuLi'
import { CONV_FILTER_LABELS, rowTime, type ConvFilter, type ConvRow } from './conversations'

/** R-110: cột trái của Nhắn tin. */
export function ConversationList({
  rows,
  selectedId,
  filter,
  unread,
  q,
  onFilter,
  onQuery,
  onSelect,
}: {
  rows: ConvRow[]
  selectedId: string | null
  filter: ConvFilter
  unread: Record<ConvFilter, number>
  q: string
  onFilter: (f: ConvFilter) => void
  onQuery: (q: string) => void
  onSelect: (c: Conversation) => void
}) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div className="space-y-2 border-b border-slate-200 p-3">
        <div className="relative">
          <Search size={16} className="absolute left-2.5 top-2.5 text-slate-400" />
          <input value={q} onChange={(e) => onQuery(e.target.value)} placeholder="Tìm hội thoại" aria-label="Tìm hội thoại" className="h-9 w-full rounded-md border border-slate-300 pl-8 pr-2 text-sm" />
        </div>
        <div role="tablist" aria-label="Lọc hội thoại" className="flex gap-1">
          {(Object.keys(CONV_FILTER_LABELS) as ConvFilter[]).map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              type="button"
              onClick={() => onFilter(f)}
              className={`inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-md text-sm font-medium ${filter === f ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
            >
              {CONV_FILTER_LABELS[f]}
              {unread[f] > 0 && <span className={`rounded-full px-1.5 text-xs ${filter === f ? 'bg-white/25' : 'bg-indigo-600 text-white'}`}>{unread[f]}</span>}
            </button>
          ))}
        </div>
      </div>
      <ul aria-label="Hội thoại" className="min-h-0 flex-1 overflow-y-auto">
        {rows.length === 0 && <li className="p-4 text-center text-sm text-slate-500">Không có hội thoại</li>}
        {rows.map(({ conv, last }) => (
          <ConvMenuLi key={conv.id} conv={conv} data-conv-id={conv.id} onOpen={() => onSelect(conv)}>
            <button
              type="button"
              onClick={() => onSelect(conv)}
              className={`flex w-full items-center gap-3 border-b border-slate-100 px-3 py-2.5 text-left hover:bg-slate-50 ${selectedId === conv.id ? 'bg-indigo-50' : ''}`}
            >
              {conv.kind === 'NHOM' ? (
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600" aria-label="Nhóm"><Users size={18} /></span>
              ) : (
                <Avatar name={conv.name} id={conv.memberIds.find((m) => personName(m) === conv.name)} size={36} />
              )}
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1">
                  {conv.pinned && <Pin size={12} className="shrink-0 text-indigo-600" aria-label="Đã ghim" />}
                  <span className={`truncate text-sm ${conv.unread ? 'font-bold' : 'font-medium'}`}>{conv.name}</span>
                  <span className="ml-auto shrink-0 text-xs text-slate-400">{last ? rowTime(last.at) : ''}</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="truncate text-xs text-slate-500">{last ? `${personName(last.authorId)}: ${last.recalled ? 'Tin đã được thu hồi' : last.text}` : 'Chưa có tin'}</span>
                  {conv.unread > 0 && <span className="ml-auto shrink-0 rounded-full bg-indigo-600 px-1.5 text-xs font-semibold text-white">{conv.unread}</span>}
                </span>
              </span>
            </button>
          </ConvMenuLi>
        ))}
      </ul>
    </div>
  )
}
