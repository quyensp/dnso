import { useRef, useState, type ReactNode } from 'react'
import { draftFromFile, dragHasFiles } from '../chatFiles'
import type { DraftFile } from '../useComposerDraft'

/** R-125: kéo thả tệp vào khung chat → lớp phủ "Thả tệp vào đây để gửi kèm". */
export function ChatDropArea({ onFiles, children, className = '', label = 'Thả tệp vào đây để gửi kèm' }: { onFiles: (files: DraftFile[]) => void; children: ReactNode; className?: string; label?: string }) {
  const [over, setOver] = useState(false)
  const depth = useRef(0)
  return (
    <div
      data-chat-drop
      className={`relative ${className}`}
      onDragEnter={(e) => {
        if (!dragHasFiles(e)) return
        e.preventDefault()
        e.stopPropagation()
        depth.current++
        setOver(true)
      }}
      onDragOver={(e) => {
        if (dragHasFiles(e)) {
          e.preventDefault()
          e.stopPropagation()
        }
      }}
      onDragLeave={(e) => {
        if (!dragHasFiles(e)) return
        e.stopPropagation()
        depth.current = Math.max(0, depth.current - 1)
        if (depth.current === 0) setOver(false)
      }}
      onDrop={(e) => {
        if (!dragHasFiles(e)) return
        e.preventDefault()
        e.stopPropagation()
        depth.current = 0
        setOver(false)
        const files = Array.from(e.dataTransfer.files)
        if (files.length) onFiles(files.map((f) => draftFromFile(f)))
      }}
    >
      {children}
      {over && (
        <div data-drop-overlay className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-lg border-2 border-dashed border-indigo-500 bg-indigo-50/90 text-sm font-semibold text-indigo-800">
          {label}
        </div>
      )}
    </div>
  )
}
