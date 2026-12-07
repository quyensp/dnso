import { useState } from 'react'
import { useDispatch } from '../../mock/store'
import type { Doc } from '../../mock/types'
import { Button } from '../../shared/ui/Button'
import { Modal } from '../../shared/ui/Modal'
import { useToast } from '../../shared/ui/Toast'
import { nameError, nameLimit, splitExt, standardNameOfDoc } from '../files/naming'
import { CAPTION_MAX } from '../tasks/docRules'

/** YK-079, YK-081: sửa tên và chú thích của tệp đã tải. */
export function EditDocDialog({ doc, onClose }: { doc: Doc; onClose: () => void }) {
  const dispatch = useDispatch()
  const [name, setName] = useState(doc.name)
  const [caption, setCaption] = useState(doc.caption)
  const { ext } = splitExt(doc.name)
  // Giữ đuôi tệp để mở được.
  const full = ext && !name.trim().toLowerCase().endsWith(`.${ext}`) ? `${name.trim()}.${ext}` : name.trim()
  const renamed = full !== doc.name
  const error = !name.trim() ? 'Chưa nhập tên' : renamed ? nameError(full, doc.originalName) : null
  const save = () => {
    if (error) return
    if (renamed) dispatch({ type: 'RENAME_DOCS', names: { [doc.id]: full } })
    if (caption.trim() !== doc.caption) dispatch({ type: 'SET_CAPTION', docId: doc.id, caption: caption.trim() })
    onClose()
  }
  const std = standardNameOfDoc({ ...doc, name: full })
  const input = 'h-9 w-full rounded-md border px-2 text-sm'
  return (
    <Modal title="Sửa tên, chú thích" width={460} z={70} onClose={onClose} footer={<><Button onClick={onClose}>Huỷ</Button><Button variant="primary" disabled={!!error} onClick={save}>Lưu</Button></>}>
      <form className="space-y-3 text-slate-800" onSubmit={(e) => { e.preventDefault(); save() }}>
        <label className="block">
          <span className="mb-1 flex justify-between text-xs font-semibold text-slate-600">Tên tệp <span className={`font-normal tabular-nums ${error ? 'text-red-700' : 'text-slate-500'}`}>{full.length}/{nameLimit(full, doc.originalName)}</span></span>
          <input data-doc-name value={name} onChange={(e) => setName(e.target.value)} className={`${input} ${error ? 'border-red-500' : 'border-slate-300'}`} />
        </label>
        {error && <p role="alert" className="text-xs text-red-700">{error}.</p>}
        {name.trim() && std !== full && <button type="button" data-doc-std onClick={() => setName(std)} className="text-xs font-medium text-indigo-700 hover:underline">{error ? 'Rút gọn' : 'Đổi theo quy tắc'}: {std}</button>}
        <label className="block">
          <span className="mb-1 flex justify-between text-xs font-semibold text-slate-600">Chú thích <span className="font-normal tabular-nums text-slate-500">{caption.length}/{CAPTION_MAX}</span></span>
          <input data-doc-caption autoFocus maxLength={CAPTION_MAX} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Tệp này là gì, dùng để làm gì" className={`${input} border-slate-300`} />
        </label>
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}

/** YK-080: chuẩn hoá tên hàng loạt: xem trước tên cũ → tên mới, có Hoàn tác. */
export function StandardizeDialog({ docs, onClose }: { docs: Doc[]; onClose: () => void }) {
  const dispatch = useDispatch()
  const toast = useToast()
  const list = docs.map((d) => ({ d, next: standardNameOfDoc(d) })).filter((x) => x.next !== x.d.name)
  const [off, setOff] = useState<string[]>([])
  const picked = list.filter((x) => !off.includes(x.d.id))
  const run = () => {
    dispatch({ type: 'RENAME_DOCS', names: Object.fromEntries(picked.map((x) => [x.d.id, x.next])) })
    toast({ title: `Đã đổi tên ${picked.length} tệp`, action: { label: 'Hoàn tác', onClick: () => dispatch({ type: 'RENAME_DOCS', names: Object.fromEntries(picked.map((x) => [x.d.id, x.d.name])) }) } })
    onClose()
  }
  return (
    <Modal title="Chuẩn hóa tên" width={680} z={70} onClose={onClose} footer={<><Button onClick={onClose}>{list.length ? 'Huỷ' : 'Đóng'}</Button>{list.length > 0 && <Button variant="primary" disabled={picked.length === 0} onClick={run}>Đổi tên {picked.length} tệp</Button>}</>}>
      {list.length === 0 ? (
        <p className="text-sm">Các tệp đã đúng quy tắc đặt tên.</p>
      ) : (
        <table className="w-full table-fixed text-sm">
          <thead><tr className="text-left text-xs text-slate-500"><th className="w-8" /><th className="py-1">Tên hiện tại</th><th>Tên mới</th></tr></thead>
          <tbody>
            {list.map(({ d, next }) => (
              <tr key={d.id} className="border-t border-slate-100">
                <td><input type="checkbox" aria-label={`Đổi tên ${d.name}`} checked={!off.includes(d.id)} onChange={() => setOff(off.includes(d.id) ? off.filter((x) => x !== d.id) : [...off, d.id])} /></td>
                <td className="py-1.5 pr-3 text-slate-600 [overflow-wrap:anywhere]">{d.name}</td>
                <td className="font-medium [overflow-wrap:anywhere]">{next}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Modal>
  )
}
