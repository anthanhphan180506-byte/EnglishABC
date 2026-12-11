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
npm test                           # 83 ca kiểm thử luật nghiệp vụ (không cần trình duyệt)
npm run build:web                  # WEBSITE TUYỂN SINH công khai (thư mục dist-web) – xem WEBSITE.md
```

> **Website tuyển sinh:** trang chủ của phần mềm này dành cho máy nội bộ. Để đưa lên mạng cho khách xem, dùng bản `build:web` và làm theo **[WEBSITE.md](WEBSITE.md)** (điền hotline/Zalo/ảnh/cảm nhận trong `src/site.config.js`, cho form gửi về Google Sheets).
Sau khi sửa mã, xóa thư mục `dist` (hoặc chạy lại `npm run build`) để bản đóng gói nhận thay đổi.

## Tài khoản demo (mật khẩu 123456)
quanly (Quản lý đào tạo) · ghidanh (Ghi danh) · ketoan (Kế toán) · gv1, gv2 (Giáo viên). Có thể tạo thêm tài khoản **Chủ trung tâm (chỉ xem)** ở mục Nhân viên.

Lần mở đầu tiên hệ thống tự tạo dữ liệu demo. Dùng mục **Nhân viên** (tài khoản quản lý) để thêm/sửa tài khoản thật, rồi "Khôi phục dữ liệu demo" khi muốn làm sạch.

## Tính năng theo vai trò
- **Mọi tài khoản:** tự **Đổi mật khẩu** (thanh bên). Nhập sai mật khẩu 5 lần thì **tạm khóa đăng nhập 5 phút** (có đếm ngược; tải lại trang không xóa được).
- **Tổng quan – "Việc cần làm hôm nay"** (theo vai trò): buổi chưa điểm danh, ca chờ xác nhận chấm công, yêu cầu chờ duyệt, lớp sắp khai giảng thiếu sĩ số / đủ sĩ số để mở, giữ chỗ và phiếu bảo lưu sắp hết hạn, khách tư vấn chưa gọi lại, đợt đóng tiền quá hạn, học viên còn nợ, học viên vắng liên tiếp từ 3 buổi. Mỗi mục có nút "Xử lý ngay".
- **Giáo viên:** **Lịch dạy của tôi** (tuần / danh sách / **Thống kê ca dạy**); điểm danh + nhập điểm BTVN (0–10); trang **Bảng điểm** có bảng điểm BTVN, điểm danh và tab **Nhận xét & phiếu kết quả** (viết nhận xét từng học viên, in phiếu kết quả A4 cho 1 học viên hoặc cả lớp).
- **Quản lý – Chấm công giáo viên:** mỗi buổi đã điểm danh là một ca chờ duyệt; quản lý xác nhận hoặc từ chối (kèm lý do). Chỉ ca đã xác nhận mới được công nhận. (Không tính lương.)
- **Quản lý – Giấy chứng nhận:** in cho học viên **Hoàn thành** của lớp đã kết thúc, chuyên cần ≥ 80% (`CFG.certMinAttendance`).
- **Quản lý – Giảm học phí / học bổng:** theo % hoặc số tiền, bắt buộc ghi lý do, lưu giá niêm yết. Chuyển lớp giữ nguyên tỷ lệ giảm.
- **Kế toán / Quản lý – Chia đợt đóng học phí:** lập kế hoạch tối đa 12 đợt (tổng phải đúng bằng học phí); đợt quá hạn / sắp đến hạn vào "Việc cần làm". **In biên lai** A5 có số tiền bằng chữ.
- **Quản lý – Dời lịch nghỉ lễ** (trang Thời khóa biểu): chọn khoảng ngày nghỉ, xem trước, hệ thống dời các buổi chưa diễn ra sang cuối khóa, đúng thứ trong tuần, tự tránh trùng phòng/giáo viên/học viên. Thời khóa biểu lọc được theo chi nhánh, giáo viên, phòng.
- **Quản lý / Ghi danh – Nhập học viên hàng loạt từ Excel (.xlsx) hoặc CSV:** có file mẫu, xem trước từng dòng (lỗi / cảnh báo trùng số điện thoại), dòng lỗi bị bỏ qua, dòng đúng vẫn được nhập.
- **Xuất file Excel (.xlsx) thật:** danh sách học viên, phiếu thu, báo cáo, chấm công, bảng điểm + điểm danh, thống kê ca dạy (không cần cài thêm thư viện).
- **Quản lý – Sao lưu tự động:** chọn một thư mục trên máy (Chrome/Edge), mỗi ngày tự ghi `abc-backup-năm-tháng-ngày.json` (giữ 30 ngày); đồng thời giữ 10 bản chụp gần nhất trong trình duyệt và **khôi phục** được bằng một lần bấm (luôn giữ bản "trước khi khôi phục" để quay lại).

- **Kế toán / Quản lý – Thu chi & lãi lỗ:** ghi khoản chi theo hạng mục và chi nhánh (lương, mặt bằng, marketing…), xem lãi/lỗ theo tháng: tiền thu học phí − hoàn tiền − chi phí. Xuất Excel. Hủy khoản chi phải ghi lý do.
- **Nhắc phụ huynh (Ghi danh, Kế toán, Quản lý):** soạn sẵn tin nhắc học phí đến hạn/còn nợ, vắng liên tiếp, sắp khai giảng. Bấm Zalo (sao chép tin + mở chat) hoặc SMS, đánh dấu "đã nhắc" để không nhắc trùng. Hồ sơ học viên có thêm tên và điện thoại phụ huynh.
- **Giáo viên / Quản lý – Điểm thi đầu vào và cuối kỳ** (Bảng điểm → tab Điểm thi): tính mức tiến bộ từng học viên và trung bình lớp, xuất Excel.
- **Chủ trung tâm (chỉ xem):** xem tổng quan, lớp, học viên, học phí, thu chi, báo cáo, tư vấn, nhật ký; mọi thao tác ghi đều bị chặn.
- **Tư vấn:** cột Nhu cầu (học thử / kiểm tra trình độ / tư vấn), Nguồn; bấm số để gọi hoặc mở Zalo; **nhập khách từ Google Sheets/Excel** (bỏ qua khách đã có).

## Dữ liệu nằm ở đâu và cách không mất dữ liệu
Dữ liệu gắn với **trình duyệt + địa chỉ** `http://localhost:5173`. Vì vậy:

- **Luôn mở đúng địa chỉ và đúng trình duyệt** (ví dụ luôn dùng Chrome ở `localhost:5173`). Mở bằng Edge, hoặc cổng khác (5174...), sẽ thấy dữ liệu trống vì đó là một nơi lưu khác. Cổng đã được cố định ở 5173; nếu cổng bị chiếm, ứng dụng báo lỗi thay vì tự đổi cổng.
- **Xóa dữ liệu duyệt web (cache, cookie, "dữ liệu trang web") sẽ mất toàn bộ dữ liệu.** Hãy bật **Sao lưu tự động** (thanh bên, tài khoản quản lý) và chọn một thư mục an toàn, hoặc bấm **Sao lưu dữ liệu (JSON)** thường xuyên và cất tệp ở nơi an toàn (ổ khác, USB, đám mây). Sau 7 ngày chưa sao lưu, hệ thống hiện thanh nhắc.
- Khôi phục: **Nạp bản sao lưu** (tài khoản quản lý) và chọn tệp JSON đã lưu. Cũng dùng cách này để chuyển dữ liệu sang máy khác.
- Mở nhiều tab cùng lúc vẫn an toàn: tab nào ghi sau sẽ cập nhật cho các tab còn lại, không ghi đè mất dữ liệu.
- Không dùng chế độ ẩn danh (Incognito/InPrivate) cho việc thật vì dữ liệu mất khi đóng cửa sổ.

## Giới hạn cần biết
- Không có đăng nhập thật: mật khẩu và dữ liệu nằm trong trình duyệt, **ai dùng được máy và trình duyệt này đều có thể xem và sửa dữ liệu** (kể cả bằng công cụ lập trình của trình duyệt). Phân quyền theo vai trò chỉ ở mức giao diện. Phù hợp nội bộ tin cậy; nếu cần nhiều máy dùng chung hoặc phân quyền thật thì cần có máy chủ.
- Dữ liệu chỉ có trên một máy. Muốn nhiều máy dùng chung phải có backend (mã backend .NET + SQL Server nằm ở bản `EnglishABC-fixed.zip` đã gửi trước đó, có thể dùng lại sau).
- Trình duyệt giới hạn dung lượng localStorage (khoảng 5 MB). Với quy mô một trung tâm là đủ cho nhiều năm; nếu đầy, hệ thống báo lỗi và hoàn tác thao tác vừa rồi chứ không làm hỏng dữ liệu cũ.

## Cấu trúc
- `src/lib/rules.js` – toàn bộ luật nghiệp vụ và phân quyền (không phụ thuộc React); `seed.js` dữ liệu demo; `tests.js` ca kiểm thử (chạy bằng `npm test`)
- `src/store.jsx` – context giữ CSDL (lưu localStorage), người dùng, toast, hộp thoại, nhắc sao lưu; `src/lib/backup.js` (sao lưu tự động), `src/lib/xlsx.js` (đọc/ghi Excel), `src/lib/lockout.js` (khóa đăng nhập)
- `src/ui.jsx` – thành phần giao diện dùng chung (Tailwind)
- `src/forms.jsx` – các hộp thoại nghiệp vụ; `src/pages/` – các trang

## Giả định cần giảng viên xác nhận (sửa trong `CFG` ở `src/lib/rules.js`)
Sĩ số 10–20; đóng ≥ 50% học phí mới xác nhận chỗ; bảo lưu khi đã học ≤ 50% số buổi, hạn 3 tháng; chuyển lớp chỉ giữa các khóa cùng cấp độ (lệch phí: đắt hơn đóng thêm, rẻ hơn cộng số dư); tiền giữ lại khi rời lớp giữa chừng = đã đóng − giá trị buổi đã học; giữ chỗ 7 ngày; sửa điểm danh cũ >7 ngày chỉ quản lý; học bù tối đa 2 buổi/đăng ký ở lớp khác cùng khóa; chỉ Quản lý đào tạo được duyệt.

## Giao diện
Giao diện theo mẫu Figma "English Learning Center Website": nền kem, chữ Manrope đậm, xanh navy `#102A43`, san hô `#FF654F`, vàng nghệ `#F7B731`, xanh ngọc `#4FB3A8`, nút bo tròn dạng viên thuốc, thẻ bo góc lớn. Bảng màu và phông nằm trong `src/index.css` (khối `@theme`; các thang màu blue/indigo/slate của Tailwind được gán lại sang bảng màu này nên đổi một chỗ là cả ứng dụng đổi theo). Phông Manrope và bộ biểu tượng Phosphor (kiểu duotone bo tròn, trong `src/icons.jsx`) được đóng gói sẵn trong ứng dụng (không cần internet). Đổi slogan ở `SLOGAN` trong `src/pages/public.jsx`.
