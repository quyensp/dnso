import { useCallback, useState } from 'react'
import type { Message } from '../../mock/types'
import type { MentionCandidate } from './selectors'

export interface ComposerDraft {
  text: string
  picked: MentionCandidate[]
  attach: boolean
  replyTo: Message | null
}

export const EMPTY_DRAFT: ComposerDraft = { text: '', picked: [], attach: false, replyTo: null }

/** Nháp tin theo khoá (việc hoặc hội thoại), nằm ở cha để chuyển tab không mất nháp. */
export function useDrafts() {
  const [map, setMap] = useState<Record<string, ComposerDraft>>({})
  const get = useCallback((key: string): ComposerDraft => map[key] ?? EMPTY_DRAFT, [map])
  const patch = useCallback(
    (key: string, p: Partial<ComposerDraft>) => setMap((m) => ({ ...m, [key]: { ...(m[key] ?? EMPTY_DRAFT), ...p } })),
    [],
  )
  return { get, patch }
}
