/** R-109: sao chép vào clipboard; trả về false nếu trình duyệt chặn. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
