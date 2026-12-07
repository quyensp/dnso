import type { Person } from './types'
import { shortTitle } from './titles'
import { units } from './units'
import { withUsernames } from './usernames'

/**
 * R-132: nhân sự đang làm việc (họ tên, đơn vị, vị trí lấy từ danh sách của Human). Mã NV là mã hư cấu NV + 4 chữ số;
 * không có ngày vào làm, không có người đã nghỉ. P-01…P-08 giữ vai trò trong kịch bản.
 */
const raw: Omit<Person, 'username' | 'titleShort'>[] = [
  { id: 'P-01', name: 'Lê Khắc Quyền', title: 'Trưởng phòng Nghiên cứu Phát triển và Đổi mới sáng tạo', unitId: 'NCPT_DMST', staffCode: 'NV1001' },
  { id: 'P-02', name: 'Phan Thái Trung', title: 'Phó Tổng Giám đốc Công nghệ và Đổi mới sáng tạo', unitId: 'BTGD', staffCode: 'NV1008' },
  { id: 'P-03', name: 'Lê Duy Thành', title: 'Phó Tổng Giám đốc Điều hành', unitId: 'BTGD', staffCode: 'NV1015' },
  { id: 'P-04', name: 'Nguyễn Duy Văn', title: 'Chuyên viên - Phòng CN&CĐS', unitId: 'CN_CDS', staffCode: 'NV1022' },
  { id: 'P-05', name: 'Đinh Đức Vũ', title: 'Chuyên viên tư vấn chuyển đổi số', unitId: 'NCPT_DMST', staffCode: 'NV1029' },
  { id: 'P-06', name: 'Hương Nguyễn', title: 'Chuyên viên công nghệ', unitId: 'CN_CDS', staffCode: 'NV1036' },
  { id: 'P-07', name: 'Ninh Thị Hường', title: 'Chuyên viên - Phòng HCTH', unitId: 'HCTH', staffCode: 'NV1043' },
  { id: 'P-08', name: 'Nguyễn Ngọc Thành', title: 'Chuyên viên - Phòng NC,PT&ĐMST', unitId: 'NCPT_DMST', staffCode: 'NV1050' },
  { id: 'P-09', name: 'Nguyễn Ngọc Hùng', title: 'Chủ tịch Hội đồng quản trị', unitId: 'HDQT', staffCode: 'NV1057' },
  { id: 'P-10', name: 'Lê Tiến Vinh', title: 'Phó Tổng Giám đốc phụ trách tài chính – đầu tư', unitId: 'BTGD', staffCode: 'NV1064' },
  { id: 'P-11', name: 'Lê Việt', title: 'Chuyên viên tư vấn dự án', unitId: 'NCPT_DMST', staffCode: 'NV1071' },
  { id: 'P-12', name: 'Nguyễn Huy Tân', title: 'Chuyên viên - Phòng CN&CĐS', unitId: 'CN_CDS', staffCode: 'NV1078' },
  { id: 'P-13', name: 'Nguyễn Ngọc Huyền', title: 'Chuyên viên - Phòng HCTH', unitId: 'HCTH', staffCode: 'NV1085' },
  { id: 'P-14', name: 'Nguyễn Thị Thu Trang', title: 'Chuyên viên - Phòng HCTH', unitId: 'HCTH', staffCode: 'NV1092' },
  { id: 'P-15', name: 'Thy Mai', title: 'Chuyên viên truyền thông', unitId: 'NCPT_DMST', staffCode: 'NV1099' },
  { id: 'P-16', name: 'Lâm Trần', title: 'Chuyên viên công nghệ', unitId: 'CN_CDS', staffCode: 'NV1106' },
  { id: 'P-17', name: 'Nguyễn Văn Thanh', title: 'Chuyên viên công nghệ', unitId: 'CN_CDS', staffCode: 'NV1113' },
  { id: 'P-18', name: 'Đào Thị Mỹ Lam', title: 'Chuyên viên đào tạo', unitId: 'NCPT_DMST', staffCode: 'NV1120' },
  { id: 'P-19', name: 'Anh Đức Mai', title: 'Chuyên viên công nghệ', unitId: 'CN_CDS', staffCode: 'NV1127' },
  { id: 'P-20', name: 'Cao Trọng Tùng', title: 'Chuyên viên công nghệ', unitId: 'CN_CDS', staffCode: 'NV1134' },
  { id: 'P-21', name: 'Lê Minh Hiếu', title: 'Chuyên viên công nghệ', unitId: 'CN_CDS', staffCode: 'NV1141' },
  { id: 'P-22', name: 'Nguyễn Quang Huy', title: 'Chuyên viên công nghệ', unitId: 'CN_CDS', staffCode: 'NV1148' },
  { id: 'P-23', name: 'Mai Tiến Đạt', title: 'Chuyên viên công nghệ', unitId: 'CN_CDS', staffCode: 'NV1155' },
  { id: 'P-24', name: 'Lê Đạt', title: 'Chuyên viên công nghệ', unitId: 'CN_CDS', staffCode: 'NV1162' },
  // P-26: họ tên và email do Human cung cấp 07/12/2026 (YK-049).
  { id: 'P-26', name: 'Trần Văn Huy', title: 'Tổng Giám đốc', unitId: 'BTGD', staffCode: 'NV1176', email: 'tranvanhuy@hdu.edu.vn' },
  { id: 'P-25', name: 'Đỗ Thị Vân Anh', title: 'Chuyên viên - Phòng HCTH', unitId: 'HCTH', staffCode: 'NV1169' },
]

export const people: Person[] = withUsernames(raw).map((p) => ({ ...p, titleShort: shortTitle(p.title, units.find((u) => u.id === p.unitId) ?? { name: '' }) }))
