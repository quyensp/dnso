/** Nạp pdf.js khi cần (không vào gói chính). */
export async function openPdf(file: File) {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  const task = pdfjs.getDocument({ data: await file.arrayBuffer() })
  return { pdfjs, task, pdf: await task.promise }
}

/** Điểm PDF → px màn hình ở mức 100%. */
export const PT = 96 / 72
