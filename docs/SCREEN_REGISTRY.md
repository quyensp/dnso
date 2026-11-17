# Screen registry

Bảng tra nhanh: màn hình, file, component, mock ID, quy tắc. Mã S/R-/X-/CF-/V- là provisional, xem UI Outline v02 mục 3.

| SCR-P | Route | File chính | Component | Mock ID | Quy tắc |
|---|---|---|---|---|---|
| TASK-000 App shell | mọi route | `src/app/AppShell.tsx`, `DemoBanner.tsx`, `nav.ts`, `PlaceholderPage.tsx`, `routes.tsx` | `AppShell`, `DemoBanner`, `PlaceholderPage`, `Modal`, `Toast` | `P-01`, `DEMO_NOW` | R-14, R-27, R-30…R-33 |
| TASK-001 Danh sách | `/giao-viec?q=&loc=&nhom=&viec=` | `src/features/tasks/TaskListPage.tsx`, `components/TaskToolbar.tsx`, `components/TaskTable.tsx`, `components/DependencyBadge.tsx`, `selectors.ts`, `useTaskUrlState.ts` | `TaskListPage`, `TaskToolbar`, `TaskTable`, `DependencyBadge`, `EmptyState` | `T-003`, `T-007`, `T-008`, `T-011` (chặn), `T-002`, `T-016` (chờ tôi duyệt), `PR-03` (trống), `T-015`, `T-016` (không dự án) | R-02…R-07, R-10, R-11, R-15, R-20…R-26, R-73 |
| TASK-002 Chi tiết | `/giao-viec?viec=<ID>` (overlay) | `src/features/tasks/TaskDetailPanel.tsx`, `components/TaskPropertyBar.tsx`, `TaskResult.tsx`, `DependencyPanel.tsx`, `DependencyAdder.tsx`, `ChecklistSection.tsx`, `TaskDocs.tsx`, `TaskDiscussion.tsx`, `rules.ts` | `TaskDetailPanel`, `Drawer`, `DependencyPanel`, `ChecklistSection`, `TaskDocs`, `TaskResult`, `TaskDiscussion` | `D-01…D-07`, `T-007` + `T-017`, `T-005` + `F-05`/`F-09`/`M-03`, `T-013` (người duyệt khác), `T-999` (không có) | R-01…R-09, R-11…R-14, R-40…R-42, R-50…R-53, R-60…R-64 |
| TASK-003 Giao việc mới | modal trên `/giao-viec` | `src/features/tasks/NewTaskModal.tsx`, `components/PeoplePicker.tsx`, `components/DependencyAdder.tsx` | `NewTaskModal`, `PeoplePicker`, `DependencyAdder`, `Modal` | `T-021` (việc đầu tiên tạo), `T-003`, `U-01…U-04`, `P-01…P-08` | R-08, R-09, R-70…R-76 |
