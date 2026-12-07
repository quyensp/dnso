import { useEffect, useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Loading } from './RealRenderers'

/** Tách phần khai báo đầu tệp (front matter) khỏi nội dung. */
function splitFrontMatter(src: string): { meta: string; body: string } {
  const m = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(src)
  return m && /^[\w-]+:/m.test(m[1]) ? { meta: m[1], body: src.slice(m[0].length) } : { meta: '', body: src }
}

/** YK-066: tệp .md hiển thị có định dạng (tiêu đề, bảng, danh sách, ô đánh dấu, mã). Không chạy HTML trong tệp. */
export function RealMarkdown({ file, onReady, onError }: { file: File; onReady: () => void; onError: () => void }) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    file.text().then((t) => alive && setSrc(t)).catch(() => alive && onError())
    return () => {
      alive = false
    }
  }, [file, onError])
  useEffect(() => {
    if (src !== null) onReady()
  }, [src, onReady])
  if (src === null) return <Loading />
  const { meta, body } = splitFrontMatter(src)
  return (
    <article data-vfit data-md className="md-view mx-auto w-[860px] max-w-full bg-white px-8 py-8 text-slate-900 shadow-md md:px-14">
      {meta && (
        <details data-viewer-chrome className="mb-5 rounded border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-600">
          <summary className="cursor-pointer font-semibold">Thông tin đầu tệp</summary>
          <pre className="mt-1 whitespace-pre-wrap break-words">{meta}</pre>
        </details>
      )}
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          // Chỉ mở liên kết ra ngoài; liên kết tới tệp khác trong máy người gửi thì chỉ hiện chữ.
          a: ({ href, children }) => (href && /^(https?:|mailto:)/i.test(href) ? <a href={href} target="_blank" rel="noreferrer noopener">{children}</a> : <span title={href}>{children}</span>),
          img: ({ src: s, alt }) => (typeof s === 'string' && /^https?:/i.test(s) ? <img src={s} alt={alt ?? ''} referrerPolicy="no-referrer" /> : <em>[Ảnh: {alt || s}]</em>),
          table: ({ children }) => <div className="md-table"><table>{children}</table></div>,
        }}
      >
        {body.trim() || '*(Tệp trống)*'}
      </Markdown>
    </article>
  )
}
