import { ME } from '../../mock/demoToday'
import { personById } from '../../mock/directory'

/** R-134: năm vai trò demo suy từ chức danh (R-131). Chỉ đổi cái hiện ra, không phải phân quyền thật. */
export type Role = 'CHU_TICH' | 'TONG_GIAM_DOC' | 'PHO_TGD' | 'TRUONG_PHONG' | 'CHUYEN_VIEN'

export const ROLE_LABELS: Record<Role, string> = {
  CHU_TICH: 'Chủ tịch',
  TONG_GIAM_DOC: 'Tổng Giám đốc',
  PHO_TGD: 'Phó Tổng Giám đốc',
  TRUONG_PHONG: 'Trưởng phòng',
  CHUYEN_VIEN: 'Chuyên viên',
}

/** Ba vai lãnh đạo dùng chung bố cục Tổng quan toàn công ty và phạm vi "Tất cả". */
export const isLeader = (r: Role) => r === 'CHU_TICH' || r === 'TONG_GIAM_DOC' || r === 'PHO_TGD'

/** HĐQT: Chủ tịch; BTGD: Tổng Giám đốc / Phó TGĐ; chức danh bắt đầu "Trưởng phòng" / "Giám đốc" = Trưởng phòng; còn lại là Chuyên viên. Đơn từ (R-141) dùng chung hàm này. */
export function roleOfPerson(p: { unitId: string; title: string } | undefined): Role {
  if (!p) return 'CHUYEN_VIEN'
  if (p.unitId === 'HDQT') return 'CHU_TICH'
  if (p.unitId === 'BTGD') return p.title.startsWith('Tổng Giám đốc') ? 'TONG_GIAM_DOC' : 'PHO_TGD'
  return /^(Trưởng phòng|Giám đốc)/.test(p.title) ? 'TRUONG_PHONG' : 'CHUYEN_VIEN'
}

export const roleOf = (personId: string): Role => roleOfPerson(personById.get(personId))

export const myRole = (): Role => roleOf(ME)

/** Năm người tiêu biểu: Chủ tịch HĐQT (P-09), Tổng Giám đốc (P-26), PTGĐ Công nghệ và ĐMST (P-02), Trưởng phòng NCPT_DMST (P-01), một chuyên viên NCPT_DMST (P-05). */
export const PERSONA_IDS = ['P-09', 'P-26', 'P-02', 'P-01', 'P-05'] as const

export const isPersona = (id: string | null | undefined): id is string => !!id && (PERSONA_IDS as readonly string[]).includes(id)
