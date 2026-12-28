# Nhóm 11 khung và Supabase

Mỗi người một khung, một bộ tiến độ riêng. Không có đăng nhập, không gửi mail. Chưa nối Supabase thì các khung chỉ nằm trên từng máy; nối rồi thì cả nhóm thấy bảng chung và đổi máy không mất tiến độ.

## Bật Supabase

1. Mở https://supabase.com/dashboard → **New project**. Tên `nihongo-app`, vùng **Southeast Asia (Singapore)**. Bấm **Generate a password** và cất mật khẩu vào nơi an toàn, app không cần mật khẩu này.
2. **SQL Editor → New query**: dán toàn bộ [`supabase/schema.sql`](../supabase/schema.sql), bấm **Run**.
3. Trong SQL Editor, chạy riêng dòng `select private.new_link();`. Kết quả là **link nhóm**. Link chỉ hiện một lần, hãy chép ngay.
4. Bấm **Connect** (hoặc **Settings → API Keys**), lấy **Project URL** và **Publishable key**. Chép `.env.example` thành `.env`, điền hai giá trị đó.
5. `npm run site`, commit `site/`, đẩy lên bằng GitHub Desktop.
6. Gửi link nhóm cho 11 người qua kênh nội bộ. Mỗi người mở link, chọn một khung, điền tên và trình độ.

Trên iPhone, app cài ở màn hình chính không dùng chung dữ liệu với Safari: mở app, vào **Nhóm**, dán link vào ô **Link nhóm**.

## Mỗi tiếng một bảng

Một người vẫn chỉ có một khung và một link nhóm, nhưng app có hai bảng tách rời: bảng tiếng Nhật tính trình độ N5–N1 và ngày học tiếng Nhật, bảng tiếng Trung tính số bài HSK đã xong và ngày học tiếng Trung. Để trống khung thì xóa cả hai phần.

Database tạo trước ngày 28/12/2026 cần dán lại toàn bộ [`supabase/schema.sql`](../supabase/schema.sql) và bấm **Run** một lần, không phải tạo link mới. Chưa chạy thì app vẫn học và lưu bình thường, chỉ là bảng tiếng Trung chưa thấy số liệu của người khác, và người chỉ học tiếng Trung chưa nhận khung được.

## Ai xem được gì

| Ai | Xem được |
| --- | --- |
| Người lạ mở web | Không thấy ai trong nhóm: chưa có link nhóm thì database từ chối mọi lệnh |
| Người có link nhóm | Tên, trình độ hoặc số bài, ngày học của cả nhóm. Mở được khung của người khác nếu bấm "Mình là …", vì không có mật khẩu |
| Người quản lý dự án Supabase | Toàn bộ dữ liệu |

Vì vậy **link nhóm là chìa khóa**: đừng đăng công khai, đừng đưa vào kho mã. Nên bật xác minh 2 bước cho tài khoản Supabase.

## Việc thường gặp

- **Lộ link, hoặc có người nghỉ việc:** chạy lại `select private.new_link();`. Link cũ hết dùng ngay, dữ liệu giữ nguyên. Gửi link mới, mỗi máy mở lại một lần.
- **Nhường khung cho người mới:** mở khung đó → **Để trống khung này…**. Tiến độ của người cũ bị xóa hẳn, nên tải file sao lưu trước nếu cần.
- **Supabase tạm dừng:** gói miễn phí dừng dự án sau 1 tuần không ai dùng. Việc học trên máy không ảnh hưởng. Mở lại trong trang quản trị, app tự lưu tiếp.
- **Security Advisor** nhắc các hàm `team_…` gọi được không cần đăng nhập: đúng chủ ý, vì hàm nào cũng kiểm tra mã nhóm trước.

Sửa `supabase/schema.sql` thì chạy `npm run test:db` trước khi dán lên: bài thử đóng vai người lạ gọi thẳng vào một Postgres chạy trên máy.
