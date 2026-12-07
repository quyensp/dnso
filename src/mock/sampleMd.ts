import type { Doc, TaskDoc } from './types'

/** YK-070: tệp .md mẫu có nội dung thật, nội dung ở `mdSamples/`. Mã riêng `F-MD…` để không lệch bộ đếm tài liệu. */
export const sampleMdDocs: Doc[] = [
  { id: 'F-MD1', name: 'Nghi_quyet_57.md', caption: 'Toàn văn Nghị quyết 57 về khoa học, công nghệ, đổi mới sáng tạo', kind: 'MD', sizeKb: 34, uploaderId: 'P-02', unitId: 'BTGD', uploadedAt: '2026-11-09T09:00:00+07:00', version: 1, seriesId: 'S-F-MD1', fileKey: 'sample:Nghi_quyet_57.md' },
  { id: 'F-MD2', name: 'Phan_tich_SWOT.md', caption: 'Cách lập bảng SWOT cho hồ sơ dự án', kind: 'MD', sizeKb: 6, uploaderId: 'P-05', unitId: 'NCPT_DMST', uploadedAt: '2026-11-12T09:00:00+07:00', version: 1, seriesId: 'S-F-MD2', fileKey: 'sample:Phan_tich_SWOT.md' },
  { id: 'F-MD3', name: 'Checklist_to_chuc_hoi_thao.md', caption: 'Các bước trước, trong và sau hội thảo', kind: 'MD', sizeKb: 3, uploaderId: 'P-07', unitId: 'HCTH', uploadedAt: '2026-11-16T09:00:00+07:00', version: 1, seriesId: 'S-F-MD3', fileKey: 'sample:Checklist_to_chuc_hoi_thao.md' },
]

export const sampleMdTaskDocs: TaskDoc[] = [
  { taskId: 'T-001', docId: 'F-MD1', role: 'THAM_KHAO', primary: false, source: 'VIEC' },
  { taskId: 'T-007', docId: 'F-MD2', role: 'THAM_KHAO', primary: false, source: 'VIEC' },
  { taskId: 'T-014', docId: 'F-MD3', role: 'DANG_LAM', primary: false, source: 'VIEC' },
]
