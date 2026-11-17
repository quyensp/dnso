import { fmtNum, type Cell, type Sheet } from '../synth'

export function colName(i: number): string {
  let s = ''
  let n = i + 1
  while (n > 0) {
    const m = (n - 1) % 26
    s = String.fromCharCode(65 + m) + s
    n = Math.floor((n - 1) / 26)
  }
  return s
}

const isNum = (c: Cell) => typeof c === 'number' || (typeof c === 'string' && /^-?[\d.,]+%?$/.test(c.trim()) && /\d/.test(c))
const show = (c: Cell) => (typeof c === 'number' ? fmtNum(c) : c)

const ROWNUM_W = 44
const HEAD_H = 24

/**
 * R-149: lưới bảng tính dùng chung cho tệp mẫu và tệp thật (SheetJS): chữ cột, số dòng, cố định dòng tiêu đề (dòng 1)
 * và cột đầu tiên.
 */
export function SheetGrid({ sheet, maxRows = 1000, maxCols = 60 }: { sheet: Sheet; maxRows?: number; maxCols?: number }) {
  const rows = sheet.rows.slice(0, maxRows)
  const cols = Math.min(maxCols, Math.max(1, ...rows.map((r) => r.length)))
  const widths = Array.from({ length: cols }, (_, j) => {
    const len = Math.max(...rows.slice(0, 200).map((r) => String(show(r[j] ?? '')).length), 3)
    return Math.max(64, Math.min(280, len * 7.5 + 16))
  })
  const first = widths[0] ?? 80
  const cell = 'border-b border-r border-slate-200 px-2 py-0.5 whitespace-nowrap overflow-hidden text-ellipsis'
  const head = 'border-b border-r border-slate-300 bg-slate-100 text-center text-[11px] font-medium text-slate-600'
  return (
    <div data-vfit className="inline-block bg-white align-top">
      <table className="border-separate border-spacing-0 text-[12.5px] text-slate-900" style={{ tableLayout: 'fixed', width: ROWNUM_W + widths.reduce((a, w) => a + w, 0), fontFamily: 'Calibri, Carlito, "Segoe UI", Arial, sans-serif' }}>
        <colgroup>
          <col style={{ width: ROWNUM_W }} />
          {widths.map((w, j) => <col key={j} style={{ width: w }} />)}
        </colgroup>
        <thead>
          <tr data-search-skip>
            <th className={`${head} sticky left-0 top-0 z-30`} style={{ height: HEAD_H }} aria-label="Góc bảng" />
            {widths.map((_, j) => (
              <th key={j} scope="col" className={`${head} sticky top-0 ${j === 0 ? 'z-30' : 'z-20'}`} style={{ height: HEAD_H, ...(j === 0 ? { left: ROWNUM_W } : {}) }}>
                {colName(j)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const header = i === 0
            return (
              <tr key={i}>
                <th scope="row" data-search-skip className={`${head} sticky left-0 ${header ? 'z-30' : 'z-10'}`} style={header ? { top: HEAD_H } : undefined}>
                  {i + 1}
                </th>
                {Array.from({ length: cols }, (_, j) => {
                  const c = r[j] ?? ''
                  const sticky = header || j === 0
                  return (
                    <td
                      key={j}
                      title={String(show(c))}
                      className={`${cell} ${header ? 'bg-emerald-50 font-semibold' : 'bg-white'} ${!header && isNum(c) ? 'text-right tabular-nums' : ''} ${sticky ? 'sticky' : ''} ${header && j === 0 ? 'z-30' : header ? 'z-20' : j === 0 ? 'z-10' : ''}`}
                      style={{ ...(header ? { top: HEAD_H } : {}), ...(j === 0 ? { left: ROWNUM_W, maxWidth: first } : {}) }}
                    >
                      {show(c)}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
      {sheet.rows.length > maxRows && <p className="px-2 py-1 text-xs text-slate-500">Đang hiện {maxRows}/{sheet.rows.length} dòng.</p>}
    </div>
  )
}
