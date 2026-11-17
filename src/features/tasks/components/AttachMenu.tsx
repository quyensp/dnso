import { FolderOpen, HardDriveUpload, Library, Paperclip } from 'lucide-react'
import { useRef, useState } from 'react'
import { useStore } from '../../../mock/store'
import { warehouseFiles } from '../../../mock/warehouse'
import { formatSize } from '../../../shared/format'
import { Button } from '../../../shared/ui/Button'
import { useContextMenu } from '../../../shared/ui/ContextMenu'
import { Modal } from '../../../shared/ui/Modal'
import { draftFromDoc, draftFromFile, draftFromWarehouse } from '../chatFiles'
import type { DraftFile } from '../useComposerDraft'

function PickDialog({
  title,
  items,
  onClose,
  onPick,
}: {
  title: string
  items: { id: string; name: string; meta: string }[]
  onClose: () => void
  onPick: (ids: string[]) => void
}) {
  const [sel, setSel] = useState<string[]>([])
  return (
    <Modal
      title={title}
      width={460}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Huỷ</Button>
          <Button variant="primary" disabled={sel.length === 0} onClick={() => { onPick(sel); onClose() }}>
            Đính kèm{sel.length > 0 ? ` (${sel.length})` : ''}
          </Button>
        </>
      }
    >
      {items.length === 0 && <p className="text-sm text-slate-500">Không có tệp nào.</p>}
      <ul className="space-y-1">
        {items.map((it) => (
          <li key={it.id}>
            <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-slate-50">
              <input type="checkbox" checked={sel.includes(it.id)} onChange={() => setSel(sel.includes(it.id) ? sel.filter((x) => x !== it.id) : [...sel, it.id])} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{it.name}</span>
                <span className="block text-xs text-slate-500">{it.meta}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </Modal>
  )
}

/**
 * R-125: nút ghim trong ô soạn mở menu Tải từ máy · Chọn từ tài liệu của việc · Chọn từ Kho tài liệu.
 * Chọn nhiều tệp, xếp theo thứ tự chọn.
 */
export function AttachMenu({ taskId, onFiles }: { taskId?: string; onFiles: (files: DraftFile[]) => void }) {
  const { docs, taskDocs } = useStore()
  const input = useRef<HTMLInputElement>(null)
  const [dialog, setDialog] = useState<'viec' | 'kho' | null>(null)
  const cm = useContextMenu(() => [
    { label: 'Tải từ máy', icon: <HardDriveUpload size={14} />, onClick: () => input.current?.click() },
    ...(taskId ? [{ label: 'Chọn từ tài liệu của việc', icon: <FolderOpen size={14} />, onClick: () => setDialog('viec') }] : []),
    { label: 'Chọn từ Kho tài liệu', icon: <Library size={14} />, onClick: () => setDialog('kho') },
  ])
  const taskDocList = taskId ? docs.filter((d) => taskDocs.some((td) => td.taskId === taskId && td.docId === d.id)) : []

  return (
    <>
      <button type="button" aria-label="Đính kèm tệp" aria-haspopup="menu" title="Đính kèm tệp" onClick={cm.openFromButton} className="rounded p-2 text-slate-600 hover:bg-slate-100">
        <Paperclip size={18} />
      </button>
      <input
        ref={input}
        type="file"
        multiple
        data-file-input
        aria-label="Chọn tệp từ máy"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          if (files.length) onFiles(files.map((f) => draftFromFile(f)))
          e.target.value = ''
        }}
      />
      {cm.menu}
      {dialog === 'viec' && (
        <PickDialog
          title="Chọn từ tài liệu của việc"
          items={taskDocList.map((d) => ({ id: d.id, name: d.name, meta: `${d.kind} · ${formatSize(d.sizeKb)}` }))}
          onClose={() => setDialog(null)}
          onPick={(ids) => onFiles(ids.map((id) => draftFromDoc(docs.find((d) => d.id === id)!)))}
        />
      )}
      {dialog === 'kho' && (
        <PickDialog
          title="Chọn từ Kho tài liệu"
          items={warehouseFiles.map((w) => ({ id: w.id, name: w.name, meta: `${w.kind} · ${formatSize(w.sizeKb)} · ${w.caption}` }))}
          onClose={() => setDialog(null)}
          onPick={(ids) => onFiles(ids.map((id) => draftFromWarehouse(warehouseFiles.find((w) => w.id === id)!)))}
        />
      )}
    </>
  )
}
