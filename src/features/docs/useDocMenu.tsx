import { Download, Eye, FolderInput, MessageSquare, Pencil, Pin, PinOff, Trash2, Upload } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { copyText } from '../../shared/clipboard'
import { ME } from '../../mock/demoToday'
import { useDispatch, useStore } from '../../mock/store'
import type { Doc, Task, TaskDoc } from '../../mock/types'
import { formatDate } from '../../shared/format'
import { Button } from '../../shared/ui/Button'
import { useContextMenu } from '../../shared/ui/ContextMenu'
import { Modal } from '../../shared/ui/Modal'
import { useToast } from '../../shared/ui/Toast'
import { ForwardDialog } from '../tasks/components/TargetDialogs'
import { UploadDocDialog } from '../tasks/components/UploadDocDialog'
import { moveBlock, removeBlock, seriesDocIds } from '../tasks/docRules'
import { ROLE_LABELS } from '../tasks/labels'
import { queryString } from '../tasks/useTaskUrlState'
import { downloadItem } from '../viewer/fileStore'
import { EditDocDialog } from './DocDialogs'
import { setDocPrefill } from './docPrefill'
import { MOVE_ROLES, useMoveDocs } from './useMoveDocs'

const ver = (n: number) => `v${String(n).padStart(2, '0')}`

/** Thao tác của một tệp trong việc, dùng chung cho ô icon, dòng gọn, bảng Xem tất cả và trang Tài liệu. */
export function useDocMenu({ task, doc, td, older, onView }: { task: Task; doc: Doc; td: TaskDoc; older: Doc[]; onView: (docId: string) => void }) {
  const { taskDocs, docs } = useStore()
  const dispatch = useDispatch()
  const toast = useToast()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const move = useMoveDocs()
  const [dialog, setDialog] = useState<'remove' | 'forward' | 'edit' | 'upload' | null>(null)
  const close = () => setDialog(null)

  const download = () => void downloadItem(doc, toast)
  const sendToChat = () => {
    setDocPrefill(task.id, doc.id)
    const p = new URLSearchParams(pathname.startsWith('/giao-viec') ? search : '')
    p.set('viec', task.id)
    p.set('tab', 'trao-doi')
    navigate(`/giao-viec?${queryString(p)}`)
  }
  const ids = seriesDocIds(taskDocs, docs, task.id, doc.id)
  const noRemove = removeBlock(task, ME, td.role)

  const cm = useContextMenu(() => [
    { label: 'Xem', icon: <Eye size={14} />, shortcut: 'Enter', onClick: () => onView(doc.id) },
    { label: 'Tải về', icon: <Download size={14} />, onClick: download },
    { label: 'Gửi vào trao đổi', icon: <MessageSquare size={14} />, onClick: sendToChat },
    { separator: true },
    {
      label: 'Chuyển sang',
      icon: <FolderInput size={14} />,
      sub: MOVE_ROLES.filter((r) => r !== td.role).map((r) => {
        const reason = moveBlock(task, ME, td.role, r)
        return { label: r === 'KET_QUA' ? 'Kết quả (chốt)' : ROLE_LABELS[r], onClick: () => move([{ task, docId: doc.id }], r), disabled: !!reason, reason: reason ?? undefined }
      }),
    },
    { label: 'Tải bản mới', icon: <Upload size={14} />, onClick: () => setDialog('upload') },
    { label: 'Sửa tên, chú thích', icon: <Pencil size={14} />, onClick: () => setDialog('edit') },
    { separator: true },
    {
      label: 'Thêm',
      sub: [
        { label: td.pinned ? 'Bỏ ghim' : 'Ghim đầu nhóm', icon: td.pinned ? <PinOff size={14} /> : <Pin size={14} />, onClick: () => dispatch({ type: 'PATCH_TASKDOCS', items: [{ taskId: task.id, docId: doc.id, patch: { pinned: !td.pinned } }] }) },
        ...[...older].reverse().map((o) => ({ label: `Xem bản cũ ${ver(o.version)} · ${formatDate(o.uploadedAt)}`, onClick: () => onView(o.id) })),
        { label: 'Chuyển tiếp', onClick: () => setDialog('forward') },
        { label: 'Sao chép liên kết', onClick: async () => toast({ title: (await copyText(`demo://tep/${doc.id}`)) ? 'Đã sao chép liên kết' : 'Bôi đen để sao chép' }) },
      ],
    },
    { separator: true },
    { label: 'Gỡ khỏi việc', icon: <Trash2 size={14} />, danger: true, disabled: !!noRemove, reason: noRemove ?? undefined, onClick: () => setDialog('remove') },
  ])

  const ui = (
    <>
      {cm.menu}
      {dialog === 'edit' && <EditDocDialog doc={doc} onClose={close} />}
      {dialog === 'upload' && <UploadDocDialog taskId={task.id} replace={doc} onClose={close} />}
      {dialog === 'forward' && (
        <ForwardDialog
          onClose={close}
          onPick={(to, label) => {
            dispatch({ type: 'FORWARD_DOC', docId: doc.id, from: `Tài liệu · ${doc.name}`, to })
            toast({ title: `Đã chuyển tiếp tới ${label}` })
          }}
        />
      )}
      {dialog === 'remove' && (
        <Modal
          title="Gỡ tệp khỏi việc?"
          width={380}
          onClose={close}
          footer={
            <>
              <Button onClick={close}>Huỷ</Button>
              <Button variant="danger" onClick={() => dispatch({ type: 'SET_TASKDOCS', taskDocs: taskDocs.filter((x) => !(x.taskId === task.id && ids.includes(x.docId))) })}>Gỡ</Button>
            </>
          }
        >
          <p className="text-sm [overflow-wrap:anywhere]">{doc.name}{ids.length > 1 ? ` và ${ids.length - 1} bản cũ` : ''}</p>
        </Modal>
      )}
    </>
  )
  return { cm, ui, download, sendToChat, uploadNew: () => setDialog('upload') }
}
