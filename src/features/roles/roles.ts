import { ME } from '../../mock/demoToday'
import { personById } from '../../mock/directory'

/** R-134: ba vai trò demo suy từ chức danh (R-131). Chỉ đổi cái hiện ra, không phải phân quyền thật. */
export type Role = 'LANH_DAO' | 'TRUONG_PHONG' | 'CHUYEN_VIEN'

export const ROLE_LABELS: Record<Role, string> = {
  LANH_DAO: 'Lãnh đạo',
  TRUONG_PHONG: 'Trưởng phòng',
  CHUYEN_VIEN: 'Chuyên viên',
}

export function roleOf(personId: string): Role {
  const title = personById.get(personId)?.title ?? ''
  if (/Tổng Giám đốc/.test(title)) return 'LANH_DAO'
  if (title.startsWith('Trưởng phòng')) return 'TRUONG_PHONG'
  return 'CHUYEN_VIEN'
}

export const myRole = (): Role => roleOf(ME)

/** Ba người thật tiêu biểu: PTGĐ Công nghệ và ĐMST, Trưởng phòng NCPT_DMST (P-01), một chuyên viên NCPT_DMST. */
export const PERSONA_IDS = ['P-02', 'P-01', 'P-05'] as const

export const isPersona = (id: string | null | undefined): id is string => !!id && (PERSONA_IDS as readonly string[]).includes(id)
