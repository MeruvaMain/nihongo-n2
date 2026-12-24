# Bật đăng nhập và database (Supabase)

Phần tài khoản đã viết xong nhưng **đang tắt** cho tới khi app được nối với một dự án Supabase của bạn. Tắt thì app chạy như cũ, không hiện nút nào và không gửi gì đi.

## Hai điều cần biết trước

- **Mail:** dịch vụ mail có sẵn của Supabase chỉ gửi cho thành viên dự án, 2 mail mỗi giờ. Muốn gửi cho khách thì phải nối một dịch vụ gửi mail (bước 4).
- **Gói miễn phí tạm dừng dự án sau 1 tuần không có hoạt động.** Lúc đó đăng nhập và lưu tiến độ ngừng chạy, việc học trên máy không bị ảnh hưởng. Mở lại trong trang quản trị Supabase. Có khách dùng đều thì không gặp.

## 1. Tạo dự án

1. Mở https://supabase.com/dashboard, đăng nhập, bấm **New project**.
2. Đặt tên, ví dụ `nihongo-app`. Bấm **Generate a password** cho mật khẩu database và cất vào nơi an toàn. App không cần mật khẩu này.
3. Vùng: **Southeast Asia (Singapore)**, đúng như trang Quyền riêng tư trong app đã ghi. Chọn rồi thì không đổi được.

## 2. Tạo bảng và khóa dữ liệu

**SQL Editor → New query**, dán toàn bộ file [`supabase/schema.sql`](../supabase/schema.sql), bấm **Run**. Chạy lại nhiều lần cũng được.

Sau đó mở **Advisors → Security Advisor**: không được có cảnh báo nào về bảng `profiles` và `progress`.

## 3. Cài đặt đăng nhập

Trong **Authentication**:

1. **Sign In / Providers → Email**: bật **Confirm email**, độ dài mật khẩu tối thiểu **8**. Tắt các cách đăng nhập khác, kể cả **Allow anonymous sign-ins**.
2. **URL Configuration → Site URL**: `https://meruvamain.github.io/nihongo-n2/`

## 4. Nối dịch vụ gửi mail

Cần một dịch vụ có SMTP, ví dụ Brevo hoặc Resend. Brevo cho xác nhận một địa chỉ email làm người gửi; Resend cần có tên miền riêng.

1. Tạo tài khoản ở dịch vụ đó, xác nhận địa chỉ gửi, lấy thông tin SMTP (host, port, user, password).
2. **Authentication → Emails → SMTP Settings** → bật **Enable custom SMTP** → điền thông tin. Mật khẩu SMTP là bí mật, chỉ điền ở đây.
3. **Authentication → Emails → Templates**, thay hai mẫu sau (mẫu mặc định không dùng được với app):
   - **Confirm sign up**: tiêu đề `Xác nhận email`, nội dung là file [`supabase/mail-xac-nhan.html`](../supabase/mail-xac-nhan.html)
   - **Reset password**: tiêu đề `Đặt lại mật khẩu`, nội dung là file [`supabase/mail-dat-lai-mat-khau.html`](../supabase/mail-dat-lai-mat-khau.html)

## 5. Nối app với dự án

1. Bấm **Connect** ở trang dự án (hoặc **Settings → API Keys**), lấy **Project URL** và **Publishable key** (`sb_publishable_…`).
2. Chép file `.env.example` thành `.env` ở thư mục gốc, điền hai giá trị đó.
3. Chạy `npm run site`, commit `site/`, rồi đẩy lên bằng GitHub Desktop.

Hai giá trị này công khai, ai mở web cũng thấy được. Thứ bảo vệ dữ liệu là luật ở bước 2. Ngược lại, **`sb_secret_…`, `service_role` và mật khẩu database là bí mật thật**: mở được toàn bộ dữ liệu, app không cần, đừng đưa vào dự án hay gửi cho ai.

## 6. Bảo vệ tài khoản quản trị

Người vào được trang Supabase của bạn thì xem được dữ liệu khách hàng. Hãy bật xác minh 2 bước cho tài khoản Supabase và không chia sẻ quyền dự án.

## Dữ liệu được bảo vệ thế nào

| Rủi ro | Cách chặn |
| --- | --- |
| Người khác gọi thẳng vào database | Luật theo từng dòng trong `supabase/schema.sql`: mỗi người chỉ thấy dòng của mình, khách chưa đăng nhập không thấy bảng nào |
| Đăng ký bằng email của người khác | Chưa bấm link trong mail thì không đăng nhập được; database cũng tự kiểm tra lại |
| Lộ mật khẩu | Supabase giữ ở dạng mã hóa một chiều; app không lưu, không ghi ra đâu |
| Mã lạ lọt vào trang rồi gửi dữ liệu đi | CSP trong `vite.config.ts`: chỉ chạy mã của app, chỉ kết nối tới đúng dự án này |
| Cầm nhờ máy rồi xóa tài khoản | Phải vừa nhập mật khẩu trong 5 phút, database kiểm tra |
| Dùng chung máy | Đăng xuất thì xóa tiến độ khỏi máy; hai tài khoản không bị gộp lẫn |
| Khách muốn rút dữ liệu | Trang Tài khoản có tải dữ liệu và xóa tài khoản |

Sửa `supabase/schema.sql` thì chạy `npm run test:db` trước khi dán lên Supabase: bài thử đóng vai kẻ xấu gọi thẳng vào một Postgres chạy trên máy.
