import type { Person } from '../../mock/types'

/** R-139: Gmail đăng nhập hiện dạng che; email thật chỉ có khi Human cung cấp (Person.email). */
export const maskedGmail = (p: Person): string => `${p.username[0]}•••@gmail.com`

export const gmailLine = (p: Person): string => `${maskedGmail(p)} · đã liên kết với ${p.username}`
