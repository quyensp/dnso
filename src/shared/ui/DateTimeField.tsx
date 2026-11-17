import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { DEMO_NOW } from '../../mock/demoToday'
import {
  MONTH_NAMES,
  WEEKDAY_LABELS,
  buildValue,
  daysInMonth,
  firstWeekday,
  formatDisplay,
  parseDisplay,
  parseValue,
  timeOptions,
} from '../dateTimeValue'
import { Button } from './Button'

const pad = (n: number) => String(n).padStart(2, '0')
const TODAY = parseValue(DEMO_NOW.slice(0, 16))!

/**
 * R-129: ô ngày giờ dạng dd/mm/yyyy HH:mm (24 giờ) + bộ chọn tự dựng: lịch tháng (tuần bắt đầu thứ Hai, T2…CN,
 * tháng tiếng Việt) và danh sách giờ bước 30 phút. Gõ tay theo dạng trên; sai dạng báo dưới ô.
 * `value` / `onChange` dùng chuỗi `YYYY-MM-DDTHH:mm`.
 */
export function DateTimeField({
  value,
  onChange,
  id,
  ariaLabel,
  className = '',
  onValidityChange,
}: {
  value: string
  onChange: (value: string) => void
  id?: string
  ariaLabel?: string
  className?: string
  /** Báo khi chữ đang gõ sai dạng (để chặn Lưu/Giao việc). */
  onValidityChange?: (invalid: boolean) => void
}) {
  const [text, setText] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const cur = parseValue(value) ?? { ...TODAY, hh: 17, mm: 0 }
  const [view, setView] = useState({ y: cur.y, m: cur.m })

  const shown = text ?? formatDisplay(value)
  const list = useRef<HTMLUListElement>(null)
  useEffect(() => {
    onValidityChange?.(error || (text !== null && parseDisplay(text) === null))
    // eslint-disable-next-line
  }, [error, text])
  useEffect(() => {
    if (!open) return
    const ul = list.current
    const sel = ul?.querySelector<HTMLElement>(`[data-dt-time="${pad(cur.hh)}:${pad(cur.mm)}"]`)
    if (ul && sel) ul.scrollTop = sel.offsetTop - ul.clientHeight / 2 + sel.clientHeight / 2
    // eslint-disable-next-line
  }, [open])

  const commit = (t: string) => {
    const v = parseDisplay(t)
    if (v) {
      onChange(v)
      setText(null)
      setError(false)
      const p = parseValue(v)!
      setView({ y: p.y, m: p.m })
    } else {
      setError(true)
    }
  }

  const openPicker = () => {
    const r = box.current?.getBoundingClientRect()
    if (r) setPos({ x: Math.max(8, Math.min(r.left, window.innerWidth - 328)), y: Math.max(8, Math.min(r.bottom + 4, window.innerHeight - 330)) })
    setView({ y: cur.y, m: cur.m })
    setOpen(true)
  }

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (!popup.current?.contains(t) && !box.current?.contains(t)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  const set = (patch: Partial<typeof cur>) => {
    const next = { ...cur, ...patch }
    onChange(buildValue(next))
    setText(null)
    setError(false)
  }

  const lead = firstWeekday(view.y, view.m)
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth(view.y, view.m) }, (_, i) => i + 1)]
  while (cells.length % 7 !== 0) cells.push(null)
  const move = (d: number) => {
    const idx = view.y * 12 + (view.m - 1) + d
    setView({ y: Math.floor(idx / 12), m: (idx % 12) + 1 })
  }

  return (
    <div ref={box} className={`relative ${className}`}>
      <div className="flex">
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          aria-label={ariaLabel}
          aria-invalid={error}
          placeholder="dd/mm/yyyy HH:mm"
          value={shown}
          onChange={(e) => {
            setText(e.target.value)
            setError(false)
          }}
          onBlur={() => text !== null && commit(text)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commit(text ?? shown)
            }
          }}
          className={`h-full min-h-9 w-full min-w-0 rounded-l border px-2 text-sm ${error ? 'border-red-500' : 'border-slate-300'}`}
        />
        <button type="button" aria-label="Chọn ngày giờ" aria-expanded={open} onClick={() => (open ? setOpen(false) : openPicker())} className="rounded-r border border-l-0 border-slate-300 bg-white px-2 text-slate-600 hover:bg-slate-50">
          <CalendarDays size={16} />
        </button>
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-red-600">Nhập theo dạng dd/mm/yyyy HH:mm, ví dụ 20/11/2026 17:00</p>}
      {open &&
        createPortal(
          <div ref={popup} data-dt-popup role="dialog" aria-label="Chọn ngày giờ" style={{ left: pos.x, top: pos.y }} className="fixed z-[90] flex w-[320px] flex-wrap gap-2 rounded-lg border border-slate-200 bg-white p-2 shadow-xl">
            <div className="w-[196px]">
              <div className="mb-1 flex items-center justify-between">
                <button type="button" aria-label="Tháng trước" onClick={() => move(-1)} className="rounded p-1 hover:bg-slate-100"><ChevronLeft size={16} /></button>
                <span data-dt-month className="text-sm font-semibold">{MONTH_NAMES[view.m - 1]} năm {view.y}</span>
                <button type="button" aria-label="Tháng sau" onClick={() => move(1)} className="rounded p-1 hover:bg-slate-100"><ChevronRight size={16} /></button>
              </div>
              <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-slate-500">
                {WEEKDAY_LABELS.map((w) => <span key={w} className="py-1">{w}</span>)}
              </div>
              <div className="grid grid-cols-7 text-center text-sm">
                {cells.map((d, i) =>
                  d === null ? (
                    <span key={i} />
                  ) : (
                    <button
                      key={i}
                      type="button"
                      data-dt-day={d}
                      onClick={() => set({ y: view.y, m: view.m, d })}
                      className={`m-0.5 h-7 rounded ${cur.y === view.y && cur.m === view.m && cur.d === d ? 'bg-indigo-600 font-semibold text-white' : view.y === TODAY.y && view.m === TODAY.m && d === TODAY.d ? 'font-bold text-indigo-700 ring-1 ring-indigo-300' : 'hover:bg-slate-100'}`}
                    >
                      {d}
                    </button>
                  ),
                )}
              </div>
            </div>
            <ul ref={list} aria-label="Giờ" className="h-[232px] w-[80px] overflow-y-auto border-l border-slate-100 pl-1 text-sm">
              {timeOptions(cur).map((t) => (
                <li key={`${t.hh}:${t.mm}`}>
                  <button
                    type="button"
                    data-dt-time={`${pad(t.hh)}:${pad(t.mm)}`}
                    onClick={() => set({ hh: t.hh, mm: t.mm })}
                    className={`w-full rounded px-2 py-0.5 text-left ${t.hh === cur.hh && t.mm === cur.mm ? 'bg-indigo-600 font-semibold text-white' : 'hover:bg-slate-100'}`}
                  >
                    {pad(t.hh)}:{pad(t.mm)}
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex w-full justify-end">
              <Button size="sm" onClick={() => setOpen(false)}>Xong</Button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
