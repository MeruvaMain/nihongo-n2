# Bật đăng nhập và database

Phần tài khoản đã viết xong nhưng **đang tắt** cho tới khi app được nối với một dự án Firebase của bạn. Tắt thì app chạy như cũ, không hiện nút nào và không gửi gì đi.

Dùng gói **Spark (miễn phí)**, không cần thẻ. Đừng nâng lên gói Blaze: ở gói Spark, có bị phá thì dịch vụ tạm dừng chứ không phát sinh tiền.

## 1. Tạo dự án

1. Mở https://console.firebase.google.com và đăng nhập Google.
2. **Create a project** → đặt tên, ví dụ `nihongo-app` → tắt Google Analytics → **Create**.
3. **Project settings → General → Public-facing name**: đặt `Nihongo N3 → N1`. Tên này hiện trong mail gửi khách.

## 2. Bật đăng nhập bằng email

1. **Authentication → Get started → Sign-in method → Email/Password** → bật dòng đầu (không bật "Email link") → **Save**.
2. **Authentication → Settings → Password policy**: chọn **Require enforcement**, độ dài tối thiểu **8**.
3. **Authentication → Settings → User actions**: để bật **Email enumeration protection** (chống dò xem email nào đã đăng ký).
4. **Authentication → Templates**: chọn ngôn ngữ tiếng Việt nếu muốn sửa lời mail.

## 3. Tạo database

1. **Firestore Database → Create database** → vị trí **asia-southeast1 (Singapore)** → **Start in production mode**.
2. Mở thẻ **Rules**, xóa hết chữ đang có, dán toàn bộ nội dung file [`firestore.rules`](../firestore.rules) → **Publish**.

Bước 2 là bước khóa dữ liệu. **Không bao giờ chọn "test mode"**: chế độ đó cho mọi người đọc cả database.

## 4. Nối app với dự án

1. **Project settings → General → Your apps → `</>` (Web)** → đặt tên → **Register app**, không cần bật Hosting.
2. Chép file `.env.example` thành `.env` ở thư mục gốc, điền `apiKey` và `projectId` trong đoạn vừa hiện.
3. Chạy `npm run site`, commit `site/`, rồi đẩy lên bằng GitHub Desktop.

`apiKey` này là mã nhận diện dự án, ai mở web cũng thấy được, đó là cách Firebase hoạt động. Thứ bảo vệ dữ liệu là luật ở bước 3. Ngược lại, **"service account" / "private key" là bí mật thật**: app không cần, đừng tạo và đừng đưa vào dự án.

## 5. Bảo vệ tài khoản quản trị

Người vào được trang Firebase của bạn thì xem được dữ liệu khách hàng. Hãy bật xác minh 2 bước cho tài khoản Google đó và không chia sẻ quyền dự án.

## Dữ liệu được bảo vệ thế nào

| Rủi ro | Cách chặn |
| --- | --- |
| Người khác gọi thẳng vào database | `firestore.rules`: mỗi người chỉ mở được ngăn của mình, không ai liệt kê được danh sách khách hàng |
| Đăng ký bằng email của người khác | Chưa bấm link trong mail thì database không cho đọc, ghi gì |
| Lộ mật khẩu | Firebase giữ ở dạng mã hóa một chiều; app không lưu, không ghi ra đâu |
| Mã lạ lọt vào trang rồi gửi dữ liệu đi | CSP trong `vite.config.ts`: chỉ chạy mã của app, chỉ kết nối tới Firebase |
| Dùng chung máy | Đăng xuất thì xóa tiến độ khỏi máy; hai tài khoản không bị gộp lẫn |
| Khách muốn rút dữ liệu | Trang Tài khoản có tải dữ liệu và xóa tài khoản |

Sửa `firestore.rules` thì chạy `npm run test:rules` (cần Java 21 trở lên) trước khi dán lên Firebase: bài thử đóng vai kẻ xấu gọi thẳng vào database.

## Giới hạn gói miễn phí

Firebase giới hạn số mail và số lượt đọc, ghi mỗi ngày; xem con số hiện hành ở https://firebase.google.com/pricing. Vượt mức thì phần lưu tạm dừng tới hôm sau, việc học trên máy không bị ảnh hưởng.
