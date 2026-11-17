import { useEffect, useRef, useState, type RefObject } from 'react'
import type { Sheet } from '../synth'

/** URL tạm cho một Blob; thu hồi khi đổi tệp hoặc đóng trình xem. */
export function useObjectUrl(file: Blob | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!file) return
    const u = URL.createObjectURL(file)
    setUrl(u)
    return () => {
      URL.revokeObjectURL(u)
      setUrl(null)
    }
  }, [file])
  return url
}

export function Loading({ text = 'Đang mở tệp…' }: { text?: string }) {
  return <p role="status" className="mx-auto mt-16 w-fit rounded-md bg-white/90 px-4 py-2 text-sm text-slate-700">{text}</p>
}

/** PDF thật: trình xem gốc của trình duyệt. */
export function RealPdf({ file, name, frameRef }: { file: File; name: string; frameRef: RefObject<HTMLIFrameElement> }) {
  const url = useObjectUrl(file)
  if (!url) return <Loading />
  return <iframe ref={frameRef} title={`Xem ${name}`} src={url} className="h-full w-full border-0 bg-white" />
}

/** Ảnh thật. */
export function RealImage({ file, name, onReady }: { file: File; name: string; onReady: () => void }) {
  const url = useObjectUrl(file)
  if (!url) return <Loading />
  return <img data-vfit src={url} alt={name} onLoad={onReady} className="mx-auto block max-w-none bg-white shadow-md" />
}

/** txt / md / json / log: chữ thuần; JSON được dàn dòng. */
export function RealText({ file, kind, onReady }: { file: File; kind: string; onReady: () => void }) {
  const [text, setText] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    void file.text().then((t) => {
      if (!alive) return
      if (kind === 'JSON') {
        try {
          t = JSON.stringify(JSON.parse(t), null, 2)
        } catch {
          /* giữ nguyên nếu JSON lỗi */
        }
      }
      setText(t)
    })
    return () => {
      alive = false
    }
  }, [file, kind])
  useEffect(() => {
    if (text !== null) onReady()
  }, [text, onReady])
  if (text === null) return <Loading />
  return (
    <pre data-vfit className="mx-auto w-[min(860px,100%)] whitespace-pre-wrap break-words rounded bg-white p-6 font-mono text-[13px] leading-relaxed text-slate-900 shadow-md">
      {text || '(Tệp trống)'}
    </pre>
  )
}

/** DOCX thật: docx-preview, nạp động khi cần. */
export function RealDocx({ file, onReady, onError }: { file: File; onReady: () => void; onError: () => void }) {
  const body = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(true)
  useEffect(() => {
    let alive = true
    const el = body.current
    if (!el) return
    el.innerHTML = ''
    void import('docx-preview')
      .then((m) => m.renderAsync(file, el, el, { inWrapper: true, className: 'docx', breakPages: true, ignoreLastRenderedPageBreak: false, renderHeaders: true, renderFooters: true }))
      .then(() => {
        if (!alive) return
        el.querySelectorAll<HTMLElement>('section.docx').forEach((s, i) => {
          s.dataset.vpage = String(i + 1)
          s.classList.add('viewer-page')
        })
        setBusy(false)
        onReady()
      })
      .catch(() => alive && onError())
    return () => {
      alive = false
    }
  }, [file, onReady, onError])
  return (
    <>
      {busy && <Loading />}
      <div ref={body} className="viewer-docx" />
    </>
  )
}

/** XLSX/XLS/CSV thật: đọc bằng SheetJS (nạp động) thành các trang tính cho lưới chung. */
export async function parseSheets(file: File): Promise<Sheet[]> {
  const XLSX = await import('xlsx')
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true })
  return wb.SheetNames.map((name) => ({
    name,
    rows: XLSX.utils.sheet_to_json<(string | number)[]>(wb.Sheets[name], { header: 1, raw: false, defval: '', blankrows: false }),
  }))
}
