import { createContext, useCallback, useContext, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode, type TouchEvent as ReactTouchEvent } from 'react'
import { DEMO_NOW } from '../../mock/demoToday'
import { useDispatch, useStore } from '../../mock/store'
import type { Priority, StatusCode, Task } from '../../mock/types'
import { copyText } from '../../shared/clipboard'
import { addMinutes, fromInputValue, toInputValue } from '../../shared/format'
import { Button } from '../../shared/ui/Button'
import { PopupAt, type MenuItem } from '../../shared/ui/ContextMenu'
import { DateTimeField } from '../../shared/ui/DateTimeField'
import { Modal } from '../../shared/ui/Modal'
import { useToast } from '../../shared/ui/Toast'
import { OPEN_CHAT_EVENT, PersonName } from '../people/PersonName'
import { searchPeople } from '../people/search'
import { people } from '../../mock/people'
import { PRIORITY_LABELS, PRIORITY_ORDER, STATUS_LABELS, STATUS_ORDER } from './labels'
import { blockedByOf, formatTaskId, statusPatch, subtaskBase } from './rules'
import { PickParentDialog, useReparent } from './components/ParentDialogs'
import { StuckDialog } from './components/StuckDialog'
import { isStuck, relatedIdsOf } from './selectors'
import type { TaskUrlState } from './useTaskUrlState'
import { makeCtx } from './selectors'

/**
 * R-146/R-148: menu chuột phải cho dòng việc, thẻ Kanban, thanh Gantt, chip Lịch (một provider, một menu).
 * Chọn nhiều dòng (Ctrl/Shift+bấm) rồi chuột phải: cùng menu áp cho tất cả, nhãn có số, toast có Hoàn tác.
 */
interface TaskMenuApi {
  selected: string[]
  isSelected: (id: string) => boolean
  select: (id: string, e: { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean }) => void
  toggle: (id: string) => void
  clear: () => void
  hostProps: (id: string) => {
    onContextMenu: (e: ReactMouseEvent) => void
    onKeyDown: (e: ReactKeyboardEvent) => void
    onTouchStart: (e: ReactTouchEvent) => void
    onTouchEnd: (e: ReactTouchEvent) => void
    onTouchMove: () => void
  }
  openFromButton: (id: string, e: ReactMouseEvent<HTMLElement>) => void
}

const Ctx = createContext<TaskMenuApi | null>(null)
export const useTaskMenu = (): TaskMenuApi => {
  const v = useContext(Ctx)
  if (!v) throw new Error('TaskMenuProvider missing')
  return v
}

const NATIVE = 'input, textarea, select, [contenteditable="true"]'
const day = (k: number) => fromInputValue(`${toInputValue(addMinutes(DEMO_NOW, 1440 * k)).slice(0, 10)}T17:00`)

type Dlg =
  | { kind: 'owner'; ids: string[] }
  | { kind: 'due'; ids: string[] }
  | { kind: 'subtask'; id: string }
  | { kind: 'stuck'; id: string }
  | { kind: 'parent'; ids: string[] }
  | { kind: 'cancel'; ids: string[] }
  | { kind: 'blocked'; ids: string[]; to: StatusCode; by: string }

export function TaskMenuProvider({ url, order, children }: { url: TaskUrlState; /** Thứ tự id đang hiển thị, để chọn dải bằng Shift+bấm. */ order: string[]; children: ReactNode }) {
  const { tasks, dependencies } = useStore()
  const dispatch = useDispatch()
  const toast = useToast()
  const [selected, setSelected] = useState<string[]>([])
  const last = useRef<string | null>(null)
  const [menu, setMenu] = useState<{ ids: string[]; x: number; y: number } | null>(null)
  const [dlg, setDlg] = useState<Dlg | null>(null)
  const press = useRef<number | undefined>(undefined)
  const fired = useRef(false)
  const ctx = useMemo(() => makeCtx(tasks, dependencies), [tasks, dependencies])
  const byId = ctx.byId
  const reparent = useReparent()

  const select = useCallback(
    (id: string, e: { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean }) => {
      if (e.shiftKey && last.current) {
        const a = order.indexOf(last.current)
        const b = order.indexOf(id)
        if (a >= 0 && b >= 0) {
          const [lo, hi] = a < b ? [a, b] : [b, a]
          setSelected(order.slice(lo, hi + 1))
          return
        }
      }
      last.current = id
      setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
    },
    [order],
  )
  const toggle = useCallback((id: string) => {
    last.current = id
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  }, [])

  /** Áp một thay đổi cho nhiều việc, kèm Hoàn tác (khôi phục giá trị cũ của đúng các trường đã đổi). */
  const apply = (ids: string[], patchOf: (t: Task) => Partial<Task>, title: string) => {
    const before = ids.map((id) => {
      const t = byId.get(id)!
      const patch = patchOf(t)
      const prev: Partial<Task> = {}
      for (const k of Object.keys(patch) as (keyof Task)[]) (prev as Record<string, unknown>)[k] = t[k]
      return { id, patch, prev }
    })
    for (const b of before) dispatch({ type: 'UPDATE_TASK', id: b.id, patch: b.patch })
    toast({
      title,
      action: { label: 'Hoàn tác', onClick: () => before.forEach((b) => dispatch({ type: 'UPDATE_TASK', id: b.id, patch: b.prev })) },
    })
  }

  const moveStatus = (ids: string[], to: StatusCode, confirmed = false) => {
    if (to === 'HOAN_THANH' && !confirmed) {
      const blocked = ids.flatMap((id) => blockedByOf(id, dependencies, byId).map((d) => `${d.blockerId} · ${byId.get(d.blockerId)?.name ?? ''}`))
      if (blocked.length) {
        setDlg({ kind: 'blocked', ids, to, by: blocked.join(', ') })
        return
      }
    }
    apply(ids, (t) => statusPatch(t, to), ids.length > 1 ? `Đã đổi trạng thái ${ids.length} việc sang ${STATUS_LABELS[to]}` : `Đã đổi trạng thái ${ids[0]} sang ${STATUS_LABELS[to]}`)
  }

  const itemsFor = (ids: string[]): MenuItem[] => {
    const n = ids.length
    const one = n === 1
    const first = byId.get(ids[0])
    if (!first) return []
    const cnt = (s: string) => (one ? s : `${s} ${n} việc`)
    const related = relatedIdsOf(first).slice(0, 5)
    const allClosed = ids.every((id) => ['HOAN_THANH', 'DA_HUY'].includes(byId.get(id)?.status ?? ''))
    // YK-065: gom việc vào việc cha, hoặc tách ra.
    const noMove = reparent.blockReason(ids)
    const inParent = ids.filter((id) => byId.get(id)?.parentId)
    const pickParent = () => setDlg({ kind: 'parent', ids })
    const parentItem: MenuItem = inParent.length
      ? { label: 'Việc cha', sub: [{ label: 'Đưa vào việc khác…', disabled: !!noMove, reason: noMove ?? undefined, onClick: pickParent }, { label: 'Tách ra', onClick: () => { reparent.detach(inParent); setSelected([]) } }] }
      : { label: one ? 'Đưa vào việc khác…' : `Đưa ${n} việc vào việc khác…`, disabled: !!noMove, reason: noMove ?? undefined, onClick: pickParent }
    return [
      ...(one ? [{ label: 'Mở', shortcut: 'Enter', onClick: () => url.openTask(first.id) }, { separator: true as const }] : []),
      { label: cnt('Đổi trạng thái'), sub: STATUS_ORDER.filter((s) => s !== first.status || !one).map((s) => ({ label: STATUS_LABELS[s], onClick: () => moveStatus(ids, s) })) },
      {
        label: cnt('Người phụ trách'),
        sub: [
          ...related.map((pid) => ({ label: people.find((p) => p.id === pid)?.name ?? pid, onClick: () => apply(ids, () => ({ ownerId: pid }), `Đã đổi người phụ trách ${n > 1 ? `${n} việc` : ids[0]}`) })),
          { label: 'Chọn người…', onClick: () => setDlg({ kind: 'owner', ids }) },
        ],
      },
      {
        label: cnt('Đổi hạn'),
        sub: [
          { label: 'Hôm nay 17:00', onClick: () => apply(ids, () => ({ due: day(0) }), 'Đã đổi hạn sang hôm nay') },
          { label: 'Ngày mai 17:00', onClick: () => apply(ids, () => ({ due: day(1) }), 'Đã đổi hạn sang ngày mai') },
          { label: 'Tuần sau 17:00', onClick: () => apply(ids, () => ({ due: day(7) }), 'Đã đổi hạn sang tuần sau') },
          { label: 'Chưa có hạn', onClick: () => apply(ids, () => ({ due: '' }), 'Đã bỏ hạn') },
          { label: 'Chọn ngày…', onClick: () => setDlg({ kind: 'due', ids }) },
        ],
      },
      { label: cnt('Ưu tiên'), sub: PRIORITY_ORDER.map((p: Priority) => ({ label: PRIORITY_LABELS[p], onClick: () => apply(ids, () => ({ priority: p }), `Đã đổi ưu tiên sang ${PRIORITY_LABELS[p]}`) })) },
      { separator: true as const },
      parentItem,
      ...(one
        ? [
            {
              label: 'Thêm',
              sub: [
                { label: 'Nhắn người phụ trách', onClick: () => window.dispatchEvent(new CustomEvent(OPEN_CHAT_EVENT, { detail: { personId: first.ownerId } })) },
                { label: 'Thêm việc nhỏ', disabled: !!first.parentId, reason: 'Việc nhỏ chỉ một cấp', onClick: () => setDlg({ kind: 'subtask', id: first.id }) },
                { label: 'Thêm phụ thuộc', onClick: () => { url.openTask(first.id); toast({ title: 'Dùng khối Phụ thuộc trong panel để thêm quan hệ' }) } },
                isStuck(first)
                  ? { label: 'Gỡ báo nghẽn', onClick: () => apply(ids, () => ({ stuck: undefined }), `Đã gỡ báo nghẽn ${first.id}`) }
                  : { label: 'Báo nghẽn…', disabled: allClosed, reason: 'Việc đã đóng', onClick: () => setDlg({ kind: 'stuck', id: first.id }) },
                { label: 'Sao chép mã việc', onClick: async () => toast({ title: (await copyText(first.id)) ? `Đã sao chép ${first.id}` : 'Bôi đen để sao chép' }) },
                { label: 'Sao chép liên kết', shortcut: 'Ctrl+Shift+C', onClick: async () => toast({ title: (await copyText(`${window.location.origin}/giao-viec?viec=${first.id}`)) ? 'Đã sao chép liên kết' : 'Bôi đen để sao chép' }) },
              ],
            },
          ]
        : []),
      { separator: true as const },
      { label: cnt('Huỷ việc'), danger: true, disabled: allClosed, reason: 'Việc đã đóng', onClick: () => setDlg({ kind: 'cancel', ids }) },
    ]
  }

  const openFor = (id: string, x: number, y: number) => {
    const ids = selected.includes(id) ? selected : [id]
    setMenu({ ids, x, y })
  }

  const api: TaskMenuApi = {
    selected,
    isSelected: (id) => selected.includes(id),
    select,
    toggle,
    clear: () => setSelected([]),
    hostProps: (id) => ({
      onContextMenu: (e) => {
        if ((e.target as HTMLElement).closest?.(NATIVE)) return
        e.preventDefault()
        e.stopPropagation()
        openFor(id, e.clientX, e.clientY)
      },
      onKeyDown: (e) => {
        if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
          if ((e.target as HTMLElement).closest?.(NATIVE)) return
          e.preventDefault()
          const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
          openFor(id, r.left + 24, r.top + Math.min(r.height, 40))
        }
      },
      onTouchStart: (e) => {
        const t = e.touches[0]
        window.clearTimeout(press.current)
        press.current = window.setTimeout(() => { fired.current = true; openFor(id, t.clientX, t.clientY) }, 500)
      },
      onTouchEnd: (e) => {
        window.clearTimeout(press.current)
        if (fired.current) {
          fired.current = false
          if (e.cancelable) e.preventDefault() // chặn chuột giả sau khi nhả tay, nếu không menu đóng ngay
        }
      },
      onTouchMove: () => window.clearTimeout(press.current),
    }),
    openFromButton: (id, e) => {
      e.stopPropagation()
      const r = e.currentTarget.getBoundingClientRect()
      openFor(id, r.left, r.bottom + 2)
    },
  }

  return (
    <Ctx.Provider value={api}>
      {children}
      {menu && <PopupAt x={menu.x} y={menu.y} items={itemsFor(menu.ids)} onClose={() => setMenu(null)} />}
      {dlg?.kind === 'owner' && <OwnerDialog onClose={() => setDlg(null)} onPick={(pid) => apply(dlg.ids, () => ({ ownerId: pid }), `Đã đổi người phụ trách ${dlg.ids.length > 1 ? `${dlg.ids.length} việc` : dlg.ids[0]}`)} />}
      {dlg?.kind === 'due' && <DueDialog onClose={() => setDlg(null)} onPick={(iso) => apply(dlg.ids, () => ({ due: iso }), `Đã đổi hạn ${dlg.ids.length > 1 ? `${dlg.ids.length} việc` : dlg.ids[0]}`)} />}
      {dlg?.kind === 'parent' && <PickParentDialog ids={dlg.ids} onClose={() => setDlg(null)} onDone={() => setSelected([])} />}
      {dlg?.kind === 'stuck' && <StuckDialog onClose={() => setDlg(null)} onSave={(note) => apply([dlg.id], () => ({ stuck: { note, since: DEMO_NOW } }), `Đã báo nghẽn ${dlg.id}`)} />}
      {dlg?.kind === 'subtask' && (
        <SubtaskDialog
          onClose={() => setDlg(null)}
          onCreate={(name) => {
            const parent = byId.get(dlg.id)!
            const id = formatTaskId(Math.max(...tasks.map((t) => Number(t.id.slice(2)))) + 1)
            dispatch({ type: 'ADD_TASK', task: subtaskBase(parent, id, name, false) })
            toast({ title: `Đã thêm việc nhỏ ${id}`, action: { label: 'Xem việc', onClick: () => url.openTask(id, true) } })
          }}
        />
      )}
      {dlg?.kind === 'cancel' && (
        <Modal
          title={dlg.ids.length > 1 ? `Huỷ ${dlg.ids.length} việc?` : `Huỷ việc ${dlg.ids[0]}?`}
          width={420}
          onClose={() => setDlg(null)}
          footer={
            <>
              <Button onClick={() => setDlg(null)}>Giữ lại</Button>
              <Button variant="danger" onClick={() => { apply(dlg.ids, () => ({ status: 'DA_HUY' as StatusCode }), `Đã huỷ ${dlg.ids.length > 1 ? `${dlg.ids.length} việc` : dlg.ids[0]}`); setDlg(null) }}>Huỷ việc</Button>
            </>
          }
        >
          <p className="text-sm">Việc chuyển sang trạng thái Đã huỷ; có thể hoàn tác ngay sau đó.</p>
        </Modal>
      )}
      {dlg?.kind === 'blocked' && (
        <Modal
          title="Chuyển sang Hoàn thành?"
          width={460}
          onClose={() => setDlg(null)}
          footer={
            <>
              <Button onClick={() => setDlg(null)}>Huỷ</Button>
              <Button variant="primary" onClick={() => { moveStatus(dlg.ids, dlg.to, true); setDlg(null) }}>Vẫn chuyển</Button>
            </>
          }
        >
          <p className="text-sm">Việc đang bị chặn bởi {dlg.by}, vẫn chuyển?</p>
        </Modal>
      )}
    </Ctx.Provider>
  )
}

function OwnerDialog({ onClose, onPick }: { onClose: () => void; onPick: (id: string) => void }) {
  const [q, setQ] = useState('')
  return (
    <Modal title="Chọn người phụ trách" width={440} onClose={onClose}>
      <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm người" placeholder="Tìm theo tên, username, viết tắt hoặc mã phòng" className="mb-2 h-9 w-full rounded-md border border-slate-300 px-2 text-sm" />
      <ul className="max-h-72 overflow-y-auto">
        {searchPeople(people, q).map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => { onPick(p.id); onClose() }} className="flex w-full rounded px-2 py-1.5 text-left hover:bg-slate-100">
              <PersonName id={p.id} variant="picker" size={28} interactive={false} />
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  )
}

function DueDialog({ onClose, onPick }: { onClose: () => void; onPick: (iso: string) => void }) {
  const [v, setV] = useState(toInputValue(day(1)))
  const [bad, setBad] = useState(false)
  return (
    <Modal
      title="Chọn hạn"
      width={380}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Huỷ</Button>
          <Button variant="primary" disabled={bad || !v} onClick={() => { onPick(fromInputValue(v)); onClose() }}>Áp dụng</Button>
        </>
      }
    >
      <DateTimeField ariaLabel="Hạn mới" value={v} onChange={setV} onValidityChange={setBad} />
    </Modal>
  )
}

function SubtaskDialog({ onClose, onCreate }: { onClose: () => void; onCreate: (name: string) => void }) {
  const [name, setName] = useState('')
  return (
    <Modal
      title="Thêm việc nhỏ"
      width={420}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Huỷ</Button>
          <Button variant="primary" disabled={!name.trim()} onClick={() => { onCreate(name.trim()); onClose() }}>Thêm</Button>
        </>
      }
    >
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} aria-label="Tên việc nhỏ" placeholder="Tên việc nhỏ" className="h-9 w-full rounded-md border border-slate-300 px-2 text-sm" />
    </Modal>
  )
}
