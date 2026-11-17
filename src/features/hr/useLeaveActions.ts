import { useCallback } from 'react'
import { DEMO_NOW, ME } from '../../mock/demoToday'
import { personName } from '../../mock/directory'
import type { LeaveRequest } from '../../mock/leaveRequests'
import { useDispatch } from '../../mock/store'
import { useSessionState } from '../../shared/useSessionState'
import { useToast } from '../../shared/ui/Toast'
import { TYPE_LABELS, booksTime, bookingMonth } from './leaveRules'

/**
 * Người đang xem màn Đơn từ ("đổi vai trò" của demo). Bản này chưa có bộ đổi vai trò toàn app nên màn Đơn từ tự giữ một
 * lựa chọn riêng trong phiên (khoá bắt đầu bằng `sp007.win.` nên Reset demo xoá luôn). Khi app có bộ đổi vai trò chung,
 * chỉ cần sửa hook này.
 */
export function useActorId(): [string, (id: string) => void] {
  return useSessionState<string>('sp007.win.hr.actor', ME)
}

/** Thời gian chờ của bước "Đã duyệt → Đã ghi công" mô phỏng (R-143). */
const BOOKING_DELAY_MS = 1200

/** Các thao tác duyệt / từ chối / chuyển / thu hồi, kèm toast và dòng hệ thống trong tab Trao đổi của đơn. */
export function useLeaveActions(actorId: string) {
  const dispatch = useDispatch()
  const toast = useToast()
  const who = personName(actorId)

  const note = useCallback((r: LeaveRequest, text: string) => dispatch({ type: 'SYSTEM_MESSAGE', taskId: r.id, text }), [dispatch])

  const approve = useCallback(
    (r: LeaveRequest, silent = false) => {
      dispatch({ type: 'LEAVE_UPDATE', id: r.id, ifStatus: 'CHO_DUYET', patch: { status: 'DA_DUYET', decidedAt: DEMO_NOW, decisionNote: undefined } })
      note(r, `${who} đã duyệt đơn`)
      if (!booksTime(r.type)) {
        if (!silent) toast({ title: `Đã duyệt ${r.id}`, detail: `${TYPE_LABELS[r.type]} không ghi công` })
        return
      }
      if (!silent) toast({ title: `Đã duyệt ${r.id}`, detail: 'Đang ghi công…' })
      // Một bước mô phỏng: sau ít lâu tự thành Đã ghi công. `ifStatus` giữ cho Reset không bị ghi đè.
      window.setTimeout(() => {
        dispatch({ type: 'LEAVE_UPDATE', id: r.id, ifStatus: 'DA_DUYET', patch: { status: 'DA_GHI_CONG' } })
        if (!silent) toast({ title: `Đã ghi vào bảng công tháng ${bookingMonth(r)}`, detail: r.id })
      }, BOOKING_DELAY_MS)
    },
    [dispatch, note, toast, who],
  )

  const reject = useCallback(
    (r: LeaveRequest, text: string, silent = false) => {
      dispatch({ type: 'LEAVE_UPDATE', id: r.id, ifStatus: 'CHO_DUYET', patch: { status: 'TU_CHOI', decidedAt: DEMO_NOW, decisionNote: text.trim() } })
      note(r, `${who} đã từ chối đơn: ${text.trim()}`)
      if (!silent) toast({ title: `Đã từ chối ${r.id}`, detail: `Ghi chú: ${text.trim()}` })
    },
    [dispatch, note, toast, who],
  )

  const reassign = useCallback(
    (r: LeaveRequest, personId: string) => {
      dispatch({ type: 'LEAVE_UPDATE', id: r.id, ifStatus: 'CHO_DUYET', patch: { approverId: personId } })
      note(r, `${who} đã chuyển người duyệt sang ${personName(personId)}`)
      toast({ title: `Đã chuyển ${r.id} cho ${personName(personId)} duyệt` })
    },
    [dispatch, note, toast, who],
  )

  const withdraw = useCallback(
    (r: LeaveRequest) => {
      dispatch({ type: 'LEAVE_UPDATE', id: r.id, ifStatus: 'CHO_DUYET', patch: { status: 'DA_HUY' } })
      note(r, `${who} đã thu hồi đơn`)
      toast({ title: `Đã thu hồi ${r.id}` })
    },
    [dispatch, note, toast, who],
  )

  const discardDraft = useCallback(
    (r: LeaveRequest) => {
      dispatch({ type: 'LEAVE_UPDATE', id: r.id, ifStatus: 'NHAP', patch: { status: 'DA_HUY' } })
      toast({ title: `Đã bỏ nháp ${r.id}` })
    },
    [dispatch, toast],
  )

  return { approve, reject, reassign, withdraw, discardDraft }
}
