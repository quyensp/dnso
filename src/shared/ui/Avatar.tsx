const COLORS = ['bg-indigo-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500', 'bg-sky-500', 'bg-violet-500', 'bg-teal-500', 'bg-orange-500']

export function Avatar({ name, id, size = 28 }: { name: string; id?: string; size?: number }) {
  const words = name.trim().split(/\s+/)
  const initials = (words.length > 1 ? words[words.length - 2][0] + words[words.length - 1][0] : words[0][0]).toUpperCase()
  const color = COLORS[(Number(id?.split('-')[1]) || name.length) % COLORS.length]
  return (
    <span
      title={name}
      aria-label={name}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${color}`}
    >
      {initials}
    </span>
  )
}
