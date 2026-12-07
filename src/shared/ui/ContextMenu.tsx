import { ChevronRight, MoreHorizontal } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/**
 * R-148: quy tắc chung cho mọi menu chuột phải và "⋯".
 * Cấp đầu ≤ 8 mục; mục ít dùng gom vào "Thêm ▸" (một cấp con); thứ tự nhóm cố định có vạch ngăn
 * (Mở/Xem → thao tác chính → liên lạc/sao chép → Thêm ▸ → nguy hiểm); mục không áp dụng thì ẩn, thiếu quyền thì làm mờ
 * kèm lý do; mục nguy hiểm chữ đỏ, luôn cuối.
 */
export type MenuItem =
  | { separator: true }
  | {
      label: string
      icon?: ReactNode
      onClick?: () => void
      danger?: boolean
      disabled?: boolean
      /** Lý do làm mờ (thiếu quyền), hiện ở tooltip. */
      reason?: string
      /** Phím tắt ghi bên phải (vd "Enter", "Ctrl+Shift+C"). */
      shortcut?: string
      /** Mục con, hiện ngay bên dưới khi bấm; chỉ một cấp. */
      sub?: MenuItem[]
    }

const isSep = (i: MenuItem): i is { separator: true } => 'separator' in i

/** Gom vạch ngăn thừa (đầu, cuối, liên tiếp). */
export function tidyItems(items: MenuItem[]): MenuItem[] {
  const out: MenuItem[] = []
  for (const it of items) {
    if (isSep(it) && (out.length === 0 || isSep(out[out.length - 1]))) continue
    out.push(it)
  }
  while (out.length && isSep(out[out.length - 1])) out.pop()
  return out
}

const actionable = (items: MenuItem[]) => items.filter((i) => !isSep(i))

/** Mục con bật sang phải; hết chỗ thì sang trái, sát đáy thì đẩy lên. */
function Flyout({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLUListElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    if (r.right > window.innerWidth - 8) {
      el.style.left = 'auto'
      el.style.right = '100%'
    }
    if (r.bottom > window.innerHeight - 8) el.style.top = `${window.innerHeight - 8 - r.bottom - 4}px`
  }, [])
  return (
    <ul ref={ref} role="menu" className="absolute -top-1 left-full min-w-[12rem] rounded-lg border border-slate-200 bg-white py-1 shadow-xl">
      {children}
    </ul>
  )
}

function Popup({ x, y, items, header, onClose }: { x: number; y: number; items: MenuItem[]; header?: (close: () => void) => ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [openSub, setOpenSub] = useState<string | null>(null)
  const [pos, setPos] = useState({ x, y })
  const list = tidyItems(items)
  const acts = actionable(list)
  const firstDanger = acts.findIndex((i) => !isSep(i) && i.danger)
  const destructiveLast = firstDanger === -1 || acts.slice(firstDanger).every((i) => !isSep(i) && i.danger)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    setPos({
      x: Math.max(8, Math.min(x, window.innerWidth - r.width - 8)),
      y: Math.max(8, Math.min(y, window.innerHeight - r.height - 8)),
    })
  }, [x, y, openSub])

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
    window.addEventListener('blur', onClose)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey, true)
      window.removeEventListener('blur', onClose)
    }
  }, [onClose])

  const hover = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(hover.current), [])
  // Chuột: mục con bật ra bên cạnh; cảm ứng hoặc màn hẹp: xổ xuống dưới.
  const flyout = window.matchMedia('(hover: hover) and (min-width: 640px)').matches

  const row = (it: MenuItem, nested: boolean, idx: number) => {
    if (isSep(it)) return <li key={`sep-${idx}`} role="separator" className="my-1 border-t border-slate-200" />
    return (
      <li
        key={it.label}
        role="none"
        className="relative"
        // YK-086: rê chuột là mở mục con; chờ một nhịp để di chuột chéo sang mục con không bị đóng.
        onMouseEnter={nested || !flyout ? undefined : () => {
          window.clearTimeout(hover.current)
          hover.current = window.setTimeout(() => setOpenSub(it.sub ? it.label : null), 150)
        }}
      >
        <button
          type="button"
          role="menuitem"
          disabled={it.disabled}
          title={it.disabled ? it.reason : undefined}
          onClick={() => {
            if (it.sub) {
              setOpenSub(!flyout && openSub === it.label ? null : it.label)
              return
            }
            onClose()
            it.onClick?.()
          }}
          className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:bg-transparent ${nested && !flyout ? 'pl-8' : ''} ${it.danger ? 'text-red-700' : 'text-slate-800'}`}
        >
          {it.icon}
          <span className="flex-1">
            {it.label}
            {it.disabled && it.reason && <span className="block text-xs">{it.reason}</span>}
          </span>
          {it.shortcut && <kbd className="ml-4 text-xs font-normal text-slate-400">{it.shortcut}</kbd>}
          {it.sub && <ChevronRight size={14} className={!flyout && openSub === it.label ? 'rotate-90' : ''} />}
        </button>
        {it.sub && openSub === it.label && (flyout ? <Flyout>{tidyItems(it.sub).map((s, i) => row(s, true, i))}</Flyout> : <ul role="menu">{tidyItems(it.sub).map((s, i) => row(s, true, i))}</ul>)}
      </li>
    )
  }

  return createPortal(
    <div
      ref={ref}
      data-context-menu
      data-top-count={acts.length}
      data-destructive-last={destructiveLast ? 'true' : 'false'}
      style={{ left: pos.x, top: pos.y }}
      className="fixed z-[80] min-w-[13rem] max-w-[calc(100vw-1rem)] rounded-lg border border-slate-200 bg-white py-1 shadow-xl"
      onContextMenu={(e) => e.preventDefault()}
    >
      {header && <div className="border-b border-slate-200 px-2 pb-1.5 pt-1">{header(onClose)}</div>}
      <ul role="menu" aria-label="Menu thao tác">{list.map((i, idx) => row(i, false, idx))}</ul>
    </div>,
    document.body,
  )
}

const NATIVE = 'input, textarea, select, [contenteditable="true"]'

/**
 * R-101, R-148: menu thao tác dùng chung. Gắn `onContextMenu` (và `onKeyDown` cho phím Menu / Shift+F10) vào đối tượng,
 * `MoreButton` hoặc nhấn giữ mở cùng menu. Trong ô nhập chữ giữ menu gốc của trình duyệt. Một thao tác duy nhất thì không mở menu.
 */
export function useContextMenu(getItems: () => MenuItem[], header?: (close: () => void) => ReactNode) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)
  const close = () => setAt(null)
  const openAtPoint = (x: number, y: number) => {
    if (actionable(getItems()).length <= 1 && !header) return
    setAt({ x, y })
  }
  return {
    /** Mở tại toạ độ (nhấn giữ trên cảm ứng). */
    openAt: openAtPoint,
    onContextMenu: (e: ReactMouseEvent) => {
      if ((e.target as HTMLElement).closest?.(NATIVE)) return
      e.preventDefault()
      e.stopPropagation()
      openAtPoint(e.clientX, e.clientY)
    },
    onKeyDown: (e: ReactKeyboardEvent) => {
      if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
        if ((e.target as HTMLElement).closest?.(NATIVE)) return
        e.preventDefault()
        const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
        openAtPoint(r.left + 24, r.top + Math.min(r.height, 40))
      }
    },
    openFromButton: (e: ReactMouseEvent<HTMLElement>) => {
      e.stopPropagation()
      const r = e.currentTarget.getBoundingClientRect()
      openAtPoint(r.left, r.bottom + 2)
    },
    menu: at ? <Popup x={at.x} y={at.y} items={getItems()} header={header} onClose={close} /> : null,
  }
}

type Cm = ReturnType<typeof useContextMenu>

/** Nút "⋯": hiện khi rê chuột (đối tượng có class `group`), luôn hiện trên cảm ứng. */
export function MoreButton({ cm, label = 'Thao tác khác', alwaysVisible = false }: { cm: Cm; label?: string; alwaysVisible?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-haspopup="menu"
      onClick={cm.openFromButton}
      className={`inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded text-slate-500 hover:bg-slate-100 ${
        alwaysVisible ? '' : '[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:transition-opacity [@media(hover:hover)]:focus:opacity-100 [@media(hover:hover)]:group-hover:opacity-100'
      }`}
    >
      <MoreHorizontal size={16} />
    </button>
  )
}

/** Dùng khi cần mở menu bằng chức năng bên ngoài (provider menu việc). */
export function PopupAt(props: { x: number; y: number; items: MenuItem[]; header?: (close: () => void) => ReactNode; onClose: () => void }) {
  return <Popup {...props} />
}
