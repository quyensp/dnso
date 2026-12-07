/**
 * R-149: nội dung thật của tệp người dùng tải lên trong phiên.
 * - Bộ nhớ: `Map` theo khoá tệp (`DraftFile.key`, ghi vào `Doc.fileKey`), không đưa File vào state của reducer.
 * - IndexedDB: lưu bền theo mã tài liệu (`F-19`…) để tải lại trang vẫn xem được; tệp của đơn từ lưu theo khoá tệp.
 * - Reset demo xoá cả hai.
 */

/** YK-070: nội dung tệp .md mẫu, chỉ nạp khi mở. */
const SAMPLE = 'sample:'
const PUBLIC = 'public:'
const samples = import.meta.glob<string>('../../mock/mdSamples/*.md', { query: '?raw', import: 'default' })

const mem = new Map<string, File>()
const persisted = new Set<string>()

const DB_NAME = 'sp007-files'
const STORE = 'blobs'

let dbPromise: Promise<IDBDatabase | null> | null = null

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => req.result.createObjectStore(STORE)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
  return dbPromise
}

function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  return openDb().then(
    (db) =>
      new Promise<T | undefined>((resolve) => {
        if (!db) return resolve(undefined)
        try {
          const req = run(db.transaction(STORE, mode).objectStore(STORE))
          req.onsuccess = () => resolve(req.result)
          req.onerror = () => resolve(undefined)
        } catch {
          resolve(undefined)
        }
      }),
  )
}

/** Giữ tệp thật (gọi từ `draftFromFile`). */
export function registerFile(key: string, file: File): void {
  mem.set(key, file)
}

export const hasMemoryFile = (key: string | undefined): boolean => !!key && mem.has(key)

/** Ghi tệp vào IndexedDB theo `storeKey` (mã tài liệu) nếu tệp còn trong bộ nhớ và chưa ghi. */
export function persistUpload(storeKey: string, fileKey: string): void {
  const f = mem.get(fileKey)
  if (!f || persisted.has(storeKey)) return
  persisted.add(storeKey)
  void tx('readwrite', (s) => s.put(f, storeKey))
}

/** Mục xem được có nội dung thật: tìm trong bộ nhớ, rồi IndexedDB theo mã, rồi theo khoá tệp. */
export async function loadRealFile(item: { id: string; fileKey?: string }): Promise<File | undefined> {
  if (!item.fileKey) return undefined
  const inMem = mem.get(item.fileKey)
  if (inMem) return inMem
  if (item.fileKey.startsWith(SAMPLE)) {
    const name = item.fileKey.slice(SAMPLE.length)
    const text = await samples[`../../mock/mdSamples/${name}`]?.().catch(() => undefined)
    return text === undefined ? undefined : new File([text], name, { type: 'text/markdown' })
  }
  // YK-082: tệp mẫu đủ loại trong public/samples.
  if (item.fileKey.startsWith(PUBLIC)) {
    const name = item.fileKey.slice(PUBLIC.length)
    const blob = await fetch(`${import.meta.env.BASE_URL}samples/${name}`)
      .then((r) => (r.ok && !r.headers.get('content-type')?.startsWith('text/html') ? r.blob() : undefined))
      .catch(() => undefined)
    return blob && new File([blob], name, { type: blob.type })
  }
  const got = (await tx<File>('readonly', (s) => s.get(item.id))) ?? (await tx<File>('readonly', (s) => s.get(item.fileKey!)))
  if (got instanceof Blob) {
    const file = got instanceof File ? got : new File([got], item.id)
    mem.set(item.fileKey, file)
    return file
  }
  return undefined
}

/** Reset demo: bỏ mọi tệp thật. */
export function clearUploads(): void {
  mem.clear()
  persisted.clear()
  void tx('readwrite', (s) => s.clear())
}

export const MOCK_DOWNLOAD_TOAST = 'Bản demo: tệp mẫu không có nội dung thật'

/** Tải về: tệp thật thì tải đúng nội dung, tệp mẫu thì báo toast. */
export async function downloadItem(item: { id: string; name: string; fileKey?: string }, toast: (t: { title: string }) => void): Promise<void> {
  const f = await loadRealFile(item)
  if (!f) {
    toast({ title: MOCK_DOWNLOAD_TOAST })
    return
  }
  saveBlob(f, item.name)
}

/** Lưu một Blob về máy. */
export function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** In PDF: nạp bản gốc vào khung ẩn rồi mở hộp in (đủ trang, chữ nét); không được thì mở tab mới. */
export function printPdf(file: Blob): void {
  const url = URL.createObjectURL(new Blob([file], { type: 'application/pdf' }))
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.tabIndex = -1
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0'
  frame.onload = () =>
    window.setTimeout(() => {
      try {
        frame.contentWindow!.focus()
        frame.contentWindow!.print()
      } catch {
        openBlobInNewTab(file)
      }
    }, 300)
  frame.src = url
  document.body.appendChild(frame)
  // Hộp in của PDF không báo khi đóng; dọn khung sau 10 phút.
  window.setTimeout(() => {
    frame.remove()
    URL.revokeObjectURL(url)
  }, 600_000)
}

/** Mở tệp thật trong tab mới; URL được thu hồi sau 60 giây. */
export function openBlobInNewTab(file: Blob): boolean {
  const url = URL.createObjectURL(file)
  const w = window.open(url, '_blank')
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return !!w
}
