/** YK-077: "Gửi vào trao đổi" từ một dòng tệp: ô soạn của việc mở ra có sẵn @tệp. */
const waiting = new Map<string, string>()
export const setDocPrefill = (taskId: string, docId: string) => void waiting.set(taskId, docId)
export function takeDocPrefill(taskId: string): string | undefined {
  const id = waiting.get(taskId)
  waiting.delete(taskId)
  return id
}
