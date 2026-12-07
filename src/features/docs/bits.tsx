import { ME } from '../../mock/demoToday'
import { personName } from '../../mock/directory'
import { useStore } from '../../mock/store'
import type { Doc, TaskDoc } from '../../mock/types'
import { daysSince, formatDateTime } from '../../shared/format'

/** Tên tệp rút ở giữa: phần cuối (số bản, đuôi) luôn thấy. */
export function MidName({ name, className = '' }: { name: string; className?: string }) {
  const cut = Math.max(0, name.length - 9)
  return (
    <span title={name} className={`flex min-w-0 ${className}`}>
      <span className="truncate whitespace-pre">{name.slice(0, cut)}</span>
      <span className="shrink-0 whitespace-pre">{name.slice(cut)}</span>
    </span>
  )
}

const tag = 'shrink-0 rounded px-1 text-[10px] font-semibold leading-4'

/** Đạt / Cần sửa; "Mới" là tệp Kết quả người khác vừa gửi mà mình chưa mở. */
export function DocTag({ doc, td }: { doc: Doc; td: TaskDoc }) {
  const { docSeen } = useStore()
  const r = td.review
  if (r) {
    const tip = `${personName(r.by)} · ${formatDateTime(r.at)}${r.note ? `\n${r.note}` : ''}`
    return r.result === 'DAT' ? <span data-doc-review="DAT" title={tip} className={`${tag} bg-emerald-100 text-emerald-800`}>Đạt</span> : <span data-doc-review="CAN_SUA" title={tip} className={`${tag} bg-amber-100 text-amber-900`}>Cần sửa</span>
  }
  const isNew = td.role === 'KET_QUA' && doc.uploaderId !== ME && !docSeen?.[ME]?.includes(doc.id) && daysSince(doc.uploadedAt) <= 3
  return isNew ? <span data-doc-new className={`${tag} bg-red-100 text-red-700`}>Mới</span> : null
}
