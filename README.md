# Trung tâm tiếng Anh ABC – Quản lý đào tạo (DT06)

> **Nói tự tin, bắt đầu từ hôm nay.**

React 19 + Vite + Tailwind CSS 4. **Không cần backend hay SQL Server**: dữ liệu lưu ngay trong trình duyệt (localStorage) trên máy đang dùng. Phù hợp phần mềm nội bộ dùng trên **một máy, một trình duyệt**.

## Chạy

### Cách nhanh trên Windows
Cài **Node.js bản LTS** (https://nodejs.org) một lần, rồi nhấp đúp **`Chay-ung-dung.bat`**. Lần đầu file tự cài thư viện và đóng gói, sau đó mở trình duyệt tại **http://localhost:5173**. Giữ cửa sổ đen mở trong lúc dùng.

### Bằng dòng lệnh
```bash
npm install
npm run build && npm run preview   # chạy bản đóng gói, ổn định cho dùng hằng ngày
npm run dev                        # chế độ phát triển (khi cần sửa mã)
npm test                           # 51 ca kiểm thử luật nghiệp vụ (không cần trình duyệt)
```
Sau khi sửa mã, xóa thư mục `dist` (hoặc chạy lại `npm run build`) để bản đóng gói nhận thay đổi.

## Tài khoản demo (mật khẩu 123456)
quanly (Quản lý đào tạo) · ghidanh (Ghi danh) · ketoan (Kế toán) · gv1, gv2 (Giáo viên)

Lần mở đầu tiên hệ thống tự tạo dữ liệu demo. Dùng mục **Nhân viên** (tài khoản quản lý) để thêm/sửa tài khoản thật, rồi "Khôi phục dữ liệu demo" khi muốn làm sạch.

## Tính năng theo vai trò
- **Mọi tài khoản:** tự **Đổi mật khẩu** (thanh bên, phía dưới tên người dùng).
- **Giáo viên:** trang **Lịch dạy của tôi** (xem theo tuần hoặc danh sách, chỉ thấy lịch của mình, in lịch) và **Điểm danh**.
- **Kế toán / Quản lý:** **In biên lai** thu học phí (khổ A5, có số tiền bằng chữ) và **Xuất CSV** danh sách phiếu thu.
- **Quản lý / Ghi danh:** **Xuất CSV** danh sách học viên (mở được bằng Excel).

## Dữ liệu nằm ở đâu và cách không mất dữ liệu
Dữ liệu gắn với **trình duyệt + địa chỉ** `http://localhost:5173`. Vì vậy:

- **Luôn mở đúng địa chỉ và đúng trình duyệt** (ví dụ luôn dùng Chrome ở `localhost:5173`). Mở bằng Edge, hoặc cổng khác (5174...), sẽ thấy dữ liệu trống vì đó là một nơi lưu khác. Cổng đã được cố định ở 5173; nếu cổng bị chiếm, ứng dụng báo lỗi thay vì tự đổi cổng.
- **Xóa dữ liệu duyệt web (cache, cookie, "dữ liệu trang web") sẽ mất toàn bộ dữ liệu.** Hãy bấm **Sao lưu dữ liệu (JSON)** ở thanh bên thường xuyên và cất tệp ở nơi an toàn (ổ khác, USB, đám mây). Sau 7 ngày chưa sao lưu, hệ thống hiện thanh nhắc.
- Khôi phục: **Nạp bản sao lưu** (tài khoản quản lý) và chọn tệp JSON đã lưu. Cũng dùng cách này để chuyển dữ liệu sang máy khác.
- Mở nhiều tab cùng lúc vẫn an toàn: tab nào ghi sau sẽ cập nhật cho các tab còn lại, không ghi đè mất dữ liệu.
- Không dùng chế độ ẩn danh (Incognito/InPrivate) cho việc thật vì dữ liệu mất khi đóng cửa sổ.

## Giới hạn cần biết
- Không có đăng nhập thật: mật khẩu và dữ liệu nằm trong trình duyệt, **ai dùng được máy và trình duyệt này đều có thể xem và sửa dữ liệu** (kể cả bằng công cụ lập trình của trình duyệt). Phân quyền theo vai trò chỉ ở mức giao diện. Phù hợp nội bộ tin cậy; nếu cần nhiều máy dùng chung hoặc phân quyền thật thì cần có máy chủ.
- Dữ liệu chỉ có trên một máy. Muốn nhiều máy dùng chung phải có backend (mã backend .NET + SQL Server nằm ở bản `EnglishABC-fixed.zip` đã gửi trước đó, có thể dùng lại sau).
- Trình duyệt giới hạn dung lượng localStorage (khoảng 5 MB). Với quy mô một trung tâm là đủ cho nhiều năm; nếu đầy, hệ thống báo lỗi và hoàn tác thao tác vừa rồi chứ không làm hỏng dữ liệu cũ.

## Cấu trúc
- `src/lib/rules.js` – toàn bộ luật nghiệp vụ và phân quyền (không phụ thuộc React); `seed.js` dữ liệu demo; `tests.js` ca kiểm thử (chạy bằng `npm test`)
- `src/store.jsx` – context giữ CSDL (lưu localStorage), người dùng, toast, hộp thoại, nhắc sao lưu
- `src/ui.jsx` – thành phần giao diện dùng chung (Tailwind)
- `src/forms.jsx` – các hộp thoại nghiệp vụ; `src/pages/` – các trang

## Giả định cần giảng viên xác nhận (sửa trong `CFG` ở `src/lib/rules.js`)
Sĩ số 10–20; đóng ≥ 50% học phí mới xác nhận chỗ; bảo lưu khi đã học ≤ 50% số buổi, hạn 3 tháng; chuyển lớp chỉ giữa các khóa cùng cấp độ (lệch phí: đắt hơn đóng thêm, rẻ hơn cộng số dư); tiền giữ lại khi rời lớp giữa chừng = đã đóng − giá trị buổi đã học; giữ chỗ 7 ngày; sửa điểm danh cũ >7 ngày chỉ quản lý; học bù tối đa 2 buổi/đăng ký ở lớp khác cùng khóa; chỉ Quản lý đào tạo được duyệt.

## Giao diện
Giao diện theo mẫu Figma "English Learning Center Website": nền kem, chữ Manrope đậm, xanh navy `#102A43`, san hô `#FF654F`, vàng nghệ `#F7B731`, xanh ngọc `#4FB3A8`, nút bo tròn dạng viên thuốc, thẻ bo góc lớn. Bảng màu và phông nằm trong `src/index.css` (khối `@theme`; các thang màu blue/indigo/slate của Tailwind được gán lại sang bảng màu này nên đổi một chỗ là cả ứng dụng đổi theo). Phông Manrope và bộ biểu tượng Phosphor (kiểu duotone bo tròn, trong `src/icons.jsx`) được đóng gói sẵn trong ứng dụng (không cần internet). Đổi slogan ở `SLOGAN` trong `src/pages/public.jsx`.
