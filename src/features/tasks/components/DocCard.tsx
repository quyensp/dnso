import { Download, Eye, FileText, Star, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { personName, unitById } from '../../../mock/directory'
import type { Doc, DocRole, TaskDoc } from '../../../mock/types'
import { formatDate, formatSize } from '../../../shared/format'
import { Badge } from '../../../shared/ui/Badge'
import { Button } from '../../../shared/ui/Button'
import { MoreButton, useContextMenu } from '../../../shared/ui/ContextMenu'
import { useToast } from '../../../shared/ui/Toast'
import { ROLE_LABELS, ROLE_ORDER } from '../labels'
import { DOWNLOAD_TOAST } from './FileViewer'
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

/** R-101, R-107, R-108: thẻ tệp với hàng thao tác luôn thấy (icon + chữ), "Gỡ" có xác nhận. */
export function DocCard({ doc, td, older, onView, onRole, onPrimary, onRemove }: Props) {
  const toast = useToast()
  const [confirming, setConfirming] = useState(false)
  const [showOlder, setShowOlder] = useState(false)
  const download = () => toast({ title: DOWNLOAD_TOAST })
  const [fwd, setFwd] = useState(false)
  const dispatch = useDispatch()
  // R-148: Xem/Tải → thao tác chính → chuyển tiếp/sao chép → nguy hiểm
  const cm = useContextMenu(() => [
    { label: 'Xem', icon: <Eye size={14} />, shortcut: 'Enter', onClick: () => onView(doc.id) },
    { label: 'Tải về', icon: <Download size={14} />, onClick: download },
    { separator: true },
    { label: 'Đổi vai trò', sub: ROLE_ORDER.filter((r) => r !== td.role).map((r) => ({ label: ROLE_LABELS[r], onClick: () => onRole(doc.id, r) })) },
    ...(td.role === 'KET_QUA' && !td.primary ? [{ label: 'Đánh dấu Output chính', icon: <Star size={14} />, onClick: () => onPrimary(doc.id) }] : []),
    { separator: true },
    { label: 'Chuyển tiếp', onClick: () => setFwd(true) },
    { label: 'Sao chép liên kết', shortcut: 'Ctrl+Shift+C', onClick: async () => toast({ title: (await copyText(`demo://tep/${doc.id}`)) ? 'Đã sao chép liên kết' : 'Bôi đen để sao chép' }) },
    { separator: true },
    { label: 'Gỡ khỏi việc', icon: <Trash2 size={14} />, danger: true, onClick: () => setConfirming(true) },
  ])
  const act = 'inline-flex h-8 min-w-8 items-center gap-1.5 rounded border border-slate-300 bg-white px-2 text-sm text-slate-700 hover:bg-slate-50'

  return (
    <li data-doc-id={doc.id} tabIndex={-1} onContextMenu={cm.onContextMenu} onKeyDown={cm.onKeyDown} className="group rounded-lg border border-slate-200 bg-white p-2 text-sm">
      <div className="flex items-start gap-2">
        <FileText size={18} className="mt-0.5 shrink-0 text-slate-400" />
        <div className="min-w-0 flex-1">
          <button type="button" onClick={() => onView(doc.id)} className="block max-w-full truncate text-left font-medium text-indigo-700 hover:underline">
            {doc.name}
          </button>
          <p className="text-xs text-slate-500">{doc.caption} · {doc.kind} · {formatSize(doc.sizeKb)}</p>
          <p className="text-xs text-slate-500">{docMeta(doc)}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            {td.primary && <Badge tone="bg-amber-100 text-amber-900"><Star size={11} /> Output chính</Badge>}
            {td.source === 'TRAO_DOI' && <Badge tone="bg-sky-100 text-sky-800">Gửi trong trao đổi</Badge>}
            {older.length > 0 && (
              <button type="button" onClick={() => setShowOlder(!showOlder)} className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-200">
                {older.length + 1} phiên bản
              </button>
            )}
          </div>
          {showOlder && (
            <ul className="mt-1.5 space-y-0.5 border-l-2 border-slate-200 pl-2 text-xs text-slate-600">
              {[...older].reverse().map((o) => (
                <li key={o.id} data-version-of={doc.id}>
                  <button type="button" onClick={() => onView(o.id)} className="font-medium text-indigo-700 hover:underline">{o.name}</button> · {docMeta(o)}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => onView(doc.id)} className={act}><Eye size={15} /> Xem</button>
        <button type="button" onClick={download} className={act}><Download size={15} /> Tải về</button>
        <MoreButton cm={cm} label="Thao tác với tệp" alwaysVisible />
        <select
          aria-label={`Vai trò của ${doc.name}`}
          value={td.role}
          onChange={(e) => onRole(doc.id, e.target.value as DocRole)}
          className="h-8 rounded border border-slate-300 bg-white px-1.5 text-sm"
        >
          {ROLE_ORDER.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
        </select>
        {td.role === 'KET_QUA' && !td.primary && (
          <Button size="sm" onClick={() => onPrimary(doc.id)}>Đánh dấu Output chính</Button>
        )}
      </div>
      {confirming && (
        <div className="mt-2 flex items-center gap-2 rounded bg-red-50 px-2 py-1.5 text-sm">
          Gỡ khỏi việc?
          <Button size="sm" variant="danger" onClick={() => onRemove(doc.id)}>Gỡ</Button>
          <Button size="sm" onClick={() => setConfirming(false)}>Huỷ</Button>
        </div>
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
