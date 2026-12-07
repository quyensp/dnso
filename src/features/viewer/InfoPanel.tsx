import { X } from 'lucide-react'
import { useState } from 'react'
import { EditDocDialog } from '../docs/DocDialogs'
import { unitById } from '../../mock/directory'
import { useStore } from '../../mock/store'
import type { Doc } from '../../mock/types'
import { formatDate, formatSize } from '../../shared/format'
import { PersonName } from '../people/PersonName'
import { ROLE_LABELS } from '../tasks/labels'
import { isDraftItem } from './items'
import { KIND_LABELS, viewKind } from './kinds'

const ver = (n: number) => `v${String(n).padStart(2, '0')}`

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-2 py-1">
      <dt className="text-slate-500">{label}</dt>
      <dd className="min-w-0 break-words text-slate-900">{children}</dd>
    </div>
  )
}

/** R-149: khung Thông tin: thuộc tính, các phiên bản cùng seriesId, nơi dùng tệp. */
export function InfoPanel({ doc, real, onPickVersion, onOpenUse, onClose }: { doc: Doc; real: boolean; onPickVersion: (id: string) => void; onOpenUse: (path: string) => void; onClose: () => void }) {
  const { docs, taskDocs, tasks, leaveRequests } = useStore()
  const versions = docs.filter((d) => d.seriesId === doc.seriesId).sort((a, b) => b.version - a.version)
  const uses = taskDocs.filter((td) => td.taskId && td.docId === doc.id)
  const [editing, setEditing] = useState(false)
  const leaveId = /^(DT-\d{4}-\d{4})#/.exec(doc.id)?.[1]
  return (
    <div className="flex h-full min-h-0 flex-col bg-white text-sm text-slate-800">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2">
        <h2 className="text-base font-semibold">Thông tin</h2>
        <button type="button" aria-label="Đóng khung Thông tin" onClick={onClose} className="rounded p-1.5 text-slate-500 hover:bg-slate-100">
          <X size={18} />
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3">
        <dl data-info-props>
          <Row label="Tên">{doc.name}</Row>
          {doc.originalName && doc.originalName !== doc.name && <Row label="Tên gốc"><span data-original-name>{doc.originalName}</span></Row>}
          <Row label="Loại">{KIND_LABELS[viewKind(doc.kind)]} ({doc.kind})</Row>
          <Row label="Kích thước">{formatSize(doc.sizeKb)}</Row>
          <Row label="Người tải lên"><PersonName id={doc.uploaderId} variant="chip" size={20} /></Row>
          <Row label="Ngày tải lên">{isDraftItem(doc) ? 'Chưa lưu (đang soạn)' : formatDate(doc.uploadedAt)}</Row>
          <Row label="Đơn vị">{unitById.get(doc.unitId)?.name ?? doc.unitId}</Row>
          <Row label="Nội dung">{real ? (/^(public|sample):/.test(doc.fileKey ?? '') ? 'Tệp mẫu có nội dung' : 'Tệp thật đã tải lên') : 'Tệp mẫu của bản demo'}</Row>
          {docs.some((d) => d.id === doc.id) ? (
            <Row label="Chú thích">{doc.caption} <button type="button" data-edit-caption onClick={() => setEditing(true)} className="font-medium text-indigo-700 hover:underline">{doc.caption ? 'Sửa' : 'Thêm'}</button></Row>
          ) : (
            doc.caption && <Row label="Chú thích">{doc.caption}</Row>
          )}
        </dl>
        {editing && <EditDocDialog doc={doc} onClose={() => setEditing(false)} />}
        {versions.length > 1 && (
          <section aria-label="Các phiên bản">
            <h3 className="mb-1 text-xs font-semibold uppercase text-slate-500">Phiên bản ({versions.length})</h3>
            <ul className="space-y-1">
              {versions.map((v) => (
                <li key={v.id}>
                  <button
                    type="button"
                    data-version={v.id}
                    aria-current={v.id === doc.id ? 'true' : undefined}
                    onClick={() => onPickVersion(v.id)}
                    className={`w-full rounded-md border px-2 py-1.5 text-left ${v.id === doc.id ? 'border-indigo-400 bg-indigo-50' : 'border-slate-200 hover:bg-slate-50'}`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="rounded bg-slate-200 px-1.5 text-xs font-semibold text-slate-700">{ver(v.version)}</span>
                      <span className="min-w-0 flex-1 truncate font-medium">{v.name}</span>
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">{formatDate(v.uploadedAt)} · {unitById.get(v.unitId)?.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section aria-label="Nơi sử dụng">
          <h3 className="mb-1 text-xs font-semibold uppercase text-slate-500">Nơi sử dụng</h3>
          {uses.length === 0 && !leaveId && <p className="text-slate-500">Chưa gắn vào việc nào.</p>}
          <ul className="space-y-1">
            {uses.map((u) => {
              const leave = leaveRequests.find((r) => r.id === u.taskId)
              const task = tasks.find((t) => t.id === u.taskId)
              if (!task && !leave) return null
              return (
                <li key={u.taskId}>
                  <button type="button" data-use={u.taskId} onClick={() => onOpenUse(leave ? `/don-tu?don=${u.taskId}` : `/giao-viec?viec=${u.taskId}`)} className="w-full rounded-md px-2 py-1.5 text-left hover:bg-slate-50">
                    <span className="block truncate font-medium text-indigo-700">{u.taskId} · {task?.name ?? 'Đơn từ'}</span>
                    <span className="text-xs text-slate-500">{leave ? 'Trao đổi của đơn' : ROLE_LABELS[u.role]}</span>
                  </button>
                </li>
              )
            })}
            {leaveId && (
              <li>
                <button type="button" data-use={leaveId} onClick={() => onOpenUse(`/don-tu?don=${leaveId}`)} className="w-full rounded-md px-2 py-1.5 text-left hover:bg-slate-50">
                  <span className="block font-medium text-indigo-700">{leaveId}</span>
                  <span className="text-xs text-slate-500">Tệp đính kèm của đơn</span>
                </button>
              </li>
            )}
          </ul>
        </section>
      </div>
    </div>
  )
}
