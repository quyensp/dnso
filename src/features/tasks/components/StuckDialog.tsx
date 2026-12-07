import { useState } from 'react'
import { Button } from '../../../shared/ui/Button'
import { Modal } from '../../../shared/ui/Modal'

/** YK-057: báo nghẽn khi chờ bên ngoài hệ thống; một dòng, không thêm trạng thái. */
export function StuckDialog({ onClose, onSave }: { onClose: () => void; onSave: (note: string) => void }) {
  const [note, setNote] = useState('')
  const save = () => {
    if (!note.trim()) return
    onSave(note.trim())
    onClose()
  }
  return (
    <Modal
      title="Báo nghẽn"
      width={420}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Huỷ</Button>
          <Button variant="primary" disabled={!note.trim()} onClick={save}>Báo nghẽn</Button>
        </>
      }
    >
      <input
        autoFocus
        maxLength={120}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) save()
        }}
        aria-label="Đang chờ ai, chờ gì"
        placeholder="Đang chờ ai, chờ gì"
        className="h-9 w-full rounded-md border border-slate-300 px-2 text-sm"
      />
    </Modal>
  )
}
