import type { ReactNode } from 'react'

export function Badge({
  children,
  tone = 'bg-slate-100 text-slate-700',
  title,
  className = '',
}: {
  children: ReactNode
  tone?: string
  title?: string
  className?: string
}) {
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${tone} ${className}`}
    >
      {children}
    </span>
  )
}
