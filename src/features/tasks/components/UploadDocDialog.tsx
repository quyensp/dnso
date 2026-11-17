import { useRef, useState } from 'react'
import { ME } from '../../../mock/demoToday'
import { personById, unitById } from '../../../mock/directory'
import { useDispatch, useStore } from '../../../mock/store'
import { Button } from '../../../shared/ui/Button'
import { Modal } from '../../../shared/ui/Modal'
import { planVersion, suggestStandardName } from '../docRules'

/** R-108: hộp "Tải tệp": tên gốc, tên chuẩn gợi ý (sửa được), caption tuỳ chọn. */
export function UploadDocDialog({ taskId, onClose }: { taskId: string; onClose: () => void }) {
  const { docs, taskDocs } = useStore()
  // R-108: chỉ so khớp với tài liệu của chính việc này.
  const mine = docs.filter((d) => taskDocs.some((td) => td.taskId === taskId && td.docId === d.id))
  const dispatch = useDispatch()
  const unit = unitById.get(personById.get(ME)?.unitId ?? '')
  const [raw, setRaw] = useState('')
  const [sizeKb, setSizeKb] = useState<number | undefined>(undefined)
  const fileInput = useRef<HTMLInputElement>(null)
  const [std, setStd] = useState<string | null>(null)
  const [caption, setCaption] = useState('')
  const finalName = std ?? suggestStandardName(mine, raw, unit?.code ?? 'KH')
  const plan = planVersion(mine, finalName)
  const input = 'h-9 w-full rounded-md border border-slate-300 px-2 text-sm'

  return (
    <Modal
      title="Tải tệp"
      width={480}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Huỷ</Button>
          <Button
            variant="primary"
            disabled={!raw.trim() || !finalName.trim()}
            onClick={() => {
              dispatch({ type: 'UPLOAD_DOC', taskId, name: finalName.trim(), caption: caption.trim(), seriesId: plan.seriesId ?? '', version: plan.version, sizeKb })
              onClose()
            }}
          >
            Tải lên
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div>
          <Button size="sm" onClick={() => fileInput.current?.click()}>Chọn tệp từ máy…</Button>
          <input
            ref={fileInput}
            type="file"
            data-file-input
            aria-label="Chọn tệp từ máy"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) {
                setRaw(f.name)
                setStd(null)
                setSizeKb(Math.max(1, Math.round(f.size / 1024)))
              }
              e.target.value = ''
            }}
          />
        </div>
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
      </div>
    </Modal>
  )
}
