import type { Block } from '../synth'

/** Khổ A4 ở 96 dpi. */
export const A4_W = 794
export const A4_H = 1123

function BlockView({ b, pdf }: { b: Block; pdf: boolean }) {
  switch (b.t) {
    case 'header':
      return (
        <div className="mb-6 grid grid-cols-2 gap-4 text-center text-[12.5px] leading-snug">
          <div>
            <p className="font-semibold uppercase">Trung tâm Đổi mới sáng tạo</p>
            <p className="font-bold uppercase">{b.unit}</p>
            <p className="mx-auto mt-1 w-24 border-t border-black" />
          </div>
          <div>
            <p className="font-bold uppercase">Cộng hòa xã hội chủ nghĩa Việt Nam</p>
            <p className="font-semibold">Độc lập – Tự do – Hạnh phúc</p>
            <p className="mx-auto mt-1 w-40 border-t border-black" />
            <p className="mt-2 italic">{b.place}</p>
          </div>
        </div>
      )
    case 'title':
      return (
        <div className="mb-5 text-center">
          <h1 className={`font-bold uppercase leading-snug ${pdf ? 'text-[19px]' : 'text-[18px] text-[#1f3864]'}`}>{b.text}</h1>
          {b.sub && <p className="mt-1 text-[13.5px] italic">({b.sub})</p>}
        </div>
      )
    case 'h':
      return <h2 className={`mb-2 mt-4 font-bold ${pdf ? 'text-[15px]' : 'text-[15px] text-[#2f5496]'}`}>{b.text}</h2>
    case 'p':
      return <p className={`mb-2.5 indent-8 text-[13.5px] leading-[1.6] ${pdf ? 'text-justify' : ''}`}>{b.text}</p>
    case 'table':
      return (
        <figure className="my-3">
          <figcaption className="mb-1 text-center text-[12.5px] font-semibold italic">{b.caption}</figcaption>
          <table className="w-full border-collapse text-[12.5px]">
            <thead>
              <tr>
                {b.head.map((h) => (
                  <th key={h} className={`border border-slate-500 px-2 py-1 text-left font-semibold ${pdf ? 'bg-slate-100' : 'bg-[#d9e2f3]'}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((c, j) => (
                    <td key={j} className={`border border-slate-500 px-2 py-1 ${j > 0 && /^[\d.,]+$/.test(c) ? 'text-right tabular-nums' : ''}`}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </figure>
      )
    case 'sign':
      return (
        <div className="mt-8 flex justify-end">
          <div className="w-64 text-center text-[13.5px]">
            <p className="font-bold">{b.role}</p>
            <p className="text-[12px] italic">(Ký, ghi rõ họ tên)</p>
            <p className="mt-14 font-semibold">{b.name}</p>
          </div>
        </div>
      )
  }
}

/** Một trang A4 trắng. DOCX: chữ không chân, tiêu đề xanh; PDF: chữ có chân, căn đều, có đầu trang và số trang. */
export function SynthPage({ blocks, index, total, pdf, title }: { blocks: Block[]; index: number; total: number; pdf: boolean; title: string }) {
  return (
    <div
      data-vpage={index + 1}
      style={{ width: A4_W, height: A4_H, fontFamily: pdf ? '"Times New Roman", Times, serif' : 'Calibri, Carlito, "Segoe UI", Arial, sans-serif' }}
      className={`viewer-page relative mx-auto overflow-hidden bg-white text-black ${pdf ? 'shadow-[0_1px_4px_rgba(0,0,0,0.5)]' : 'shadow-md'}`}
    >
      {pdf && (
        <div className="absolute inset-x-[76px] top-8 flex justify-between border-b border-slate-400 pb-1 text-[11px] text-slate-600">
          <span className="truncate">{title}</span>
          <span>Lưu hành nội bộ</span>
        </div>
      )}
      <div className="px-[76px] pt-[76px]">
        {blocks.map((b, i) => (
          <BlockView key={i} b={b} pdf={pdf} />
        ))}
      </div>
      {pdf && <div className="absolute inset-x-0 bottom-8 text-center text-[11px] text-slate-600">Trang {index + 1}/{total}</div>}
    </div>
  )
}
