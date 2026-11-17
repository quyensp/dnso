# SP007 Prototype UI Demo (PT-03)

Prototype giao diện, Medium fidelity, chỉ dùng tên và chức danh nhân sự thật của Trung tâm ĐMST Thanh Hóa (danh sách do Human cung cấp; mã nhân viên là mã hư cấu) với nội dung công việc hư cấu. Không có backend, không lưu gì qua phiên (trừ trạng thái thu/mở sidebar, cách sắp tệp và kiểu xem + lọc gần nhất của Quản lý công việc trong phiên). Mọi hành vi theo `261117_008_CLD_UI_Outline_Prototype_SP007_v04` (R-01…R-148; quy tắc mới thay quy tắc cũ khi mâu thuẫn: R-120a thay thẻ số của R-120…R-122, R-138 thay R-103, R-119 bản cuối thay đoạn dock cũ). Quy tắc dependency là `ASSUMED_FOR_DEMO`, không phải requirement đã chốt.

## Chạy

```bash
npm install
npm run dev        # http://localhost:5173, dev có chạy validateFixtures() và log ra console
npm run build      # tsc -b && vite build
npm run preview    # phục vụ bản build
npm run lint       # oxlint
npx tsc --noEmit
```

Ngày mô phỏng cố định `DEMO_NOW = 20/11/2026 09:00 (+07)` trong `src/mock/demoToday.ts`. Người dùng demo là `P-01` (Lê Khắc Quyền, Trưởng phòng Nghiên cứu Phát triển và Đổi mới sáng tạo; người duyệt mặc định là Phó Tổng Giám đốc Công nghệ và Đổi mới sáng tạo, `P-02`). Nút "Reset demo" khôi phục dữ liệu (và đưa người dùng về `P-01`) (kể cả tin nhắn, Đã nhận) và bộ đếm ID, bộ đếm phút của tin. Giờ tin mới = `DEMO_NOW` + số phút theo bộ đếm, không dùng giờ thật.

Deploy: `vercel.json` rewrite mọi đường dẫn về `/index.html`.

## Năm kịch bản kiểm tay

1. **Việc đang chờ ai.** Vào Giao việc, bấm ghim **Bị chặn**: thấy `T-007` với "⏳ Chờ Nguyễn Duy Văn". Mở `T-007`: "Đang chờ T-003 · Chặn cứng · chờ từ 12/11 (8 ngày)". Bấm `T-003`: "Đang chặn 3 việc của 2 người". Bấm "← Quay lại T-007", rồi Đóng: lọc Bị chặn và vị trí cuộn danh sách còn nguyên.
2. **Tìm Output.** Mở `T-005`: khối Kết quả có `F-05` là Output chính, nghiệm thu Đạt. Mục Tài liệu, nhóm Chưa phân loại có `F-09` (gửi trong trao đổi). Đổi `F-09` sang Tham khảo: tệp chuyển nhóm, tin `M-03` trong Trao đổi vẫn hiện tên tệp.
3. **Giao việc nhanh.** (Không lọc) Giao việc mới: nhập tên, giữ mặc định. Bấm nhóm **Checklist**, thêm 3 mục. Bấm nhóm **Phụ thuộc**, chọn `T-003`, giữ loại Mốc trung gian, nhãn "Có số liệu tháng 11", **Thêm**, rồi **Giao việc**. Toast "Đã giao việc T-021", dòng `T-021` sáng 3 giây, ô Phụ thuộc "⏳ Chờ Nguyễn Duy Văn". Reset demo: `T-021` biến mất, lần tạo sau lại là `T-021`.
4. **Trao đổi trong việc.** Mở `T-007`, bấm tab **Trao đổi (5)** (URL thêm `&tab=trao-doi`): thấy tin nhắc mình có nhãn "Nhắc bạn". Bấm "Trả lời" ở tin đó, gõ `@van` rồi chọn Nguyễn Duy Văn, bấm ghim đính một tệp, Gửi (Enter). Tin mới có khối trích, tên được nhắc in đậm, chip tệp. Bấm chip: sang tab Chi tiết, tệp nằm ở nhóm Chưa phân loại (gửi trong trao đổi). Quay lại Trao đổi, bấm "Đã nhận" ở một tin, rồi "Tạo việc nhỏ" ở tin vừa gửi: toast "Đã tạo việc nhỏ T-021" (nút Xem việc), tin hiện "→ T-021", việc nhỏ có trong khối Checklist và việc nhỏ. Reset demo: tin mới biến mất, Đã nhận về như ban đầu. `T-016` không có tin (trạng thái trống).

5. **Soát sổ lỗi (BUG-001…016 + sổ review).** Mọi bước chạy được bằng tay:
   - Chuột phải một tin trong Trao đổi của `T-007` (BUG-012): menu Trả lời · Đã nhận · Sao chép · Tạo việc nhỏ; Sao chép (BUG-015) hiện toast "Đã sao chép"; nút "⋯" mở cùng menu, Esc đóng. Chữ trong tin bôi đen được.
   - Mở `T-005`, mục Tài liệu, nhóm Kết quả (BUG-006, 011, 013, 014): tệp sắp theo thời gian tải, bấm "Sắp: Thời gian tải" đổi sang Tên A→Z; mỗi thẻ có Xem · Tải về · ⋯ luôn thấy; "Gỡ khỏi việc" (trong ⋯) hỏi xác nhận; thẻ "Bao_cao_khao_sat_v03.docx" hiện "Phòng Công nghệ và Chuyển đổi số · Hương Nguyễn · 16/11/2026 · v03" và nút "3 phiên bản" mở các bản của 2 đơn vị. "Tải tệp": gõ "Báo cáo khảo sát.docx" để thấy tên chuẩn gợi ý "KH_Bao_cao_khao_sat_v04.docx" (BUG-014).
   - Bấm Xem (BUG-010): khung xem có Phóng to / Thu nhỏ, Tải về, ‹ › sang tệp khác, Esc đóng.
   - `T-007` (BUG-008, 009): chip Bắt đầu (sửa được, đặt sau hạn thì cảnh báo "Ngày bắt đầu sau hạn"); bấm số người liên quan thấy "Đã xem dd/mm HH:mm" và "Chưa xem".
   - Hiển thị → Lịch (R-138, BUG-007, `?xem=lich`): mặc định **Theo hạn** + **Tuần**: chip ở ngày hạn; chuyển **Khoảng thời gian** thì thanh trải từ ngày bắt đầu tới hạn (BUG-007), cắt theo tuần; hôm nay 20/11 tô nhấn, T7/CN nền nhạt; bấm chip/thanh mở panel; ở 390px là danh sách theo ngày, nhóm theo tuần.
   - Nút ▾ cạnh Reset demo → "Mô phỏng lỗi máy chủ" (BUG-004): lớp phủ có Thử lại (hoặc tự thử lại sau 10 giây); URL, lọc, việc đang mở và nội dung đang soạn còn nguyên.
   - Nhắn tin (BUG-016): hội thoại sắp theo tin mới nhất (nhóm ghim đứng đầu, hai tin riêng nổi trên các nhóm); lọc Tất cả / Nhóm / Tin riêng; gửi một tin thì hội thoại nổi lên; menu tin → "Tạo việc" mở form có sẵn "Nguồn: …", sau tạo tin hiện "→ T-021".
   - Hồi quy BUG-001…003: ghim Bị chặn + tìm "tong hop": số đếm khớp số dòng, chip liệt kê đủ lọc.
   - Chuông (R-S01_1-01): nhóm "Cần xử lý" trước, các cập nhật cùng một việc gộp "n cập nhật"; bấm một dòng mở đúng việc.
   - Sidebar (R-S10-01, 02): "Quản lý công việc" có 4 lối vào con; chuyển sang Lịch rồi sang Nhắn tin, bấm lại "Quản lý công việc" về Lịch.
   - Nút Tin nhắn trên thanh trên (R-119): panel 380px với 8 hội thoại gần nhất; bấm một hội thoại mở khung chat nổi (mặc định góc dưới–phải, kéo và co giãn được; tối đa 3 khung, cũ hơn thành bong bóng; khi panel việc đang mở thì chat nằm bên phải panel), không rời trang đang làm; Thu nhỏ, Mở rộng (sang Nhắn tin), Đóng; ở 390px là một sheet toàn màn.
   - Bốn kiểu xem (R-120…R-122, R-120a): Hiển thị → Danh sách / Bảng / Lịch / Gantt dùng chung một hàng công cụ (tiêu đề · tìm · 2 ghim · Bộ lọc · kiểu xem · Hiển thị · Giao việc · Thêm) và một dòng tóm tắt "16 việc · 15 đang mở · 2 quá hạn" (không còn hàng thẻ số; thẻ số chỉ ở Tổng quan); Bảng kéo thẻ Mới → Đang làm (hoặc mũi tên, menu Chuyển sang); kéo T-007 vào Hoàn thành hỏi vì đang bị chặn bởi T-003; Gantt thấy mũi tên T-003 → T-007/T-008/T-011 đỏ, Mốc nét đứt, Tuần/Tháng, nhóm theo Người phụ trách/Đơn vị/Dự án.
   - Tổng quan (R-123, R-135, `/tong-quan`, vai Trưởng phòng mặc định): 4 thẻ số bấm sang danh sách đã lọc, số trên thẻ bằng số "n việc" của danh sách; khối Điểm nghẽn trong phòng đứng đầu là T-003 (đang chặn 3 việc của 2 người, chờ lâu nhất 8 ngày). Mỗi vai một bố cục (xem mục Vai trò dưới đây).
   - Chat kiểu Bitrix24 (R-124…R-127): rê chuột lên tin có thanh Trả lời · 👍 · ⋯ (Chuyển tiếp, Ghim tin, Sao chép, Tạo việc trong ⋯); bôi đen một đoạn → nút "Trích dẫn"; nút ghim trong ô soạn mở menu Tải từ máy / Chọn từ tài liệu của việc / Chọn từ Kho tài liệu; dán ảnh, kéo thả tệp; gửi được tệp không kèm chữ; tệp trong chat của việc vào Chưa phân loại, menu tệp có "Đưa vào tài liệu việc ▸" hoặc "Gắn vào việc…"; kéo tệp vào bất kỳ đâu trong panel việc hiện lớp phủ "Thả tệp vào đây để đính kèm" và tệp vào Chưa phân loại (R-127, không có vùng thả theo vai trò).
   - Form Giao việc (R-128, R-129): nhóm "+ Tệp đính kèm" (tối đa 10, vai trò mặc định Đầu vào); ô ngày giờ luôn là dd/mm/yyyy HH:mm 24 giờ với bộ chọn tự dựng, không theo ngôn ngữ trình duyệt.
   - Nhãn theo bảng tên (R-S10-19); form Giao việc: "Giao lúc 20/11/2026 09:00", chip "1 ngày" ra "→ 21/11/2026 09:00" (R-S10-18); tab trình duyệt "dnso" (R-S04-01).

## Vai trò, Lịch, cửa sổ nổi, chuột phải (vòng R-134…R-148)

- **Xem với vai trò (R-134)**: nút ▾ cạnh Reset demo → "Xem với vai trò ▸" → Phan Thái Trung (Phó Tổng Giám đốc Công nghệ và ĐMST, Lãnh đạo) · Lê Khắc Quyền (`P-01`, Trưởng phòng) · Đinh Đức Vũ (`P-05`, Chuyên viên NCPT_DMST). Đổi vai: avatar, phạm vi "Chờ tôi duyệt / Tôi phụ trách / Phòng tôi", thông báo, Đã xem, người gửi tin, hội thoại thấy được đổi theo người; về `/tong-quan` kèm toast "Đang xem với vai trò …". Lưu trong phiên (`sessionStorage` khoá `sp007.me`); Reset demo về `P-01`. Cài đặt: `ME` là biến liên kết sống trong `src/mock/demoToday.ts`, `StoreProvider` gán theo `state.meId` lúc render và `App.tsx` mount lại cây giao diện khi đổi vai. Chỉ đổi cái hiện ra, không phải phân quyền thật.
- **Tổng quan 3 bố cục (R-135, mỗi bố cục 4 thẻ số + 5 khối)**. Lãnh đạo: Chờ tôi duyệt · Quá hạn toàn công ty · Đang bị chặn · Kết quả chờ nghiệm thu; khối Chờ tôi duyệt, Điểm nghẽn toàn công ty, Tiến độ theo phòng (thanh CSS, bấm → danh sách `unit:<mã>`), Kết quả chờ nghiệm thu (`acc:cho`), Dự án có rủi ro. Trưởng phòng: Chờ tôi duyệt · Quá hạn của phòng · Bị chặn trong phòng · Việc của tôi; khối Chờ tôi duyệt, Việc phòng quá hạn/bị chặn, Khối lượng theo người (bấm → `owner:<id>`), Điểm nghẽn trong phòng, Việc của tôi. Chuyên viên: Việc của tôi đang mở · Quá hạn · Đang chờ người khác · Nhắc tôi chưa đọc; khối Việc của tôi theo hạn, Ai đang chờ tôi, Tôi đang chờ ai, Nhắc tôi, Hoạt động gần đây.
- **Mặc định theo vai (R-136)**: ghim thứ nhất = Chờ tôi duyệt (Lãnh đạo, Trưởng phòng) hoặc Tôi phụ trách (Chuyên viên), ghim thứ hai Bị chặn; phạm vi "Phòng tôi" chỉ cho Trưởng phòng (Lãnh đạo dùng "Tất cả"); sidebar Trưởng phòng thay "Quá hạn" bằng "Phòng tôi"; panel việc: người làm (owner, không phải người giao/duyệt) thấy tài liệu **Đầu vào** trước **Kết quả**, người giao/duyệt thấy **Kết quả** trước (`data-panel-order`).
- **Lịch (R-138)**: Theo hạn / Khoảng thời gian, Tuần / Tháng; bấm ô trống → Giao việc hạn ngày đó 17:00; kéo chip sang ngày khác đổi hạn (giữ giờ) kèm toast Hoàn tác; tối đa 3 chip (Tháng) hoặc 8 (Tuần), còn lại "+n việc".
- **Đầu trang gọn (R-120a), bỏ dải DEMO (R-120b)**: xem trên; ngày mô phỏng là dòng đầu của menu ▾.
- **Cửa sổ nổi (R-137, R-119)**: panel việc và khung chat kéo/co giãn tự do, nhấp đúp tiêu đề = mặc định, nhớ trong phiên; khi cùng hiện, khung chat nằm bên phải (cách mép 16px, rộng 380), panel dịch trái cách 12px, rộng ≥ 480; đóng một cửa sổ thì cửa sổ kia về chỗ cũ.
- **Định danh người (R-139)**: `PersonName` / `PersonCard` dùng chung, avatar chữ cái ở mọi nơi có tên, thẻ người (Nhắn tin, Xem việc của người này), username/viết tắt trong ô tìm người.
- **Số đếm (vòng sửa 18/11)**: một quy tắc, số trên đầu trang và thẻ = số việc khớp mà kiểu xem hiển thị thật. Danh sách chưa lọc chỉ có việc gốc; đang lọc thì việc nhỏ khớp mở sẵn thành dòng nên tính cả việc nhỏ; Bảng, Lịch, Gantt tính mọi việc khớp (Bảng bỏ cột Đã huỷ khi còn thu gọn). Thẻ Tổng quan và nút ghim dẫn tới danh sách đã lọc nên đếm theo cùng quy tắc. Thanh trên chỉ ghi "dnso"; tên Trung tâm nằm ở menu tài khoản (mũi tên cạnh tên người dùng). Ghép cặp panel + chat: bong bóng xếp cột bên trái khung chat; đóng khung ghép cặp thì panel về chỗ cũ và các bong bóng còn lại giữ nguyên.
- **Chuột phải (R-146…R-148)**: dòng việc, thẻ, thanh và nhãn hàng Gantt, chip Lịch, tin nhắn, tệp, người, hội thoại, thông báo; ô nhập giữ menu gốc của trình duyệt.

- **Đơn từ nhân sự (R-140…R-145, R-144)**: `/don-tu` (Nhân sự → Đơn từ nhân sự). Dùng chung bộ đổi vai trò duy nhất ở menu ▾ (không còn "Xem với tư cách" riêng); người gửi, người duyệt, tác giả tin trong tab Trao đổi của đơn đều là người dùng hiện tại. **Kịch bản 6**: vai Chuyên viên (Đinh Đức Vũ) → Đơn từ → Gửi đơn nghỉ phép năm 24/11 13:00 – 25/11 17:00 → "Số ngày: 1,5", người duyệt tự là Lê Khắc Quyền → đổi vai Trưởng phòng → Tổng quan, khối "Chờ tôi duyệt" gộp việc và đơn (nhãn "Việc" / loại đơn; số trên thẻ = số dòng của khối) → mở đơn, Duyệt → sau ~1 giây "Đã ghi vào bảng công tháng 11" → Giao việc cho Đinh Đức Vũ hạn 25/11: ô chọn người hiện "Nghỉ 20–21/11, 24–25/11" và có cảnh báo hạn rơi vào ngày nghỉ; Lịch/Gantt có vệt "Nghỉ", Khối lượng theo người đánh dấu người đang nghỉ, panel T-018 có "Bàn giao tạm cho Nguyễn Ngọc Thành 20–21/11", T-001 ↔ DT-2026-0001 liên kết hai chiều. Người gửi nhận thông báo khi đơn được duyệt hoặc bị từ chối (từ chối nằm ở "Cần xử lý").

Deep link kiểm thêm: `/giao-viec?viec=T-007` (panel mở sẵn, Đóng vẫn ở trong app), `/giao-viec?viec=T-007&tab=trao-doi` (mở thẳng tab Trao đổi), `/giao-viec?xem=lich` (Lịch), `/nhan-tin?hoi-thoai=C-07` và `/giao-viec?viec=T-999` ("Không tìm thấy việc T-999").

Danh mục đơn vị trong `src/mock/units.ts` là **tạm** (mã chuẩn đề xuất, Human sẽ chuẩn hoá). Người, việc và tài liệu chỉ trỏ bằng mã đơn vị.
