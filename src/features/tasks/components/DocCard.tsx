import { Download, Eye, MoreHorizontal, Star, Trash2 } from 'lucide-react'
import { FileKindIcon } from './AttachStrip'
import { useState } from 'react'
import { personName, unitById } from '../../../mock/directory'
import type { Doc, DocRole, TaskDoc } from '../../../mock/types'
import { formatDate, formatSize } from '../../../shared/format'
import { Button } from '../../../shared/ui/Button'
import { useContextMenu } from '../../../shared/ui/ContextMenu'
import { Modal } from '../../../shared/ui/Modal'
import { useToast } from '../../../shared/ui/Toast'
import { ROLE_LABELS, ROLE_ORDER } from '../labels'
import { downloadItem } from '../../viewer/fileStore'
import { ForwardDialog } from './TargetDialogs'
import { copyText } from '../../../shared/clipboard'
import { useDispatch } from '../../../mock/store'

const ver = (n: number) => `v${String(n).padStart(2, '0')}`
export const docMeta = (d: Doc) => `${unitById.get(d.unitId)?.name ?? d.unitId} · ${personName(d.uploaderId)} · ${formatDate(d.uploadedAt)} · ${ver(d.version)}`

interface Props {
  doc: Doc
  td: TaskDoc
  older: Doc[]
  onView: (docId: string) => void
  onRole: (docId: string, role: DocRole) => void
  onPrimary: (docId: string) => void
  onRemove: (docId: string) => void
}

/** YK-059 (thay thẻ R-107): ô tệp kiểu Explorer/Bitrix24: icon lớn, tên tệp hai dòng bên dưới, vai trò; bấm để xem, nút Tải về và ⋯ luôn thấy. */
export function DocCard({ doc, td, older, onView, onRole, onPrimary, onRemove }: Props) {
  const toast = useToast()
  const [confirming, setConfirming] = useState(false)
  const download = () => void downloadItem(doc, toast)
  const [fwd, setFwd] = useState(false)
  const dispatch = useDispatch()
  // R-148: Xem/Tải → thao tác chính → chuyển tiếp/sao chép → nguy hiểm
  const cm = useContextMenu(() => [
    { label: 'Xem', icon: <Eye size={14} />, shortcut: 'Enter', onClick: () => onView(doc.id) },
    { label: 'Tải về', icon: <Download size={14} />, onClick: download },
    { separator: true },
    ...(older.length ? [{ label: `Bản cũ (${older.length})`, sub: [...older].reverse().map((o) => ({ label: `${ver(o.version)} · ${formatDate(o.uploadedAt)}`, onClick: () => onView(o.id) })) }] : []),
    { label: 'Đổi vai trò', sub: ROLE_ORDER.filter((r) => r !== td.role).map((r) => ({ label: ROLE_LABELS[r], onClick: () => onRole(doc.id, r) })) },
    ...(td.role === 'KET_QUA' && !td.primary ? [{ label: 'Đánh dấu Output chính', icon: <Star size={14} />, onClick: () => onPrimary(doc.id) }] : []),
    { separator: true },
    { label: 'Chuyển tiếp', onClick: () => setFwd(true) },
    { label: 'Sao chép liên kết', shortcut: 'Ctrl+Shift+C', onClick: async () => toast({ title: (await copyText(`demo://tep/${doc.id}`)) ? 'Đã sao chép liên kết' : 'Bôi đen để sao chép' }) },
    { separator: true },
    { label: 'Gỡ khỏi việc', icon: <Trash2 size={14} />, danger: true, onClick: () => setConfirming(true) },
  ])
  const act = 'absolute top-0.5 inline-flex size-6 items-center justify-center rounded text-slate-500 hover:bg-slate-200 hover:text-slate-800'
  const tip = [doc.name, `${doc.caption} · ${doc.kind} · ${formatSize(doc.sizeKb)}`, docMeta(doc), td.source === 'TRAO_DOI' ? 'Gửi trong trao đổi' : ''].filter(Boolean).join('\n')

  return (
    <li data-doc-id={doc.id} tabIndex={-1} onContextMenu={cm.onContextMenu} onKeyDown={cm.onKeyDown} className="relative w-[104px] rounded-lg border border-slate-200 bg-white hover:border-indigo-400 hover:bg-slate-50">
      <button type="button" data-doc-tile title={tip} onClick={() => onView(doc.id)} className="flex h-[86px] w-full flex-col items-center gap-1 rounded-lg px-1.5 pt-1.5 text-center">
        <FileKindIcon kind={doc.kind} size={28} />
        <span className="line-clamp-2 w-full text-[11px] font-medium leading-[14px] text-slate-800 [overflow-wrap:anywhere]">{doc.name}</span>
        <span className={`mt-auto w-full truncate pb-1 text-[10px] leading-3 ${td.role === 'KET_QUA' ? 'font-semibold text-emerald-700' : td.role === 'DAU_VAO' ? 'font-semibold text-indigo-700' : 'text-slate-500'}`}>
          {td.primary ? '★ Output chính' : ROLE_LABELS[td.role]}{older.length > 0 ? ` · ${ver(doc.version)}` : ''}
        </span>
      </button>
      <button type="button" aria-label={`Tải về ${doc.name}`} title="Tải về" onClick={download} className={`${act} left-0.5`}><Download size={14} /></button>
      <button type="button" aria-label="Thao tác với tệp" title="Thao tác khác" aria-haspopup="menu" onClick={cm.openFromButton} className={`${act} right-0.5`}><MoreHorizontal size={15} /></button>
      {confirming && (
        <Modal
          title="Gỡ tệp khỏi việc?"
          width={380}
          onClose={() => setConfirming(false)}
          footer={
            <>
              <Button onClick={() => setConfirming(false)}>Huỷ</Button>
              <Button variant="danger" onClick={() => onRemove(doc.id)}>Gỡ</Button>
            </>
          }
        >
          <p className="text-sm [overflow-wrap:anywhere]">{doc.name}</p>
        </Modal>
      )}
      {cm.menu}
      {fwd && (
        <ForwardDialog
          onClose={() => setFwd(false)}
          onPick={(to, label) => {
            dispatch({ type: 'FORWARD_DOC', docId: doc.id, from: `Tài liệu · ${doc.name}`, to })
            toast({ title: `Đã chuyển tiếp tới ${label}` })
          }}
        />
      )}
    </li>
  )
}
