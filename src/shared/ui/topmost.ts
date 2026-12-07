/** Esc chỉ do lớp trên cùng xử lý: bỏ qua nếu có bộ chọn ngày giờ hoặc một hộp thoại modal khác nằm trên. */
export function isTopmostModal(el: HTMLElement | null): boolean {
  if (document.querySelector('[data-dt-popup], [data-mention-open]')) return false
  const all = Array.from(document.querySelectorAll('[aria-modal="true"]'))
  return !el || all[all.length - 1] === el
}
