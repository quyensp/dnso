import { DEMO_NOW, ME } from '../../mock/demoToday'
import { personById } from '../../mock/directory'
import type { LeaveFile, LeaveRequest } from '../../mock/leaveRequests'
import type { Doc } from '../../mock/types'
import { kindFromName } from '../tasks/docRules'
import type { DraftFile } from '../tasks/useComposerDraft'
import { hasMemoryFile } from './fileStore'

/** Mục mở trong trình xem: mã tài liệu trong store, hoặc một Doc dựng tạm (tệp đang soạn, tệp của đơn từ). */
export type ViewerEntry = string | Doc

export const isDraftItem = (d: Doc) => d.id.startsWith('draft:')

/** Tệp đang chờ gửi / đang soạn trong form (chưa thành tài liệu). Tệp chọn từ tài liệu việc thì mở chính tài liệu đó. */
export function draftEntry(f: DraftFile & { fileKey?: string }): ViewerEntry {
  if (f.source === 'VIEC' && f.docId) return f.docId
  const key = f.key
  return {
    id: `draft:${f.key}`,
    name: f.name,
    caption: f.caption || 'Tệp đính kèm chưa lưu',
    kind: kindFromName(f.name),
    sizeKb: f.sizeKb,
    uploaderId: ME,
    unitId: personById.get(ME)?.unitId ?? 'NCPT_DMST',
    uploadedAt: DEMO_NOW,
    version: 1,
    seriesId: `draft:${f.key}`,
    fileKey: f.fileKey ?? (hasMemoryFile(key) ? key : undefined),
    ...(f.originalName && f.originalName !== f.name ? { originalName: f.originalName } : {}),
  }
}

/** Tệp đính kèm của đơn từ (không phải tài liệu của việc). */
export function leaveFileEntry(r: LeaveRequest, f: LeaveFile, i: number): ViewerEntry {
  return {
    id: `${r.id}#${i + 1}`,
    name: f.name,
    caption: `Tệp đính kèm đơn ${r.id}`,
    kind: f.kind || kindFromName(f.name),
    sizeKb: f.sizeKb,
    uploaderId: r.senderId,
    unitId: personById.get(r.senderId)?.unitId ?? 'NCPT_DMST',
    uploadedAt: r.createdAt,
    version: 1,
    seriesId: `${r.id}#${i + 1}`,
    fileKey: f.fileKey,
    ...(f.originalName ? { originalName: f.originalName } : {}),
  }
}
