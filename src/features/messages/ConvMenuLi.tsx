import type { ReactNode } from 'react'
import { useDispatch, useStore } from '../../mock/store'
import type { Conversation } from '../../mock/types'
import { useContextMenu } from '../../shared/ui/ContextMenu'
import { useToast } from '../../shared/ui/Toast'

/** R-146/R-148: menu hội thoại: Mở trong cửa sổ nổi — Ghim · Đánh dấu chưa đọc · Tắt thông báo. */
export function ConvMenuLi({ conv, onOpen, children, ...rest }: { conv: Conversation; onOpen: () => void; children: ReactNode } & Record<string, unknown>) {
  const dispatch = useDispatch()
  const toast = useToast()
  const { mutedConvs, conversations } = useStore()
  const muted = mutedConvs.includes(conv.id)
  const pinLimit = !conv.pinned && conversations.filter((c) => c.pinned).length >= 2
  const cm = useContextMenu(() => [
    { label: 'Mở trong cửa sổ nổi', shortcut: 'Enter', onClick: onOpen },
    { separator: true },
    { label: conv.pinned ? 'Bỏ ghim' : 'Ghim', disabled: pinLimit, reason: 'Tối đa 2 hội thoại ghim', onClick: () => dispatch({ type: 'TOGGLE_PIN_CONV', convId: conv.id }) },
    {
      label: conv.unread > 0 ? 'Đánh dấu đã đọc' : 'Đánh dấu chưa đọc',
      onClick: () => dispatch({ type: 'SET_CONV_UNREAD', convId: conv.id, unread: conv.unread > 0 ? 0 : 1 }),
    },
    {
      label: muted ? 'Bật thông báo' : 'Tắt thông báo',
      onClick: () => {
        dispatch({ type: 'TOGGLE_MUTE_CONV', convId: conv.id })
        toast({ title: muted ? 'Đã bật thông báo' : 'Đã tắt thông báo hội thoại này' })
      },
    },
  ])
  return (
    <li {...rest} onContextMenu={cm.onContextMenu} onKeyDown={cm.onKeyDown}>
      {children}
      {cm.menu}
    </li>
  )
}
