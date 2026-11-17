import type { Doc, TaskDoc } from './types'

export const baselineDocs: Doc[] = [
  { id: 'F-01', name: 'Phieu_khao_sat_mau.docx', caption: 'Mẫu phiếu gửi khách hàng', kind: 'DOCX', sizeKb: 84, uploaderId: 'P-06' },
  { id: 'F-02', name: 'So_lieu_khao_sat_tho.xlsx', caption: 'Số liệu thô 120 phiếu', kind: 'XLSX', sizeKb: 412, uploaderId: 'P-06' },
  { id: 'F-03', name: 'Bao_cao_thi_truong_2025.pdf', caption: 'Tài liệu tham khảo ngoài', kind: 'PDF', sizeKb: 2310, uploaderId: 'P-01' },
  { id: 'F-04', name: 'Bao_cao_khao_sat_ban_nhap.docx', caption: 'Bản nháp trước khi chốt', kind: 'DOCX', sizeKb: 156, uploaderId: 'P-06' },
  { id: 'F-05', name: 'Bao_cao_khao_sat_final.pdf', caption: 'Bản cuối đã nghiệm thu', kind: 'PDF', sizeKb: 980, uploaderId: 'P-06' },
  { id: 'F-06', name: 'Checklist_RC1.xlsx', caption: 'Danh mục kiểm thử RC1', kind: 'XLSX', sizeKb: 64, uploaderId: 'P-04' },
  { id: 'F-07', name: 'Mau_bieu_do_so_lieu.pptx', caption: 'Mẫu biểu đồ dùng cho bản demo', kind: 'PPTX', sizeKb: 1240, uploaderId: 'P-05' },
  { id: 'F-08', name: 'So_lieu_ban_hang_T11.xlsx', caption: 'Số liệu bán hàng tạm tính', kind: 'XLSX', sizeKb: 233, uploaderId: 'P-01' },
  { id: 'F-09', name: 'Anh_chup_ket_qua_khao_sat.png', caption: 'Ảnh chụp gửi trong trao đổi', kind: 'PNG', sizeKb: 540, uploaderId: 'P-06' },
  { id: 'F-10', name: 'Danh_sach_khach_moi_v1.xlsx', caption: 'Danh sách khách mời bản 1', kind: 'XLSX', sizeKb: 48, uploaderId: 'P-05' },
  { id: 'F-11', name: 'Kich_ban_hoi_thao_ban_nhap.docx', caption: 'Kịch bản bản nháp', kind: 'DOCX', sizeKb: 120, uploaderId: 'P-07' },
  { id: 'F-12', name: 'Mau_thu_moi.docx', caption: 'Mẫu thư mời', kind: 'DOCX', sizeKb: 36, uploaderId: 'P-08' },
  { id: 'F-13', name: 'Thong_cao_bao_chi.docx', caption: 'Thông cáo báo chí chờ duyệt', kind: 'DOCX', sizeKb: 92, uploaderId: 'P-07' },
  { id: 'F-14', name: 'Bo_nhan_dien_Alpha.zip', caption: 'Bộ nhận diện thương hiệu', kind: 'ZIP', sizeKb: 8120, uploaderId: 'P-02' },
  { id: 'F-15', name: 'Du_toan_ngan_sach.xlsx', caption: 'Dự toán ngân sách ra mắt', kind: 'XLSX', sizeKb: 77, uploaderId: 'P-01' },
]

export const baselineTaskDocs: TaskDoc[] = [
  { taskId: 'T-005', docId: 'F-01', role: 'DAU_VAO', primary: false, source: 'VIEC' },
  { taskId: 'T-005', docId: 'F-02', role: 'DANG_LAM', primary: false, source: 'VIEC' },
  { taskId: 'T-005', docId: 'F-03', role: 'THAM_KHAO', primary: false, source: 'VIEC' },
  { taskId: 'T-005', docId: 'F-04', role: 'KET_QUA', primary: false, source: 'VIEC' },
  { taskId: 'T-005', docId: 'F-05', role: 'KET_QUA', primary: true, source: 'VIEC' },
  { taskId: 'T-005', docId: 'F-09', role: 'CHUA_PHAN_LOAI', primary: false, source: 'TRAO_DOI' },
  { taskId: 'T-003', docId: 'F-06', role: 'DANG_LAM', primary: false, source: 'VIEC' },
  { taskId: 'T-007', docId: 'F-07', role: 'DAU_VAO', primary: false, source: 'VIEC' },
  { taskId: 'T-007', docId: 'F-08', role: 'DANG_LAM', primary: false, source: 'VIEC' },
  { taskId: 'T-004', docId: 'F-10', role: 'KET_QUA', primary: false, source: 'VIEC' },
  { taskId: 'T-006', docId: 'F-11', role: 'KET_QUA', primary: false, source: 'VIEC' },
  { taskId: 'T-009', docId: 'F-12', role: 'DAU_VAO', primary: false, source: 'VIEC' },
  { taskId: 'T-002', docId: 'F-13', role: 'KET_QUA', primary: false, source: 'VIEC' },
  { taskId: 'T-001', docId: 'F-14', role: 'THAM_KHAO', primary: false, source: 'VIEC' },
  { taskId: 'T-011', docId: 'F-15', role: 'DANG_LAM', primary: false, source: 'VIEC' },
]
