/** R-149: nhóm hiển thị theo loại tệp. */
export type ViewKind = 'pdf' | 'docx' | 'xlsx' | 'pptx' | 'image' | 'text' | 'other'

export function viewKind(kind: string): ViewKind {
  const k = kind.toUpperCase()
  if (k === 'PDF') return 'pdf'
  if (k === 'DOCX' || k === 'DOC' || k === 'ODT' || k === 'RTF') return 'docx'
  if (k === 'XLSX' || k === 'XLS' || k === 'CSV' || k === 'ODS') return 'xlsx'
  if (k === 'PPTX' || k === 'PPT' || k === 'ODP') return 'pptx'
  if (['PNG', 'JPG', 'JPEG', 'GIF', 'WEBP', 'BMP', 'SVG'].includes(k)) return 'image'
  if (['TXT', 'MD', 'JSON', 'LOG', 'XML'].includes(k)) return 'text'
  return 'other'
}

export const KIND_LABELS: Record<ViewKind, string> = {
  pdf: 'Tài liệu PDF',
  docx: 'Tài liệu Word',
  xlsx: 'Bảng tính',
  pptx: 'Bản trình chiếu',
  image: 'Hình ảnh',
  text: 'Văn bản thuần',
  other: 'Tệp khác',
}

/** Loại có trang (thanh thu nhỏ, Trang x/y, vừa trang). */
export const isPaged = (v: ViewKind) => v === 'pdf' || v === 'docx' || v === 'pptx'
