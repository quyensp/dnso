/** R-147 "Trả lời riêng": khung chat 1-1 mở ra với ô soạn đã trích tin gốc. */
const pending = new Map<string, string>()
export const setPrefill = (convId: string, messageId: string) => void pending.set(convId, messageId)
export function takePrefill(convId: string): string | undefined {
  const v = pending.get(convId)
  pending.delete(convId)
  return v
}
