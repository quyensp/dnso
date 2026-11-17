import { findCycle } from '../features/tasks/rules'
import { DEMO_NOW } from './demoToday'
import { baselineDependencies } from './dependencies'
import { baselineDocs, baselineTaskDocs } from './docs'
import { baselineConversations, baselineConvMessages } from './conversations'
import { baselineMessages as messages } from './messages'
import { validateLeaveFixtures } from './leaveRequests'
import { baselineNotifications } from './notifications'
import { people } from './people'
import { baseUsername } from './usernames'
import { projects } from './projects'
import { baselineTasks } from './tasks'
import { units } from './units'

/** Số invariant đã chạy ở lần gọi gần nhất (đếm theo các mục // N.). */
export let invariantsRun = 0

/** Kiểm 13 invariant của mục 5 trong UI Outline. Trả về danh sách vi phạm (rỗng = sạch). */
export function validateFixtures(): string[] {
  const errors: string[] = []
  const ran = new Set<number>()
  const fail = (n: number, msg: string) => errors.push(`INV-${n}: ${msg}`)

  // 1. ID tồn tại, không trùng
  ran.add(1)
  const groups: Record<string, string[]> = {
    units: units.map((x) => x.id),
    people: people.map((x) => x.id),
    projects: projects.map((x) => x.id),
    tasks: baselineTasks.map((x) => x.id),
    dependencies: baselineDependencies.map((x) => x.id),
    docs: baselineDocs.map((x) => x.id),
    messages: messages.map((x) => x.id),
  }
  for (const [name, ids] of Object.entries(groups)) {
    if (new Set(ids).size !== ids.length) fail(1, `ID trùng trong ${name}`)
  }
  const has = (name: string, id: string | undefined) => !id || groups[name].includes(id)
  for (const p of people) if (!has('units', p.unitId)) fail(1, `${p.id}.unitId=${p.unitId}`)
  for (const p of projects) if (!has('people', p.ownerId)) fail(1, `${p.id}.ownerId`)
  for (const t of baselineTasks) {
    if (!has('projects', t.projectId)) fail(1, `${t.id}.projectId`)
    if (!has('tasks', t.parentId)) fail(1, `${t.id}.parentId`)
    for (const id of [t.ownerId, t.assignerId, t.approverId, ...t.followerIds]) {
      if (!has('people', id)) fail(1, `${t.id} trỏ người ${id}`)
    }
  }
  for (const d of baselineDependencies) {
    if (!has('tasks', d.blockerId) || !has('tasks', d.waitingId)) fail(1, `${d.id} trỏ việc không có`)
  }
  for (const td of baselineTaskDocs) {
    if (!has('tasks', td.taskId) || !has('docs', td.docId)) fail(1, `taskDoc ${td.taskId}/${td.docId}`)
  }
  for (const m of messages) {
    if (!has('tasks', m.taskId) || !has('people', m.authorId) || !has('docs', m.docId)) fail(1, `${m.id} tham chiếu lệch`)
  }
  for (const d of baselineDocs) if (!has('people', d.uploaderId)) fail(1, `${d.id}.uploaderId`)

  // 2. CHO_DUYET => approverId
  ran.add(2)
  for (const t of baselineTasks) if (t.status === 'CHO_DUYET' && !t.approverId) fail(2, `${t.id} thiếu approverId`)

  // 3. không tự trỏ, không trùng cặp, không vòng
  ran.add(3)
  const seen = new Set<string>()
  for (const d of baselineDependencies) {
    if (d.blockerId === d.waitingId) fail(3, `${d.id} tự trỏ`)
    const key = [d.blockerId, d.waitingId].sort().join('|')
    if (seen.has(key)) fail(3, `${d.id} trùng cặp ${key}`)
    seen.add(key)
    const cycle = findCycle(baselineDependencies, d.blockerId, d.waitingId, d.id)
    if ((d.type === 'CHAN_CUNG' || d.type === 'MOC') && cycle) fail(3, `${d.id} nằm trong vòng ${cycle.join('>')}`)
  }

  // 4. Mốc => nhãn
  ran.add(4)
  for (const d of baselineDependencies) {
    if (d.type === 'MOC' && !d.checkpointLabel?.trim()) fail(4, `${d.id} thiếu checkpointLabel`)
  }

  // 5. tối đa 1 primary/task, primary => Kết quả
  ran.add(5)
  const primaryCount = new Map<string, number>()
  for (const td of baselineTaskDocs) {
    if (!td.primary) continue
    primaryCount.set(td.taskId, (primaryCount.get(td.taskId) ?? 0) + 1)
    if (td.role !== 'KET_QUA') fail(5, `${td.taskId}/${td.docId} primary nhưng role ${td.role}`)
  }
  for (const [taskId, n] of primaryCount) if (n > 1) fail(5, `${taskId} có ${n} Output chính`)

  // 6. việc nhỏ từ checklist: mục không còn ở mẹ
  ran.add(6)
  for (const t of baselineTasks) {
    if (!t.fromChecklistItemId) continue
    const parent = baselineTasks.find((p) => p.id === t.parentId)
    if (!parent) fail(6, `${t.id} có fromChecklistItemId nhưng không có mẹ`)
    else if (parent.checklist.some((c) => c.id === t.fromChecklistItemId)) {
      fail(6, `${t.id}: mục ${t.fromChecklistItemId} vẫn còn trong checklist của ${parent.id}`)
    }
  }

  // 7. một cấp
  ran.add(7)
  for (const t of baselineTasks) {
    if (!t.parentId) continue
    const parent = baselineTasks.find((p) => p.id === t.parentId)
    if (parent?.parentId) fail(7, `${t.id} lồng quá một cấp`)
  }

  // 8. ngày theo DEMO_NOW
  ran.add(8)
  const now = new Date(DEMO_NOW).getTime()
  for (const d of baselineDependencies) {
    if (new Date(d.since).getTime() > now) fail(8, `${d.id}.since sau DEMO_NOW`)
  }
  for (const m of messages) if (new Date(m.at).getTime() > now) fail(8, `${m.id}.at sau DEMO_NOW`)

  // 9. tin nhắn: replyToId cùng task, mention/ack là người thật, docId có taskDoc nguồn trao đổi
  ran.add(9)
  for (const m of messages) {
    if (m.replyToId) {
      const original = messages.find((x) => x.id === m.replyToId)
      if (!original || original.taskId !== m.taskId) fail(9, `${m.id}.replyToId=${m.replyToId} không cùng task`)
    }
    for (const id of [...m.mentionIds, ...m.ackIds]) if (!groups.people.includes(id)) fail(9, `${m.id} trỏ người ${id} không có`)
    if (m.docId && !baselineTaskDocs.some((td) => td.taskId === m.taskId && td.docId === m.docId && td.source === 'TRAO_DOI')) {
      fail(9, `${m.id}.docId=${m.docId} thiếu taskDoc nguồn trao đổi`)
    }
    if (m.fromSubtaskId && !baselineTasks.some((t) => t.id === m.fromSubtaskId && t.parentId === m.taskId)) fail(9, `${m.id}.fromSubtaskId lệch`)
  }

  // 10. startDate <= due; viewedBy là người thật, không quá DEMO_NOW, không trùng người
  ran.add(10)
  for (const t of baselineTasks) {
    if (new Date(t.startDate).getTime() > new Date(t.due).getTime()) fail(10, `${t.id}.startDate sau due`)
    const seenV = new Set<string>()
    for (const v of t.viewedBy) {
      if (!groups.people.includes(v.personId)) fail(10, `${t.id}.viewedBy trỏ người ${v.personId} không có`)
      if (seenV.has(v.personId)) fail(10, `${t.id}.viewedBy trùng ${v.personId}`)
      seenV.add(v.personId)
      if (new Date(v.at).getTime() > now) fail(10, `${t.id}.viewedBy.at sau DEMO_NOW`)
    }
  }
  const t007 = baselineTasks.find((t) => t.id === 'T-007')
  if (t007 && t007.viewedBy.length !== 2) fail(10, 'T-007 phải có đúng 2 người đã xem')

  // 11. tài liệu: đơn vị, người tải, phiên bản, series
  ran.add(11)
  const seriesVersions = new Map<string, number[]>()
  for (const d of baselineDocs) {
    if (!has('units', d.unitId) || !d.unitId) fail(11, `${d.id}.unitId`)
    if (!Number.isInteger(d.version) || d.version < 1) fail(11, `${d.id}.version`)
    if (new Date(d.uploadedAt).getTime() > now) fail(11, `${d.id}.uploadedAt sau DEMO_NOW`)
    seriesVersions.set(d.seriesId, [...(seriesVersions.get(d.seriesId) ?? []), d.version])
  }
  for (const [sid, vs] of seriesVersions) {
    if (new Set(vs).size !== vs.length) fail(11, `series ${sid} trùng số phiên bản`)
  }
  const t005Series = new Map<string, Set<string>>()
  for (const td of baselineTaskDocs.filter((x) => x.taskId === 'T-005')) {
    const d = baselineDocs.find((x) => x.id === td.docId)
    if (d) t005Series.set(d.seriesId, (t005Series.get(d.seriesId) ?? new Set()).add(d.unitId))
  }
  if (![...t005Series.values()].some((u) => u.size >= 2) || !([...seriesVersions.entries()].some(([sid, v]) => t005Series.has(sid) && v.length === 3))) {
    fail(11, 'T-005 phải có một tài liệu 3 phiên bản do 2 đơn vị tải')
  }

  // 12. hội thoại: thành viên thật, tin do thành viên gửi, tối đa 2 ghim, đủ 6 nhóm + 4 tin riêng
  ran.add(12)
  const convIds = baselineConversations.map((c) => c.id)
  if (new Set(convIds).size !== convIds.length) fail(12, 'ID hội thoại trùng')
  const convMsgIds = baselineConvMessages.map((m) => m.id)
  if (new Set([...convMsgIds, ...messages.map((m) => m.id)]).size !== convMsgIds.length + messages.length) fail(12, 'ID tin hội thoại trùng')
  for (const c of baselineConversations) {
    for (const p of c.memberIds) if (!groups.people.includes(p)) fail(12, `${c.id} thành viên ${p} không có`)
    if (c.kind === 'RIENG' && (c.memberIds.length !== 2 || !c.memberIds.includes('P-01'))) fail(12, `${c.id} tin riêng phải có đúng 2 người gồm P-01`)
    if (c.unread < 0) fail(12, `${c.id}.unread âm`)
  }
  if (baselineConversations.filter((c) => c.pinned).length > 2) fail(12, 'quá 2 nhóm ghim')
  if (baselineConversations.filter((c) => c.kind === 'NHOM').length !== 6 || baselineConversations.filter((c) => c.kind === 'RIENG').length !== 4) fail(12, 'cần 6 nhóm và 4 tin riêng')
  for (const m of baselineConvMessages) {
    const c = baselineConversations.find((x) => x.id === m.convId)
    if (!c) fail(12, `${m.id}.convId=${m.convId}`)
    else if (!c.memberIds.includes(m.authorId)) fail(12, `${m.id} do người ngoài hội thoại gửi`)
    if (m.taskId) fail(12, `${m.id} vừa có convId vừa có taskId`)
    for (const id of [...m.mentionIds, ...m.ackIds]) if (!groups.people.includes(id)) fail(12, `${m.id} trỏ người ${id}`)
    if (new Date(m.at).getTime() > now) fail(12, `${m.id}.at sau DEMO_NOW`)
  }
  // 13. tin riêng mới hơn mọi nhóm: có ít nhất 2 tin riêng dẫn đầu
  ran.add(13)
  const lastAt = (id: string) => Math.max(...baselineConvMessages.filter((m) => m.convId === id).map((m) => Date.parse(m.at)))
  const groupMax = Math.max(...baselineConversations.filter((c) => c.kind === 'NHOM').map((c) => lastAt(c.id)))
  if (baselineConversations.filter((c) => c.kind === 'RIENG' && lastAt(c.id) > groupMax).length < 2) fail(13, '2 tin riêng phải có tin mới hơn mọi nhóm')
  for (const n of baselineNotifications) {
    if (!n.taskId && !n.convId) fail(13, `${n.id} thiếu đích mở`)
    if (n.taskId && !groups.tasks.includes(n.taskId)) fail(13, `${n.id}.taskId`)
  }

  // 14. tổ chức (R-130…R-132): mã NV là NV + 4 chữ số, không trùng; mỗi người đúng một chức danh; đơn vị thuộc danh mục
  ran.add(14)
  const codes = new Set<string>()
  for (const p of people) {
    if (!/^NV[0-9]{4}$/.test(p.staffCode)) fail(14, `${p.id}.staffCode=${p.staffCode} không đúng dạng NV + 4 chữ số`)
    if (codes.has(p.staffCode)) fail(14, `mã NV trùng ${p.staffCode}`)
    codes.add(p.staffCode)
    if (!p.title.trim() || p.title.includes(';')) fail(14, `${p.id} phải có đúng một chức danh`)
    if (!units.some((u) => u.id === p.unitId)) fail(14, `${p.id}.unitId=${p.unitId} ngoài danh mục đơn vị`)
  }
  for (const u of units) if (u.id !== u.code) fail(14, `đơn vị ${u.id} phải có id = mã chuẩn`)
  for (const d of baselineDocs) if (!units.some((u) => u.id === d.unitId)) fail(14, `${d.id}.unitId ngoài danh mục`)
  const pendingP02 = baselineTasks.filter((t) => t.status === 'CHO_DUYET' && t.approverId === 'P-02').length
  if (pendingP02 < 3) fail(14, `người duyệt mặc định P-02 phải có ≥ 3 việc đang chờ duyệt (hiện ${pendingP02})`)
  if (baselineTasks.filter((t) => t.ownerId === 'P-05').length < 3) fail(14, 'chuyên viên demo P-05 phải là phụ trách ≥ 3 việc')
  // R-136: mỗi khối Tổng quan theo vai trò có nội dung
  const byIdF = new Map(baselineTasks.map((t) => [t.id, t]))
  const p05Blocks = baselineDependencies.some((d) => (d.type === 'CHAN_CUNG' || d.type === 'MOC') && byIdF.get(d.blockerId)?.ownerId === 'P-05' && byIdF.get(d.waitingId)?.ownerId !== 'P-05' && byIdF.get(d.waitingId)?.status !== 'HOAN_THANH')
  if (!p05Blocks) fail(14, 'P-05 phải đang chặn ít nhất một việc của người khác (khối "Ai đang chờ tôi")')
  const p05Waits = baselineDependencies.some((d) => (d.type === 'CHAN_CUNG' || d.type === 'MOC') && byIdF.get(d.waitingId)?.ownerId === 'P-05')
  if (!p05Waits) fail(14, 'P-05 phải đang chờ người khác (khối "Tôi đang chờ ai")')
  const pendingAccept = baselineTasks.filter((t) => t.status === 'HOAN_THANH' && t.outputAcceptance === 'CHUA' && baselineTaskDocs.some((td) => td.taskId === t.id && td.primary)).length
  if (pendingAccept < 2) fail(14, `khối "Kết quả chờ nghiệm thu" cần ≥ 2 việc (hiện ${pendingAccept})`)
  if (!messages.some((m) => m.mentionIds.includes('P-05') && m.authorId !== 'P-05')) fail(14, 'P-05 phải có ít nhất một tin nhắc tên (khối "Nhắc tôi")')

  // 15. username (R-139): duy nhất, đúng quy tắc tên + chữ đầu họ và tên đệm
  ran.add(15)
  const seenUser = new Set<string>()
  for (const p of people) {
    if (seenUser.has(p.username)) fail(15, `username trùng ${p.username}`)
    seenUser.add(p.username)
    if (!new RegExp(`^${baseUsername(p.name)}[0-9]*$`).test(p.username)) fail(15, `${p.id}.username=${p.username} không theo quy tắc (${baseUsername(p.name)})`)
  }
  // 16. đơn từ nhân sự (R-145): bất biến riêng nằm cạnh fixture
  ran.add(16)
  errors.push(...validateLeaveFixtures())
  // 17. chức danh rút gọn (R-139, L-01)
  ran.add(17)
  const ts = (id: string) => people.find((p) => p.id === id)?.titleShort
  const expectTs: [string, string][] = [['P-01', 'Trưởng phòng'], ['P-04', 'Chuyên viên'], ['P-07', 'Chuyên viên'], ['P-08', 'Chuyên viên'], ['P-09', 'Chủ tịch'], ['P-02', 'Phó Tổng Giám đốc Công nghệ và Đổi mới sáng tạo'], ['P-03', 'Phó Tổng Giám đốc Điều hành'], ['P-10', 'Phó Tổng Giám đốc phụ trách tài chính – đầu tư'], ['P-05', 'Chuyên viên tư vấn chuyển đổi số'], ['P-06', 'Chuyên viên công nghệ'], ['P-15', 'Chuyên viên truyền thông'], ['P-26', 'Tổng Giám đốc']]
  for (const [id, want] of expectTs) if (ts(id) !== want) fail(17, `${id}.titleShort="${ts(id)}" khác "${want}"`)
  invariantsRun = ran.size
  return errors
}
