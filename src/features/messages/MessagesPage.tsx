import { MessageSquare } from 'lucide-react'
import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useDispatch, useStore } from '../../mock/store'
import { useIsMobile } from '../../shared/useMediaQuery'
import { ConversationList } from './ConversationList'
import { ConversationView } from './ConversationView'
import { conversationRows, unreadByFilter, type ConvFilter } from './conversations'

/** SCR-P-MSG-001 Nhắn tin (R-110…R-113). Mobile: hai màn (danh sách, hội thoại). */
export function MessagesPage() {
  const { conversations, messages } = useStore()
  const dispatch = useDispatch()
  const mobile = useIsMobile()
  const [params, setParams] = useSearchParams()
  const filter: ConvFilter = params.get('loc') === 'nhom' ? 'nhom' : params.get('loc') === 'rieng' ? 'rieng' : 'tat-ca'
  const q = params.get('q') ?? ''
  const selectedId = params.get('hoi-thoai')
  const selected = conversations.find((c) => c.id === selectedId) ?? null

  const rows = useMemo(() => conversationRows(conversations, messages, filter, q), [conversations, messages, filter, q])
  const unread = unreadByFilter(conversations)

  const set = (patch: Record<string, string | null>, replace = true) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    setParams(next, { replace })
  }

  const list = (
    <ConversationList
      rows={rows}
      selectedId={selected?.id ?? null}
      filter={filter}
      unread={unread}
      q={q}
      onFilter={(f) => set({ loc: f === 'tat-ca' ? null : f })}
      onQuery={(v) => set({ q: v || null })}
      onSelect={(c) => {
        dispatch({ type: 'OPEN_CONV', convId: c.id })
        set({ 'hoi-thoai': c.id }, false)
      }}
    />
  )

  if (mobile) {
    return (
      <div className="h-full bg-slate-50">
        {selected ? <ConversationView key={selected.id} conv={selected} onBack={() => set({ 'hoi-thoai': null }, false)} /> : list}
      </div>
    )
  }

  return (
    <div className="flex h-full bg-slate-50">
      <div className="w-[360px] shrink-0 border-r border-slate-200">{list}</div>
      <div className="min-w-0 flex-1">
        {selected ? (
          <ConversationView key={selected.id} conv={selected} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-400">
            <MessageSquare size={40} />
            <p className="text-sm">Chọn một hội thoại để xem</p>
          </div>
        )}
      </div>
    </div>
  )
}
