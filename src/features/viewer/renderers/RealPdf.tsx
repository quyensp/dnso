import { useEffect, useRef, useState } from 'react'
import { openPdf, PT } from '../pdf'
import { Loading } from './RealRenderers'

/** PDF thật: vẽ từng trang bằng pdf.js (trang tới gần mới vẽ), có lớp chữ để bôi, chép và tìm; nhảy mục lục, thu phóng giống Word. */
export function RealPdf({ file, onReady, onError }: { file: File; onReady: () => void; onError: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(true)
  useEffect(() => {
    const el = box.current
    if (!el) return
    let alive = true
    let cleanup = () => {}
    void (async () => {
      const { pdfjs, task, pdf } = await openPdf(file)
      const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && void draw(Number((e.target as HTMLElement).dataset.vpage))), { rootMargin: '800px' })
      cleanup = () => {
        io.disconnect()
        void task.destroy()
      }
      if (!alive) return cleanup()
      const drawn = new Set<number>()
      const draw = async (n: number) => {
        if (drawn.has(n) || !alive) return
        drawn.add(n)
        try {
          const page = await pdf.getPage(n)
          const viewport = page.getViewport({ scale: PT * 2 })
          const canvas = document.createElement('canvas')
          canvas.width = viewport.width
          canvas.height = viewport.height
          canvas.className = 'absolute inset-0 h-full w-full'
          el.querySelector(`[data-vpage="${n}"]`)?.prepend(canvas)
          await page.render({ canvasContext: canvas.getContext('2d')!, viewport }).promise
        } catch {
          /* đóng trình xem giữa chừng hoặc trang hỏng: để trang trắng */
        }
      }
      el.innerHTML = ''
      const texts: { n: number; layer: HTMLElement }[] = []
      for (let n = 1; n <= pdf.numPages; n++) {
        const vp = (await pdf.getPage(n)).getViewport({ scale: PT })
        if (!alive) return
        const div = document.createElement('div')
        div.dataset.vpage = String(n)
        div.className = 'viewer-page relative mx-auto mb-4 overflow-hidden bg-white shadow-md'
        div.style.width = `${vp.width}px`
        div.style.height = `${vp.height}px`
        const layer = document.createElement('div')
        layer.className = 'pdf-text'
        layer.style.setProperty('--scale-factor', String(PT))
        div.append(layer)
        el.append(div)
        texts.push({ n, layer })
        io.observe(div)
      }
      setBusy(false)
      onReady()
      for (const t of texts) {
        if (!alive) return
        try {
          const page = await pdf.getPage(t.n)
          await new pdfjs.TextLayer({ textContentSource: await page.getTextContent(), container: t.layer, viewport: page.getViewport({ scale: PT }) }).render()
        } catch {
          /* trang không có lớp chữ (ảnh quét) */
        }
      }
      if (alive) onReady()
    })().catch(() => alive && onError())
    return () => {
      alive = false
      cleanup()
    }
  }, [file, onReady, onError])
  return (
    <>
      {busy && <Loading />}
      <div ref={box} data-pdf-pages />
    </>
  )
}
