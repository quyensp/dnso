/** Đồng hồ demo duy nhất của toàn app (R-27). */
export const DEMO_NOW = '2026-11-20T09:00:00+07:00'

/** Người dùng mặc định của demo (Trưởng phòng NCPT_DMST). Reset demo đưa về người này (R-134). */
export const DEFAULT_ME = 'P-01'

/**
 * Người dùng hiện tại (R-134). Biến liên kết sống (live binding): StoreProvider gán lại ngay khi render theo `state.meId`,
 * và cả cây giao diện được mount lại khi đổi vai, nên mọi nơi đọc `ME` đều thấy đúng người.
 */
export let ME = DEFAULT_ME

export function setMe(id: string): void {
  ME = id
}
