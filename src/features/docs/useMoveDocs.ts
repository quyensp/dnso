import { ME } from '../../mock/demoToday'
import { useDispatch, useStore } from '../../mock/store'
import type { DocRole, Task, TaskDoc } from '../../mock/types'
import { useToast } from '../../shared/ui/Toast'
import { moveBlock, seriesDocIds } from '../tasks/docRules'
import { ROLE_LABELS } from '../tasks/labels'

/** Nhóm chuyển tới được; "Từ trao đổi" chỉ là nơi tệp gửi trong chat tự vào. */
export const MOVE_ROLES: DocRole[] = ['DAU_VAO', 'DANG_LAM', 'KET_QUA']

/** YK-078: chuyển nhóm một hay nhiều tệp (cả các bản cũ đi cùng), có Hoàn tác. */
export function useMoveDocs() {
  const { taskDocs, docs } = useStore()
  const dispatch = useDispatch()
  const toast = useToast()
  return (rows: { task: Task; docId: string }[], role: DocRole) => {
    const before: { taskId: string; docId: string; patch: Pick<TaskDoc, 'role' | 'review'> }[] = []
    let moved = 0
    let failed = 0
    let name = ''
    let reason: string | null = null
    for (const { task, docId } of rows) {
      const td = taskDocs.find((x) => x.taskId === task.id && x.docId === docId)
      const from = td?.role ?? 'CHUA_PHAN_LOAI'
      if (td && from === role) continue
      const block = moveBlock(task, ME, from, role)
      if (block) {
        reason = block
        failed++
        continue
      }
      if (!td) dispatch({ type: 'ATTACH_DOC_TO_TASK', taskId: task.id, docId })
      for (const id of td ? seriesDocIds(taskDocs, docs, task.id, docId) : [docId]) {
        const x = taskDocs.find((y) => y.taskId === task.id && y.docId === id)
        before.push({ taskId: task.id, docId: id, patch: { role: x?.role ?? 'CHUA_PHAN_LOAI', review: x?.review } })
      }
      moved++
      name = docs.find((d) => d.id === docId)?.name ?? ''
    }
    if (before.length === 0) {
      toast(reason ? { title: 'Chưa chuyển được', detail: reason } : { title: `Tệp đã ở nhóm ${ROLE_LABELS[role]}` })
      return
    }
    dispatch({ type: 'PATCH_TASKDOCS', items: before.map((b) => ({ ...b, patch: { role, review: undefined } })) })
    toast({
      title: `Đã chuyển ${moved === 1 ? name : `${moved} tệp`} sang ${ROLE_LABELS[role]}`,
      detail: reason ? `${failed} tệp không chuyển được: ${reason}` : undefined,
      action: { label: 'Hoàn tác', onClick: () => dispatch({ type: 'PATCH_TASKDOCS', items: before }) },
    })
  }
}
