import type { ButtonHTMLAttributes, ReactNode } from 'react'

/** YK-059: tiêu đề mục một dòng, nút thêm nằm ngang tiêu đề để không tốn chiều cao. */
export function SectionHead({ title, hint, children }: { title: ReactNode; hint?: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-7 flex-wrap items-center gap-x-1">
      <h3 title={hint} className="mr-auto text-sm font-semibold text-slate-800">{title}</h3>
      {children}
    </div>
  )
}

export function HeadButton({ className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={`inline-flex h-7 shrink-0 items-center gap-1 rounded px-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50 ${className}`} {...rest} />
}
