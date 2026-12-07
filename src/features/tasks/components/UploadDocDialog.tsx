import { X } from 'lucide-react'
import { useState } from 'react'
import { ME } from '../../../mock/demoToday'
import { useDispatch, useLookups, useStore } from '../../../mock/store'
import type { Doc, DocRole } from '../../../mock/types'
import { Button } from '../../../shared/ui/Button'
import { Modal } from '../../../shared/ui/Modal'
import { useToast } from '../../../shared/ui/Toast'
import { shortNameOf, splitExt, suggestFileName } from '../../files/naming'
import { RenamableFile } from '../../files/RenamableFile'
import { seriesFor, suggestForTask } from '../../files/uploadPlan'
import { autoRole, CAPTION_MAX } from '../docRules'
import { ROLE_LABELS } from '../labels'
import type { DraftFile } from '../useComposerDraft'
import { FileKindIcon } from './AttachStrip'
import { ChatDropArea } from './ChatDropArea'
import { FileDropZone } from './FileDropZone'

interface Row {
  key: string
  original: string
  name: string
  rule: string
  kind: string
  sizeKb: number
  caption: string
}

/** YK-079, YK-081: tải tệp vào việc: mỗi tệp một dòng, tên đổi theo quy tắc, có chỗ ghi chú thích. `replace`: tải bản mới của tài liệu đó. */
export function UploadDocDialog({ taskId, replace, onClose }: { taskId: string; replace?: Doc; onClose: () => void }) {
  const { docs, taskDocs } = useStore()
  const { taskById } = useLookups()
  const dispatch = useDispatch()
  const toast = useToast()
  // R-108: chỉ so khớp với tài liệu của chính việc này.
  const mine = docs.filter((d) => taskDocs.some((td) => td.taskId === taskId && td.docId === d.id))
  const [rows, setRows] = useState<Row[]>([])
  const [role, setRole] = useState<DocRole>(autoRole(taskById.get(taskId), ME))

  const takeFiles = (files: DraftFile[]) => {
    const next = replace ? Math.max(...mine.filter((d) => d.seriesId === replace.seriesId).map((d) => d.version), replace.version) + 1 : 1
    const made = files.map((f): Row => {
      const original = f.originalName ?? f.name
      const rule = replace ? suggestFileName(`x.${splitExt(original).ext}`, { series: { shortName: shortNameOf(replace.name), nextVersion: next } }) : suggestForTask(mine, original)
      return { key: f.key, original, name: rule, rule, kind: f.kind, sizeKb: f.sizeKb, caption: '' }
    })
    setRows((r) => (replace ? made.slice(0, 1) : [...r, ...made]))
  }
  const seriesIdOf = (r: Row) => replace?.seriesId ?? seriesFor(mine, r.name)?.seriesId
  const patch = (key: string, p: Partial<Row>) => setRows((all) => all.map((x) => (x.key === key ? { ...x, ...p } : x)))

  const submit = () => {
    dispatch({
      type: 'ADD_FILES_TO_TASK',
      taskId,
      role,
      files: rows.map((r) => ({ name: r.name, sizeKb: r.sizeKb, caption: r.caption.trim(), fileKey: r.key, originalName: r.original, seriesId: seriesIdOf(r) })),
    })
    toast({ title: replace ? `Đã tải bản mới của ${replace.name}` : `Đã tải ${rows.length} tệp` })
    onClose()
  }

  return (
    <ChatDropArea label="Thả tệp vào đây" onFiles={takeFiles}>
      <Modal title={replace ? 'Tải bản mới' : 'Tải tệp'} width={560} onClose={onClose} footer={<><Button onClick={onClose}>Huỷ</Button><Button variant="primary" disabled={rows.length === 0} onClick={submit}>Tải lên</Button></>}>
        <div className="space-y-3">
          {replace && <p className="text-sm text-slate-600 [overflow-wrap:anywhere]">Bản mới của <strong className="text-slate-900">{replace.name}</strong></p>}
          <FileDropZone onFiles={takeFiles} label={rows.length ? (replace ? 'Chọn tệp khác' : 'Thêm tệp khác') : undefined} />
          {rows.length > 0 && (
            <ul data-upload-rows className="space-y-1.5">
              {rows.map((r) => (
                <li key={r.key} className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs">
                  <div className="flex items-start gap-2">
                    <FileKindIcon kind={r.kind} size={22} />
                    <RenamableFile name={r.name} originalName={r.original} ruleName={r.rule} onRename={(name) => patch(r.key, { name })}>
                      <span className="block truncate text-sm font-medium text-slate-800" title={r.name}>{r.name}</span>
                      {!replace && seriesIdOf(r) && <span className="text-indigo-700">Bản mới của tài liệu đã có, vào đúng nhóm cũ</span>}
                    </RenamableFile>
                    <button type="button" aria-label={`Bỏ ${r.original}`} onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))} className="rounded p-1 text-slate-500 hover:bg-slate-200"><X size={14} /></button>
                  </div>
                  <input value={r.caption} maxLength={CAPTION_MAX} onChange={(e) => patch(r.key, { caption: e.target.value })} placeholder="Chú thích (không bắt buộc)" aria-label={`Chú thích cho ${r.name}`} className="mt-1.5 h-7 w-full rounded border border-slate-300 bg-white px-1.5 text-xs" />
                </li>
              ))}
            </ul>
          )}
          {rows.some((r) => !seriesIdOf(r)) && (
            <label className="flex items-center gap-2 text-sm text-slate-700">
              Vào nhóm
              <select aria-label="Vào nhóm" value={role} onChange={(e) => setRole(e.target.value as DocRole)} className="h-8 rounded-md border border-slate-300 bg-white px-1.5 text-sm">
                {(['DAU_VAO', 'DANG_LAM'] as const).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </select>
            </label>
          )}
        </div>
      </Modal>
    </ChatDropArea>
  )
}
