import type { Person } from './types'

const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()

/**
 * R-139: username theo quy tắc phổ biến ở doanh nghiệp VN: tên + chữ cái đầu của họ và tên đệm,
 * không dấu, viết thường. Lê Khắc Quyền → quyenlk; Nguyễn Ngọc Hùng → hungnn.
 */
export function baseUsername(fullName: string): string {
  const words = plain(fullName).replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean)
  if (words.length === 0) return 'user'
  const given = words[words.length - 1]
  const initials = words.slice(0, -1).map((w) => w[0]).join('')
  return given + initials
}

/** Gán username duy nhất; trùng thì thêm số (hungnn, hungnn2, …). Cố định theo thứ tự khai báo. */
export function withUsernames<T extends Omit<Person, 'username' | 'titleShort'>>(list: T[]): (T & { username: string })[] {
  const used = new Map<string, number>()
  return list.map((p) => {
    const base = baseUsername(p.name)
    const n = (used.get(base) ?? 0) + 1
    used.set(base, n)
    return { ...p, username: n === 1 ? base : `${base}${n}` }
  })
}
