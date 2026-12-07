import { MessageSquare, ListChecks } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { ME } from '../../mock/demoToday'
import { setAvatarImage } from '../../mock/avatarStore'
import { personById, unitById } from '../../mock/directory'
import { Avatar } from '../../shared/ui/Avatar'
import { copyText } from '../../shared/clipboard'
import { useContextMenu } from '../../shared/ui/ContextMenu'
import { useToast } from '../../shared/ui/Toast'
import { gmailLine } from './identity'

export const OPEN_CHAT_EVENT = 'sp007:open-chat'

/** R-139: thẻ người, mở khi bấm tên hoặc avatar ở bất kỳ đâu. */
export function PersonCard({ id, at, onClose }: { id: string; at: { x: number; y: number }; onClose: () => void }) {
  const p = personById.get(id)
  const navigate = useNavigate()
  const ref = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [pos, setPos] = useState(at)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    setPos({ x: Math.max(8, Math.min(at.x, window.innerWidth - r.width - 8)), y: Math.max(8, Math.min(at.y, window.innerHeight - r.height - 8)) })
  }, [at.x, at.y])

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [onClose])

  if (!p) return null
  const unit = unitById.get(p.unitId)
  const act = 'inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50'
  return createPortal(
    <div ref={ref} data-person-card={id} role="dialog" aria-label={`Thẻ người: ${p.name}`} style={{ left: pos.x, top: pos.y }} className="fixed z-[85] w-[300px] rounded-lg border border-slate-200 bg-white p-3 shadow-xl">
      <div className="flex items-start gap-3">
        <Avatar name={p.name} id={p.id} size={48} />
        <div className="min-w-0">
          <p className="text-base font-semibold">{p.name}</p>
          <p className="text-sm text-slate-700" title={p.title}>{p.titleShort}</p>
          <p className="text-xs text-slate-500">{unit?.name}</p>
        </div>
      </div>
      {p.id === ME && (
        <div className="mt-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            data-avatar-input
            aria-label="Chọn ảnh đại diện"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) setAvatarImage(p.id, URL.createObjectURL(f))
              e.target.value = ''
            }}
          />
          <button type="button" onClick={() => fileRef.current?.click()} className="text-xs font-medium text-indigo-700 hover:underline">
            Đổi ảnh đại diện
          </button>
        </div>
      )}
      <dl className="mt-2 space-y-0.5 text-xs text-slate-600">
        <div><dt className="inline font-semibold">Tên đăng nhập: </dt><dd className="inline">@{p.username}</dd></div>
        <div><dt className="inline font-semibold">{p.email ? 'E-mail' : 'Gmail'}: </dt><dd className="inline break-all">{p.email ?? gmailLine(p)}</dd></div>
        <div><dt className="inline font-semibold">Mã nhân viên: </dt><dd className="inline">{p.staffCode}</dd></div>
      </dl>
      <div className="mt-3 flex flex-wrap gap-2">
        {p.id !== ME && (
          <button
            type="button"
            onClick={() => {
              onClose()
              window.dispatchEvent(new CustomEvent(OPEN_CHAT_EVENT, { detail: { personId: p.id } }))
            }}
            className={act}
          >
            <MessageSquare size={14} /> Nhắn tin
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            onClose()
            navigate(`/giao-viec?loc=owner:${p.id}`)
          }}
          className={act}
        >
          <ListChecks size={14} /> Xem việc của người này
        </button>
      </div>
    </div>,
    document.body,
  )
}

export type PersonVariant = 'row' | 'chip' | 'inline' | 'picker' | 'approver' | 'header' | 'avatar'

/**
 * R-139: component dùng chung hiển thị một người ở mọi nơi.
 * - row: avatar + Họ tên + dòng phụ phòng ban. - chip: avatar + Họ tên, tooltip phòng ban.
 * - inline: chỉ Họ tên (người gửi tin, nhắc tên, thông báo). - picker: dòng phụ "Chức danh · Phòng ban".
 * - approver: "Họ tên · Chức danh". - header: Họ tên + chức danh nhỏ bên dưới (đầu hội thoại 1-1).
 * Chức danh chỉ hiện ở picker, approver, header và thẻ người (Slack/Teams/Jira), còn lại chỉ qua tooltip/thẻ người.
 * `interactive=false` khi nằm trong một nút khác (dòng chọn người).
 */
export function PersonName({
  id,
  variant = 'chip',
  size = 24,
  interactive = true,
  prefix,
  showAvatar = true,
  className = '',
}: {
  id: string
  variant?: PersonVariant
  size?: number
  interactive?: boolean
  prefix?: string
  /** false khi avatar đã nằm ngay cạnh (vd cột avatar của tin nhắn). */
  showAvatar?: boolean
  className?: string
}) {
  const p = personById.get(id)
  const [card, setCard] = useState<{ x: number; y: number } | null>(null)
  const navigate = useNavigate()
  const toast = useToast()
  const cm = useContextMenu(() => [
    ...(id !== ME ? [{ label: 'Nhắn tin', onClick: () => window.dispatchEvent(new CustomEvent(OPEN_CHAT_EVENT, { detail: { personId: id } })) }] : []),
    { label: 'Xem việc của người này', onClick: () => navigate(`/giao-viec?loc=owner:${id}`) },
    { label: 'Sao chép username', onClick: async () => toast({ title: (await copyText(p?.username ?? '')) ? `Đã sao chép @${p?.username}` : 'Bôi đen để sao chép' }) },
  ])
  if (!p) return <span className={className}>{id}</span>
  const unit = unitById.get(p.unitId)?.name ?? ''
  const open = (e: React.MouseEvent) => {
    e.stopPropagation()
    const r = e.currentTarget.getBoundingClientRect()
    setCard({ x: r.left, y: r.bottom + 6 })
  }
  const trigger = (children: ReactNode, title: string, cls = 'min-w-0') =>
    interactive ? (
      <button type="button" data-person={id} title={title} onClick={open} className={`inline-flex ${cls} items-center gap-1.5 text-left hover:underline`}>
        {children}
      </button>
    ) : (
      <span data-person={id} title={title} className={`inline-flex ${cls} items-center gap-1.5`}>
        {children}
      </span>
    )
  let body: ReactNode
  switch (variant) {
    case 'avatar':
      body = trigger(<Avatar name={p.name} id={p.id} size={size} />, unit, 'shrink-0')
      break
    case 'inline':
      body = trigger(
        <>
          {showAvatar && <Avatar name={p.name} id={p.id} size={Math.min(size, 20)} />}
          <span className="truncate font-medium">{prefix}{p.name}</span>
        </>,
        unit,
      )
      break
    case 'approver':
      body = trigger(
        <>
          <Avatar name={p.name} id={p.id} size={20} />
          <span className="truncate" title={`${p.name} · ${p.title}`}>
            {prefix}
            {p.name} · {p.titleShort}
          </span>
        </>,
        `${p.name} · ${p.title}`,
      )
      break
    case 'row':
      body = (
        <span className="inline-flex min-w-0 items-center gap-2">
          {trigger(<Avatar name={p.name} id={p.id} size={size} />, unit, 'shrink-0')}
          <span className="min-w-0">
            {trigger(<span className="block truncate text-sm font-medium">{p.name}</span>, unit)}
            <span className="block truncate text-xs text-slate-500" title={unit}>{unit}</span>
          </span>
        </span>
      )
      break
    case 'picker':
      body = (
        <span className="inline-flex min-w-0 items-center gap-2" title={`${p.title} · ${unit}`}>
          <Avatar name={p.name} id={p.id} size={size} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">{p.name}</span>
            <span className="block truncate text-xs text-slate-500">{p.titleShort} · {unit}</span>
          </span>
        </span>
      )
      break
    case 'header':
      body = (
        <span className="inline-flex min-w-0 items-center gap-2">
          {trigger(<Avatar name={p.name} id={p.id} size={size} />, unit, 'shrink-0')}
          <span className="min-w-0">
            {trigger(<span className="block truncate text-base font-semibold">{p.name}</span>, unit)}
            <span className="block truncate text-xs text-slate-500" title={p.title}>{p.titleShort}</span>
          </span>
        </span>
      )
      break
    default:
      body = trigger(
        <>
          <Avatar name={p.name} id={p.id} size={size} />
          <span className="truncate">{p.name}</span>
        </>,
        unit,
      )
  }
  return (
    <span data-person-name={id} onContextMenu={interactive ? cm.onContextMenu : undefined} className={`inline-flex min-w-0 max-w-full ${className}`}>
      {body}
      {cm.menu}
      {card && <PersonCard id={id} at={card} onClose={() => setCard(null)} />}
    </span>
  )
}
