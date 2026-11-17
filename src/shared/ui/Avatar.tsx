import { useAvatarImage } from '../../mock/avatarStore'
import { personById } from '../../mock/directory'

const COLORS = ['bg-indigo-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500', 'bg-sky-500', 'bg-violet-500', 'bg-teal-500', 'bg-orange-500']

/** Màu cố định theo username (cùng một người luôn cùng màu ở mọi nơi). */
const hash = (s: string) => Array.from(s).reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

/**
 * Avatar chữ cái: chữ đầu của tên + chữ đầu của họ (vd Lê Khắc Quyền → KQ). Không dùng ảnh mặt giả cho người thật;
 * chỉ người dùng hiện tại mới có thể tự đổi ảnh (R-139).
 */
export function Avatar({ name, id, size = 28 }: { name: string; id?: string; size?: number }) {
  const person = id ? personById.get(id) : undefined
  const img = useAvatarImage(person?.id)
  const words = name.trim().split(/\s+/)
  const initials = (words.length > 1 ? words[words.length - 2][0] + words[words.length - 1][0] : words[0][0]).toUpperCase()
  const color = COLORS[hash(person?.username ?? name) % COLORS.length]
  if (img) {
    return <img data-avatar src={img} alt={name} title={name} style={{ width: size, height: size }} className="inline-block shrink-0 rounded-full object-cover" />
  }
  return (
    <span
      data-avatar
      title={name}
      aria-label={name}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${color}`}
    >
      {initials}
    </span>
  )
}
