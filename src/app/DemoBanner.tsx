import { DEMO_NOW_LABEL } from '../shared/format'

export function DemoBanner() {
  return (
    <div className="shrink-0 bg-amber-300 px-3 py-1 text-center text-xs font-semibold tracking-wide text-amber-950">
      DEMO — DỮ LIỆU GIẢ · Ngày mô phỏng: {DEMO_NOW_LABEL} · Tên nhân sự thật, nội dung công việc là giả
    </div>
  )
}
