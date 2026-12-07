import { personName } from '../../mock/directory'
import { DEMO_NOW } from '../../mock/demoToday'
import type { Task } from '../../mock/types'
import { formatDate, formatDateTime, toInputValue } from '../../shared/format'
import { COLUMN_LABELS, COLUMN_ORDER, type TaskColumn } from './components/TaskToolbar'
import { PRIORITY_LABELS, STATUS_LABELS } from './labels'
import { progressOf } from './rules'
import { dependencyCell, taskUnitName, type DataCtx } from './selectors'

function cellText(c: TaskColumn, t: Task, ctx: DataCtx): string {
  switch (c) {
    case 'title': return t.name
    case 'owner': return personName(t.ownerId)
    case 'due': return t.due ? formatDateTime(t.due) : ''
    case 'status': return STATUS_LABELS[t.status]
    case 'priority': return PRIORITY_LABELS[t.priority]
    case 'deps': return dependencyCell(t, ctx).map((l) => l.text.trim() + (l.ownerId ? ` ${personName(l.ownerId)}` : '')).join('; ')
    case 'code': return t.id
    case 'unit': return taskUnitName(t)
    case 'progress': {
      const p = progressOf(t, ctx.tasks)
      return p ? `${p.done}/${p.total}` : ''
    }
    case 'assigner': return personName(t.assignerId)
    case 'coOwners': return (t.coOwnerIds ?? []).map(personName).join(', ')
    case 'helpers': return (t.helperIds ?? []).map(personName).join(', ')
    case 'followers': return t.followerIds.map(personName).join(', ')
    case 'start': return formatDate(t.startDate)
  }
}

/** YK-058: xuất đúng các việc đang lọc, các cột đang hiện. */
export async function exportTasks(tasks: Task[], columns: TaskColumn[], ctx: DataCtx): Promise<string> {
  const XLSX = await import('xlsx')
  const cols = COLUMN_ORDER.filter((c) => c === 'title' || columns.includes(c))
  const ws = XLSX.utils.aoa_to_sheet([cols.map((c) => COLUMN_LABELS[c]), ...tasks.map((t) => cols.map((c) => cellText(c, t, ctx)))])
  ws['!cols'] = cols.map((c) => ({ wch: c === 'title' ? 48 : c === 'unit' ? 34 : 20 }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Cong_viec')
  const name = `${toInputValue(DEMO_NOW).slice(2, 10).replace(/-/g, '')}_Cong_viec_v01.xlsx`
  XLSX.writeFile(wb, name)
  return name
}
