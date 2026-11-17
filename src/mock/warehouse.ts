/** R-125: Kho tài liệu mẫu (6 tệp) để chọn đính kèm vào chat. */
export interface WarehouseFile {
  id: string
  name: string
  kind: string
  sizeKb: number
  caption: string
}

export const warehouseFiles: WarehouseFile[] = [
  { id: 'K-01', name: 'Quy_trinh_giao_viec_noi_bo.pdf', kind: 'PDF', sizeKb: 420, caption: 'Quy trình giao việc nội bộ' },
  { id: 'K-02', name: 'Mau_bao_cao_tuan.docx', kind: 'DOCX', sizeKb: 64, caption: 'Mẫu báo cáo tuần' },
  { id: 'K-03', name: 'Bang_theo_doi_tien_do.xlsx', kind: 'XLSX', sizeKb: 118, caption: 'Bảng theo dõi tiến độ' },
  { id: 'K-04', name: 'Bo_nhan_dien_thuong_hieu.zip', kind: 'ZIP', sizeKb: 5320, caption: 'Bộ nhận diện thương hiệu' },
  { id: 'K-05', name: 'Slide_gioi_thieu_cong_ty.pptx', kind: 'PPTX', sizeKb: 2150, caption: 'Slide giới thiệu công ty' },
  { id: 'K-06', name: 'Anh_phong_hop.png', kind: 'PNG', sizeKb: 840, caption: 'Ảnh phòng họp' },
]
