import type { Slide } from '../synth'

export const SLIDE_W = 960
export const SLIDE_H = 540

/** Một trang chiếu 16:9. */
export function SynthSlide({ slide, index }: { slide: Slide; index: number }) {
  const max = Math.max(1, ...(slide.chart?.map((c) => c.value) ?? [1]))
  const dark = slide.kind === 'title' || slide.kind === 'end'
  return (
    <div
      data-vpage={index + 1}
      style={{ width: SLIDE_W, height: SLIDE_H, fontFamily: '"Segoe UI", Arial, sans-serif' }}
      className={`viewer-page viewer-slide relative mx-auto overflow-hidden shadow-md ${dark ? 'bg-indigo-900 text-white' : 'bg-white text-slate-900'}`}
    >
      {dark ? (
        <div className="flex h-full flex-col justify-center px-20">
          <div className="mb-6 h-1.5 w-24 bg-amber-400" />
          <h1 className="text-[40px] font-bold leading-tight">{slide.title}</h1>
          {slide.sub && <p className="mt-4 text-[20px] text-indigo-100">{slide.sub}</p>}
        </div>
      ) : (
        <div className="flex h-full flex-col px-16 py-12">
          <h2 className="border-b-4 border-indigo-600 pb-3 text-[30px] font-bold text-indigo-900">{slide.title}</h2>
          {slide.bullets && (
            <ul className="mt-8 space-y-4 text-[22px] leading-snug">
              {slide.bullets.map((b, i) => (
                <li key={i} className="flex gap-3">
                  <span className="mt-2.5 h-2.5 w-2.5 shrink-0 rounded-full bg-amber-500" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          )}
          {slide.chart && (
            <div className="mt-8 flex flex-1 items-end gap-6 border-b-2 border-l-2 border-slate-300 px-6 pb-0">
              {slide.chart.map((c) => (
                <div key={c.label} className="flex h-full flex-1 flex-col items-center justify-end">
                  <span className="mb-1 text-[16px] font-semibold">{c.value}</span>
                  <div className="w-full rounded-t bg-indigo-500" style={{ height: `${(c.value / max) * 75}%` }} />
                  <span className="mt-2 h-12 text-center text-[13px] leading-tight text-slate-600">{c.label}</span>
                </div>
              ))}
            </div>
          )}
          {slide.table && (
            <table className="mt-8 w-full border-collapse text-[20px]">
              <thead>
                <tr>{slide.table.head.map((h) => <th key={h} className="bg-indigo-600 px-4 py-2 text-left font-semibold text-white">{h}</th>)}</tr>
              </thead>
              <tbody>
                {slide.table.rows.map((r, i) => (
                  <tr key={i} className={i % 2 ? 'bg-indigo-50' : ''}>
                    {r.map((c, j) => <td key={j} className={`px-4 py-2 ${j > 0 ? 'text-right tabular-nums' : ''}`}>{c}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <span className="absolute bottom-4 right-6 text-[13px] text-slate-400">{index + 1}</span>
        </div>
      )}
    </div>
  )
}
