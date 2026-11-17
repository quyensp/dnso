import type { Doc } from '../../mock/types'
import type { WarehouseFile } from '../../mock/warehouse'
import { kindFromName } from './docRules'
import { registerFile } from '../viewer/fileStore'
import { suggestFileName } from '../files/naming'
import type { DraftFile } from './useComposerDraft'

let seq = 0
// Khoá duy nhất cả khi tải lại trang (tệp đã lưu IndexedDB giữ khoá cũ).
const session = Math.random().toString(36).slice(2, 10)
const nextKey = () => `df-${session}-${++seq}`

/** Tên tệp ảnh dán từ clipboard (trình duyệt thường đặt tên chung là image.png). */
let shot = 0
export const nextShotName = (): string => `Anh_chup_man_hinh_${++shot}.png`

const kb = (bytes: number) => Math.max(1, Math.round(bytes / 1024))

/** R-125: tên, cỡ, loại của tệp thật. */
export function draftFromFile(file: { name: string; size: number; type?: string }, rename?: string): DraftFile {
  const name = rename ?? file.name
  const key = nextKey()
  // R-149: giữ nội dung tệp thật (bộ nhớ, rồi IndexedDB khi thành tài liệu) để xem lại được.
  if (typeof File !== 'undefined' && file instanceof File) registerFile(key, file)
  // R-150: tệp từ máy tự đổi tên theo quy tắc v02; tên gốc giữ lại để hiện và khôi phục.
  const ruleName = suggestFileName(name)
  return { key, name: ruleName, sizeKb: kb(file.size), kind: kindFromName(ruleName), source: 'MAY', caption: '', originalName: name, ruleName }
}

/** Ảnh dán: đổi tên chung thành Anh_chup_man_hinh_N.png. */
export function draftFromPasted(file: { name: string; size: number; type: string }): DraftFile {
  const generic = !file.name || /^image\.\w+$/i.test(file.name)
  return draftFromFile(file, generic ? nextShotName() : file.name)
}

export const draftFromWarehouse = (w: WarehouseFile): DraftFile => ({
  key: nextKey(),
  name: w.name,
  sizeKb: w.sizeKb,
  kind: w.kind,
  source: 'KHO',
  caption: w.caption,
})

export const draftFromDoc = (d: Doc): DraftFile => ({ key: nextKey(), name: d.name, sizeKb: d.sizeKb, kind: d.kind, source: 'VIEC', docId: d.id, caption: '' })

/** Có tệp đang được kéo vào? (dataTransfer.types chứa "Files") */
export const dragHasFiles = (e: { dataTransfer: DataTransfer | null }): boolean => !!e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files')
