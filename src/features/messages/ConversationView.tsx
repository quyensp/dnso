import { ArrowLeft, Users } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ME } from '../../mock/demoToday'
import { personName } from '../../mock/directory'
import { useDispatch, useStore } from '../../mock/store'
import type { Conversation, Message } from '../../mock/types'
import { formatDateTime } from '../../shared/format'
import { useToast } from '../../shared/ui/Toast'
import { useDrafts } from '../tasks/useComposerDraft'
import { ChatDropArea } from '../tasks/components/ChatDropArea'
import { ChatScopeProvider } from '../tasks/components/ChatScope'
import { MessageComposer } from '../tasks/components/MessageComposer'
import { MessageList } from '../tasks/components/MessageList'
import { PersonName } from '../people/PersonName'
import { takePrefill } from './chatPrefill'
import { FileViewer } from '../tasks/components/FileViewer'
import { NewTaskModal } from '../tasks/NewTaskModal'
import { messagesOfConv } from '../tasks/selectors'

/** R-111, R-112: cột phải của Nhắn tin, dùng lại component tin của việc. */
export function ConversationView({ conv, onBack, actions, header }: { conv: Conversation; onBack?: () => void; actions?: ReactNode; header?: ReactNode }) {
  const { messages } = useStore()
  const dispatch = useDispatch()
  const toast = useToast()
  const navigate = useNavigate()
  const drafts = useDrafts()
  const draft = drafts.get(conv.id)
  // R-147 "Trả lời riêng": ô soạn có sẵn trích tin gốc.
  useEffect(() => {
    const mid = takePrefill(conv.id)
    const orig = mid ? messages.find((x) => x.id === mid) : undefined
    if (orig) drafts.patch(conv.id, { replyTo: orig, quote: null })
    // eslint-disable-next-line
  }, [conv.id])
  const [sentTick, setSentTick] = useState(0)
  const [creating, setCreating] = useState<Message | null>(null)
  const otherId = conv.kind === 'RIENG' ? conv.memberIds.find((m) => m !== ME) : undefined
  const [viewId, setViewId] = useState<string | null>(null)
  const { docs } = useStore()
  const convFiles = messagesOfConv(messages, conv.id).flatMap((m) => (m.attachments ?? (m.docId ? [{ docId: m.docId }] : [])).map((a) => docs.find((d) => d.id === a.docId)!).filter(Boolean))
  const viewIndex = viewId ? Math.max(0, convFiles.findIndex((d) => d.id === viewId)) : -1

  return (
    <ChatScopeProvider value={{ key: conv.id, label: conv.name, onQuote: (m, fragment) => drafts.patch(conv.id, { replyTo: m, quote: fragment }) }}>
    <ChatDropArea className="flex h-full min-h-0 flex-col bg-white" onFiles={(f) => drafts.patch(conv.id, { files: [...draft.files, ...f] })}>
      {header ?? (
      <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2">
        {onBack && (
          <button type="button" onClick={onBack} aria-label="Quay lại danh sách hội thoại" className="rounded p-1.5 text-slate-600 hover:bg-slate-100">
            <ArrowLeft size={18} />
          </button>
        )}
        <div className="min-w-0 flex-1">
          {conv.kind === 'RIENG' && otherId ? (
            <PersonName id={otherId} variant="header" size={32} />
          ) : (
            <>
              <h2 className="truncate text-base font-semibold">{conv.name}</h2>
              <p className="flex items-center gap-1 text-xs text-slate-500">
                <Users size={12} /> {`${conv.memberIds.length} thành viên`}
              </p>
            </>
          )}
        </div>
        {actions}
      </div>
      )}
      <MessageList
        list={messagesOfConv(messages, conv.id)}
        emptyText="Chưa có tin nhắn. Gửi tin đầu tiên…"
        sentTick={sentTick}
        onReply={(m) => drafts.patch(conv.id, { replyTo: m, quote: null })}
        onOpenFile={setViewId}
        createFor={(m) => ({ label: 'Tạo việc từ tin nhắn', run: () => setCreating(m) })}
        onOpenCreated={(id) => navigate(`/giao-viec?viec=${id}`)}
      />
      <MessageComposer
        target={{ convId: conv.id }}
        relatedIds={conv.memberIds}
        draft={draft}
        onDraft={(p) => drafts.patch(conv.id, p)}
        onSent={() => setSentTick((t) => t + 1)}
      />
      {viewId && convFiles.length > 0 && <FileViewer files={convFiles} index={viewIndex} onIndex={(i) => setViewId(convFiles[i].id)} onClose={() => setViewId(null)} />}
      {creating && (
        <NewTaskModal
          prefill={{
            name: creating.text.replace(/\s+/g, ' ').trim().slice(0, 80),
            description: `${creating.text.trim()}\n\nNguồn: ${conv.name} · ${formatDateTime(creating.at)}`,
            // R-127: người trong hội thoại thành người theo dõi của việc mới.
            followerIds: conv.memberIds.filter((id) => id !== ME),
          }}
          onClose={() => setCreating(null)}
          onCreated={(task) => {
            dispatch({ type: 'LINK_MESSAGE_TASK', messageId: creating.id, taskId: task.id })
            dispatch({ type: 'SYSTEM_MESSAGE', convId: conv.id, text: `${personName(ME)} đã tạo việc ${task.id} từ tin nhắn` })
            toast({ title: `Đã giao việc ${task.id}`, action: { label: 'Xem việc', onClick: () => navigate(`/giao-viec?viec=${task.id}`) } })
          }}
        />
      )}
    </ChatDropArea>
    </ChatScopeProvider>
  )
}
