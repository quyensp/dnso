import { useState } from 'react'
import { ME } from '../../../mock/demoToday'
import { personById, unitById } from '../../../mock/directory'
import { useDispatch, useStore } from '../../../mock/store'
import { Button } from '../../../shared/ui/Button'
import { Modal } from '../../../shared/ui/Modal'
import { planVersion, suggestStandardName } from '../docRules'
import type { DraftFile } from '../useComposerDraft'
import { ChatDropArea } from './ChatDropArea'
import { FileDropZone } from './FileDropZone'

/** R-108: hộp "Tải tệp": tên gốc, tên chuẩn gợi ý (sửa được), caption tuỳ chọn. */
export function UploadDocDialog({ taskId, onClose }: { taskId: string; onClose: () => void }) {
  const { docs, taskDocs } = useStore()
  // R-108: chỉ so khớp với tài liệu của chính việc này.
  const mine = docs.filter((d) => taskDocs.some((td) => td.taskId === taskId && td.docId === d.id))
  const dispatch = useDispatch()
  const unit = unitById.get(personById.get(ME)?.unitId ?? '')
  const [raw, setRaw] = useState('')
  const [sizeKb, setSizeKb] = useState<number | undefined>(undefined)
  /** R-149: khoá tệp thật của tệp đầu tiên (bỏ khi gõ tay tên gốc khác). */
  const [firstKey, setFirstKey] = useState<string | undefined>(undefined)
  /** Tệp thêm (từ tệp thứ hai trở đi): mỗi tệp một tên chuẩn gợi ý, tải lên cùng lúc. */
  const [more, setMore] = useState<{ key: string; raw: string; std: string; sizeKb: number; fileKey?: string }[]>([])
  const [std, setStd] = useState<string | null>(null)
  const [caption, setCaption] = useState('')
  const finalName = std ?? suggestStandardName(mine, raw, unit?.code ?? 'KH')
  const plan = planVersion(mine, finalName)
  const input = 'h-9 w-full rounded-md border border-slate-300 px-2 text-sm'

  const takeFiles = (files: DraftFile[]) => {
    const [first, ...rest] = files
    if (first && !raw.trim()) {
      setRaw(first.name)
      setStd(null)
      setSizeKb(first.sizeKb)
      setFirstKey(first.source === 'MAY' ? first.key : undefined)
    } else if (first) {
      rest.unshift(first)
    }
    setMore((m) => [...m, ...rest.map((f) => ({ key: f.key, raw: f.name, std: suggestStandardName(mine, f.name, unit?.code ?? 'KH'), sizeKb: f.sizeKb, fileKey: f.source === 'MAY' ? f.key : undefined }))])
  }

  return (
    <ChatDropArea label="Thả tệp vào đây" onFiles={takeFiles}>
    <Modal
      title="Tải tệp"
      width={480}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Huỷ</Button>
          <Button
            variant="primary"
            disabled={(!raw.trim() || !finalName.trim()) && more.length === 0}
            onClick={() => {
              if (raw.trim() && finalName.trim()) dispatch({ type: 'UPLOAD_DOC', taskId, name: finalName.trim(), caption: caption.trim(), seriesId: plan.seriesId ?? '', version: plan.version, sizeKb, fileKey: firstKey })
              for (const f of more) {
                const p = planVersion(mine, f.std)
                dispatch({ type: 'UPLOAD_DOC', taskId, name: f.std.trim(), caption: '', seriesId: p.seriesId ?? '', version: p.version, sizeKb: f.sizeKb, fileKey: f.fileKey })
              }
              onClose()
            }}
          >
            Tải lên
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <FileDropZone onFiles={takeFiles} />
        <div>
          <label htmlFor="up-raw" className="mb-1 block text-xs font-semibold text-slate-600">Tên tệp gốc</label>
          <input id="up-raw" autoFocus value={raw} onChange={(e) => { setRaw(e.target.value); setStd(null) }} placeholder="Ví dụ: Báo cáo khảo sát.docx" className={input} />
        </div>
        <div>
          <label htmlFor="up-std" className="mb-1 block text-xs font-semibold text-slate-600">Tên chuẩn gợi ý</label>
          <input id="up-std" value={finalName} onChange={(e) => setStd(e.target.value)} placeholder="<MaDonVi>_<Ten_khong_dau>_v<NN>" className={input} />
          {raw.trim() && finalName !== raw.trim() && (
            <button type="button" data-keep-name onClick={() => setStd(raw.trim())} className="mt-1 text-xs font-medium text-indigo-700 hover:underline">Giữ tên gốc</button>
          )}
          <p className="mt-1 text-xs text-slate-500">
            Theo mẫu mã đơn vị ({unit?.code}) + tên không dấu + số phiên bản.
            {plan.seriesId && ` Trùng tài liệu đã có: tải lên thành phiên bản v${String(plan.version).padStart(2, '0')}.`}
          </p>
        </div>
        <div>
          <label htmlFor="up-cap" className="mb-1 block text-xs font-semibold text-slate-600">Chú thích (tuỳ chọn)</label>
          <input id="up-cap" value={caption} onChange={(e) => setCaption(e.target.value)} className={input} />
        </div>
        {more.length > 0 && (
          <ul data-upload-more aria-label="Tệp thêm" className="space-y-1.5">
            {more.map((f) => (
              <li key={f.key} className="flex items-center gap-2 text-xs">
                <input aria-label="Tên chuẩn của tệp thêm" value={f.std} onChange={(e) => setMore((m) => m.map((x) => (x.key === f.key ? { ...x, std: e.target.value } : x)))} className="h-8 min-w-0 flex-1 rounded border border-slate-300 px-1.5 text-xs" />
                <button type="button" aria-label={`Bỏ ${f.raw}`} onClick={() => setMore((m) => m.filter((x) => x.key !== f.key))} className="rounded px-1.5 text-slate-500 hover:bg-slate-100">×</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
    </ChatDropArea>
  )
}
