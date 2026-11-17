import type { Dependency } from './types'

export const baselineDependencies: Dependency[] = [
  { id: 'D-01', blockerId: 'T-003', waitingId: 'T-007', type: 'CHAN_CUNG', since: '2026-11-12T09:00:00+07:00' },
  { id: 'D-02', blockerId: 'T-003', waitingId: 'T-008', type: 'CHAN_CUNG', since: '2026-11-13T09:00:00+07:00' },
  { id: 'D-03', blockerId: 'T-003', waitingId: 'T-011', type: 'CHAN_CUNG', since: '2026-11-14T09:00:00+07:00' },
  {
    id: 'D-04',
    blockerId: 'T-004',
    waitingId: 'T-009',
    type: 'MOC',
    since: '2026-11-16T09:00:00+07:00',
    checkpointLabel: 'Chốt danh sách khách mời',
    checkpointSatisfied: false,
  },
  {
    id: 'D-05',
    blockerId: 'T-006',
    waitingId: 'T-010',
    type: 'MOC',
    since: '2026-11-10T09:00:00+07:00',
    checkpointLabel: 'Duyệt bản nháp',
    checkpointSatisfied: true,
  },
  { id: 'D-06', blockerId: 'T-012', waitingId: 'T-013', type: 'SONG_SONG', since: '2026-11-15T09:00:00+07:00' },
  { id: 'D-07', blockerId: 'T-014', waitingId: 'T-015', type: 'HAU_KIEM', since: '2026-11-17T09:00:00+07:00' },
]
