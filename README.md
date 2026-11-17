# SP007 Prototype UI Demo (PT-03)

Prototype giao diện, Medium fidelity, chỉ dùng dữ liệu giả của "Công ty Demo An Phát". Không có backend, không lưu gì qua phiên (trừ trạng thái thu/mở sidebar). Mọi hành vi theo `261117_008_CLD_UI_Outline_Prototype_SP007_v02` (R-01…R-76). Quy tắc dependency là `ASSUMED_FOR_DEMO`, không phải requirement đã chốt.

## Chạy

```bash
npm install
npm run dev        # http://localhost:5173, dev có chạy validateFixtures() và log ra console
npm run build      # tsc -b && vite build
npm run preview    # phục vụ bản build
npm run lint       # oxlint
npx tsc --noEmit
```

Ô chọn ngày giờ dùng control gốc của trình duyệt nên định dạng hiển thị theo ngôn ngữ của trình duyệt; dữ liệu và nhãn trong app luôn theo dd/mm/yyyy.

Ngày mô phỏng cố định `DEMO_NOW = 20/11/2026 09:00 (+07)` trong `src/mock/demoToday.ts`. Người dùng demo là `P-01` (Lê Thanh Hà). Nút "Reset demo" khôi phục dữ liệu và bộ đếm ID.

Deploy: `vercel.json` rewrite mọi đường dẫn về `/index.html`.

## Ba kịch bản kiểm tay

1. **Việc đang chờ ai.** Vào Giao việc, bấm ghim **Bị chặn**: thấy `T-007` với "⏳ Chờ Đặng Hoài Nam". Mở `T-007`: "Đang chờ T-003 · Chặn cứng · chờ từ 12/11 (8 ngày)". Bấm `T-003`: "Đang chặn 3 việc của 2 người". Bấm "← Quay lại T-007", rồi Đóng: lọc Bị chặn và vị trí cuộn danh sách còn nguyên.
2. **Tìm Output.** Mở `T-005`: khối Kết quả có `F-05` là Output chính, nghiệm thu Đạt. Mục Tài liệu, nhóm Chưa phân loại có `F-09` (gửi trong trao đổi). Đổi `F-09` sang Tham khảo: tệp chuyển nhóm, tin `M-03` trong Trao đổi vẫn hiện tên tệp.
3. **Giao việc nhanh.** (Không lọc) Giao việc mới: nhập tên, giữ mặc định. Bấm nhóm **Checklist**, thêm 3 mục. Bấm nhóm **Phụ thuộc**, chọn `T-003`, giữ loại Mốc trung gian, nhãn "Có số liệu tháng 11", **Thêm**, rồi **Giao việc**. Toast "Đã giao việc T-021", dòng `T-021` sáng 3 giây, ô Phụ thuộc "⏳ Chờ Đặng Hoài Nam". Reset demo: `T-021` biến mất, lần tạo sau lại là `T-021`.

Deep link kiểm thêm: `/giao-viec?viec=T-007` (panel mở sẵn, Đóng vẫn ở trong app) và `/giao-viec?viec=T-999` ("Không tìm thấy việc T-999").
