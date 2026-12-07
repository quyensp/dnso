import { ArrowDownUp, ChevronDown, ChevronRight, LayoutList, Upload } from 'lucide-react'
import { useState } from 'react'
import { ME } from '../../../mock/demoToday'
import { useStore } from '../../../mock/store'
import type { DocRole, Task } from '../../../mock/types'
import { Modal } from '../../../shared/ui/Modal'
import { useSessionState } from '../../../shared/useSessionState'
import { DocTable } from '../../docs/DocTable'
import { useMoveDocs } from '../../docs/useMoveDocs'
import { useDocViewer } from '../../viewer/ViewerContext'
import { canFinalize, cardsFor, type DocCard as Card, type DocSort } from '../docRules'
import { ROLE_LABELS, ROLE_ORDER } from '../labels'
import { FileKindIcon } from './AttachStrip'
import { DOC_DRAG, DocCard, DocLine } from './DocCard'
import { HeadButton, SectionHead } from './SectionHead'
import { UploadDocDialog } from './UploadDocDialog'

const SORT_LABELS: Record<DocSort, string> = { time: 'Mới nhất trước', name: 'Tên A→Z' }
/** Nhiều hơn số này thì hiện dòng gọn theo nhóm. */
const TILE_MAX = 6
const PER_GROUP = 4

/** Một cột nhóm; thả tệp vào để chuyển nhóm. */
function Group({ task, role, cards, onView, onMore }: { task: Task; role: DocRole; cards: Card[]; onView: (id: string) => void; onMore: () => void }) {
  const move = useMoveDocs()
  const [over, setOver] = useState(false)
  return (
    <div
      data-doc-group={role}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes(DOC_DRAG)) return
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(false)}
      onDrop={(e) => {
        const id = e.dataTransfer.getData(DOC_DRAG)
        setOver(false)
        if (!id) return
        e.preventDefault()
        if (!cards.some((c) => c.doc.id === id)) move([{ task, docId: id }], role)
      }}
      className={`min-w-0 rounded-lg border p-1 ${over ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 bg-white'}`}
    >
      <p className={`px-1 text-xs font-semibold ${role === 'KET_QUA' ? 'text-emerald-700' : role === 'DAU_VAO' ? 'text-indigo-700' : 'text-slate-600'}`}>
        {ROLE_LABELS[role]} <span className="font-normal text-slate-500">{cards.length}</span>
      </p>
      <ul>
        {cards.slice(0, PER_GROUP).map((c) => <DocLine key={c.doc.id} task={task} doc={c.doc} td={c.td} older={c.older} onView={onView} />)}
      </ul>
      {cards.length === 0 && <p className="px-1 py-1 text-xs text-slate-400">Chưa có tệp</p>}
      {cards.length > PER_GROUP && <button type="button" data-doc-more={role} onClick={onMore} className="px-1 text-xs font-medium text-indigo-700 hover:underline">+{cards.length - PER_GROUP} tệp nữa</button>}
    </div>
  )
}

/**
 * YK-059, YK-075: tệp của việc ở đầu thân panel; ít tệp là ô icon, nhiều tệp là dòng gọn chia nhóm. `inputFirst` (R-136): người làm thấy
 * Đầu vào trước, lãnh đạo và người giao thấy Kết quả trước.
 */
export function TaskDocs({ task, inputFirst }: { task: Task; inputFirst: boolean }) {
  const { taskDocs, docs } = useStore()
  const [sort, setSort] = useSessionState<DocSort>('sp007.docs.sort', 'time')
  const { openViewer } = useDocViewer()
  const move = useMoveDocs()
  const [uploading, setUploading] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [all, setAll] = useState<DocRole | '' | null>(null)

  const order: DocRole[] = inputFirst ? ROLE_ORDER : ['KET_QUA', 'DANG_LAM', 'DAU_VAO', 'CHUA_PHAN_LOAI']
  const groups = order.map((role) => ({ role, cards: cardsFor(taskDocs, docs, task.id, role, sort) }))
  const of = (role: DocRole) => groups.find((g) => g.role === role)!.cards
  const cards = groups.flatMap((g) => g.cards)
  // R-106: danh sách xem theo đúng thứ tự hiển thị, gồm cả bản cũ của tài liệu nhiều phiên bản.
  const viewable = cards.flatMap((c) => [c.doc, ...[...c.older].reverse()])
  const open = (docId: string) => openViewer(viewable.map((d) => d.id), Math.max(0, viewable.findIndex((d) => d.id === docId)))
  const compact = cards.length > TILE_MAX
  const chat = of('CHUA_PHAN_LOAI')
  const doing = of('DANG_LAM')
  const needResult = task.status === 'CHO_DUYET' && canFinalize(task, ME) && doing.length > 0 && of('KET_QUA').length === 0

  return (
    <section aria-label="Tài liệu">
      <SectionHead title={<>Tài liệu <span className="font-normal text-slate-500">{cards.length ? `(${cards.length})` : 'chưa có'}</span></>}>
        {cards.length > 1 && (
          <HeadButton aria-label="Đổi cách sắp xếp tệp" title={`Sắp: ${SORT_LABELS[sort]}`} onClick={() => setSort(sort === 'time' ? 'name' : 'time')}>
            <ArrowDownUp size={14} />
          </HeadButton>
        )}
        {cards.length > 1 && <HeadButton onClick={() => setAll('')}><LayoutList size={14} /> Xem tất cả</HeadButton>}
        <HeadButton onClick={() => setUploading(true)}><Upload size={14} /> Tải tệp</HeadButton>
      </SectionHead>
      {needResult && (
        <div data-need-result className="mb-1.5 flex flex-wrap items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs text-amber-900">
          Việc đang chờ duyệt mà chưa có tệp kết quả. Chốt:
          {doing.slice(0, 3).map((c) => (
            <button key={c.doc.id} type="button" onClick={() => move([{ task, docId: c.doc.id }], 'KET_QUA')} className="inline-flex max-w-52 items-center gap-1 rounded border border-amber-300 bg-white px-1.5 py-0.5 font-medium hover:bg-amber-100">
              <FileKindIcon kind={c.doc.kind} size={14} /> <span className="truncate">{c.doc.name}</span>
            </button>
          ))}
        </div>
      )}
      {cards.length > 0 && !compact && (
        <ul className="flex flex-wrap gap-1.5">
          {cards.map((c) => <DocCard key={c.doc.id} task={task} doc={c.doc} td={c.td} older={c.older} onView={open} />)}
        </ul>
      )}
      {compact && (
        <>
          <div className="grid grid-cols-1 gap-1.5 @xl:grid-cols-3">
            {groups.filter((g) => g.role !== 'CHUA_PHAN_LOAI').map((g) => <Group key={g.role} task={task} role={g.role} cards={g.cards} onView={open} onMore={() => setAll(g.role)} />)}
          </div>
          {chat.length > 0 && (
            <div className="mt-1">
              <button type="button" data-doc-chat aria-expanded={chatOpen} onClick={() => setChatOpen(!chatOpen)} className="inline-flex items-center gap-0.5 text-xs font-medium text-slate-600 hover:text-indigo-700">
                {chatOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />} {ROLE_LABELS.CHUA_PHAN_LOAI} ({chat.length})
              </button>
              {chatOpen && (
                <ul className="grid grid-cols-1 gap-x-1.5 @xl:grid-cols-3">
                  {chat.map((c) => <DocLine key={c.doc.id} task={task} doc={c.doc} td={c.td} older={c.older} onView={open} />)}
                </ul>
              )}
            </div>
          )}
        </>
      )}
      {uploading && <UploadDocDialog taskId={task.id} onClose={() => setUploading(false)} />}
      {all !== null && (
        <Modal title={`Tài liệu của ${task.id}`} width={920} onClose={() => setAll(null)}>
          <div className="h-[min(64dvh,620px)]"><DocTable entries={cards.map((c) => ({ ...c, task }))} initialRole={all} /></div>
        </Modal>
      )}
    </section>
  )
}
