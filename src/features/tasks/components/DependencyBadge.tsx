import { DEP_LABELS, DEP_MEANING } from '../labels'
import type { DepType } from '../../../mock/types'
import { Badge } from '../../../shared/ui/Badge'
import type { RelationTone } from '../rules'

const TONES: Record<RelationTone, string> = {
  block: 'bg-red-100 text-red-800',
  ok: 'bg-emerald-100 text-emerald-800',
  info: 'bg-slate-100 text-slate-700',
  warn: 'bg-amber-100 text-amber-800',
}

/** Nhãn loại phụ thuộc, tooltip là nghĩa của loại (bảng 4.1). */
export function DepTypeBadge({ type }: { type: DepType }) {
  return <Badge title={DEP_MEANING[type]} tone="bg-indigo-50 text-indigo-700">{DEP_LABELS[type]}</Badge>
}

/** Ô Phụ thuộc trong danh sách (R-07): một hoặc hai dòng ngắn. */
export function DependencyBadge({ lines }: { lines: string[] }) {
  if (lines.length === 0) return null
  return (
    <div className="flex flex-col items-start gap-1">
      {lines.map((l) => (
        <Badge key={l} tone={l.startsWith('⏳') ? 'bg-amber-100 text-amber-900' : 'bg-red-100 text-red-800'} className="max-w-full">
          <span className="truncate">{l}</span>
        </Badge>
      ))}
    </div>
  )
}

export function toneClass(tone: RelationTone): string {
  return TONES[tone]
}
