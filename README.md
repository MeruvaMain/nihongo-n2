# Nihongo N5 → N1

PWA cá nhân theo lộ trình 51 tuần: N2 (thi 04/07/2027) rồi N1 (thi 05/12/2027). Mặc định học 15 phút/ngày, đổi được sang 30 hoặc 60 phút; nội dung đi theo trình độ thật chứ không theo lịch. Chạy trên điện thoại và máy tính, học offline, tiến độ chỉ nằm trên máy (IndexedDB).

## Chạy thử

```bash
npm install
npm run dev        # build dữ liệu + validate + mở http://localhost:5173
npm test           # unit test: lập lịch phiên học, FSRS, chuỗi ngày, validate dữ liệu
npm run build      # dữ liệu + kiểm tra kiểu + bản PWA trong dist/
npm run fetch      # (tùy chọn) tải JMdict/KANJIDIC2 + hình nét KanjiVG vào data/raw, app/public/kanjivg
npm run icons      # (Windows) sinh lại icon PWA
```

## Đã có (v0.1 MVP + một phần v0.2)

| Module | Tính năng |
|---|---|
| M1 Hôm nay | Ba nhịp học Nhẹ 15′ / Vừa 30′ / Đủ 60′ (Cài đặt), phiên tự sinh theo thứ (F-01–03); nghỉ từ 3 ngày thì phiên quay lại chỉ 5 phút, tối đa 15 thẻ; tồn nhiều thẻ thì tạm ngưng mục mới; đồng hồ mỗi khối, bỏ qua/+5 phút, "ngày mệt" (F-04), nhật ký phiên (F-05), nhắc đăng ký khi tới hạn (F-06; đếm ngược ở trang Tiến độ) |
| M2 Từ vựng & Kanji | FSRS (ts-fsrs) 4 nút Quên/Khó/Được/Dễ (F-10), hạn mức mới/ngày + trần ôn (F-11), 4 kiểu thẻ nhận diện/nhớ lại/đọc Kanji trong từ ghép/nghe (F-12), furigana bật/tắt, Hán Việt, ví dụ, phát âm (F-13), trang Kanji (F-14), tra cứu Kanji/kana/romaji/Hán Việt/nghĩa Việt, cả dạng đã chia và từ N5–N4 ngoài gói học (F-15, `dict-lite.json`; nghĩa Việt ở `data/curated/vi/basic-vocab-*.txt`) |
| M3 Ngữ pháp | Thẻ mẫu đủ cấu trúc, cách nối, sắc thái, mẫu dễ nhầm, 3 ví dụ (F-20), bài tập chọn ngữ pháp + sắp xếp ★ (F-21), ôn FSRS (F-22) |
| M4 Đọc hiểu | Bài đọc hẹn giờ, "đoán trước, tra sau" (F-31, F-32), giải thích đáp án, một chạm thêm từ vào lịch ôn (F-33) |
| M5 Nghe | Bài hội thoại soạn sẵn theo 5 dạng đề (課題理解, ポイント理解, 概要理解, 発話表現, 即時応答; N2 thêm 統合理解), đọc bằng Web Speech API với giọng nam/nữ, lời thoại hiện sau khi trả lời; nghe câu ví dụ 0.8x/1x (F-40, F-42) |
| M6 Thi thử | Đề rút gọn theo cấu trúc JLPT (câu hỏi có `set: mock-…`), bấm giờ, quy đổi điểm 60/phần, so với điểm đỗ; câu trong đề không xuất hiện ở phần luyện tập |
| Luyện đề | Luyện riêng từng dạng câu JLPT theo cấp độ (漢字読み, 表記, 語形成, 文脈規定, 言い換え, 用法, 文法 3 dạng, 6 dạng đọc, 6 dạng nghe), 10 câu/lượt, ưu tiên câu từng sai; không dùng câu của đề thi thử |
| M7 Sổ lỗi sai | Câu sai tự vào sổ, theo kỹ năng, có ghi chú (F-60); khối ôn lỗi sai cho tuần 26, 28 (F-61) |
| M8 Tiến độ | Bảng tuần 8 mục tự đo + đánh dấu tay (F-70), 5 cột mốc (F-71), nhật ký TikTok + giới hạn 28 ngày (F-72), chuỗi ngày "không bỏ quá 2 ngày" (F-73), thống kê (F-74) |
| M9 Dữ liệu | Xuất/nhập JSON + nhắc sao lưu mỗi tuần (F-80), cập nhật gói dữ liệu giữ lịch sử nhờ khớp id (F-81), nhãn "nháp" + bật/tắt học nháp (F-82) |

Nội dung soạn sẵn: N3 – 110 mẫu ngữ pháp, 98 câu từ vựng dạng đề, 15 câu ngữ pháp đoạn văn, 22 bài đọc, 29 bài nghe, 2 đề thi thử; N2 – 120 mẫu ngữ pháp, 115 câu từ vựng dạng đề (có 語形成), 15 câu ngữ pháp đoạn văn, 30 bài đọc, 35 bài nghe, 2 đề thi thử.

Chưa làm: N1 mới có một đề thi thử đầy đủ (N3, N2 mỗi cấp hai đề).

## Hình minh họa và hoạt ảnh

- `app/src/lib/pictures.ts`: hình cho từ vựng (emoji của máy) và kiểu chuyển động. Từ không có hình hợp nghĩa thì để trống.
- `app/src/lib/grammar-scenes.ts` + `app/src/grammar-scene.tsx`: sơ đồ SVG tự vẽ cho mẫu ngữ pháp.
- `app/src/visuals.tsx`: Kanji tự viết nét (KanjiVG), cảnh trang Hôm nay, Daruma.
- `scripts/scenes/`: bộ dựng cảnh 3D tự viết, không dùng thư viện ngoài: `engine.js` hình khối, `kit.js` nhà phố và bảng hiệu, `places.js` + `streets.js` các cảnh, `pt.js` dò tia bằng WebGPU (nắng, đèn, phản chiếu, ánh sáng dội). `node scripts/scenes/render.mjs [tên…]` dựng lại ảnh ngày, đêm và bản đồ độ sâu vào `app/public/scenes/`; thêm `--draft` để xem nháp.
- `app/src/scene.tsx` hiện cảnh có chiều sâu, nước, gió và cánh hoa; `app/src/lib/landmarks.ts`: 17 nơi ở Nhật (7 con đường, 10 danh thắng), mỗi nơi kèm một câu tiếng Nhật và tông màu của app. Mặc định mỗi ngày một nơi; đổi ở trang `#/places`.
- `app/src/lib/course.ts`: chia từ, Kanji, ngữ pháp và câu hỏi của từng cấp thành các bài nối tiếp (N5, N4 theo danh sách 50 bài có sẵn); `app/src/modules/lesson.tsx`: trang Học và màn chạy bài.
- Tắt trong Cài đặt: "Hình minh họa", "Hoạt ảnh". App cũng theo chế độ giảm chuyển động của máy.

## Bố cục theo loại máy

- Điện thoại (dưới 720px): một cột, thanh nút ở dưới.
- iPad dọc (720–999px): thanh nút dọc bên trái, các khối độc lập chia 2–3 cột.
- iPad ngang, laptop (từ 1000px): hai khung – danh sách | chi tiết, bài nghe/đọc | câu hỏi, mặt trước | mặt sau thẻ. Từ 1280px menu có chữ, có chuột thì hiện phím tắt.
- Chia khung danh sách | chi tiết nằm ở `Split` trong `app/src/App.tsx`; phần còn lại chỉ dùng CSS nên xoay máy không mất bài đang làm. Mốc 1000px phải khớp giữa `useWide()` và `styles.css`.

## Bài nghe

- `app/src/listening.tsx`: sân khấu SVG tự vẽ, nhân vật cử động theo giọng đọc, lời thoại dạng tin nhắn sau khi trả lời.
- `app/src/lib/listen-places.ts`: bối cảnh của từng bài, gán bằng tay. Thêm bài nghe mới thì thêm vào bảng này (có test nhắc). Không vẽ thứ gợi ý đáp án.
- `app/src/lib/chime.ts`: tiếng mở đầu tự tạo bằng Web Audio, tắt được trong Cài đặt.

## Tiện ích

- **Hoàn tác** thẻ vừa chấm (nút trên thanh tiến độ, phím `z`): trả lại thẻ, lượt ôn, thống kê và sổ lỗi (`undo` trong `app/src/lib/progress.ts`).
- **Tra cả câu**: `app/src/lib/segment.ts` tách câu bằng từ điển + `Intl.Segmenter`. Mẩu hiragana ngắn dễ nhầm thì bỏ qua.
- **Từ đã lưu (☆)**: `app/src/lib/saved.ts`, nằm trong bảng `settings` nên đi cùng file sao lưu; không vào lịch ôn.
- **Nghe rảnh tay**: `app/src/modules/listen.tsx`. Giọng đọc của trình duyệt dừng khi khóa màn hình.
- **Điểm yếu** (`#/weak`): dạng câu đúng dưới 80% (từ 5 câu trở lên) và mục bị quên từ 3 lần trong 60 ngày. Tính ở `app/src/lib/weak.ts`, số liệu theo dạng nằm trong `sessions.formats`. Luyện ở đây không đổi lịch ôn.
- **Viết Kanji** (`#/write`): so từng nét với nét mẫu KanjiVG (`app/src/lib/stroke-match.ts`), báo ngược chiều và sai thứ tự; sai hai lần thì hiện nét mẫu.
- **Chia động từ, kính ngữ** (`#/verbs`): `app/src/lib/conjugate.ts`, sinh câu từ bảng động từ soạn tay. Dạng cũng được coi là đúng thì không đưa ra làm phương án sai.
- **Nhắc học**: `app/src/lib/reminder.ts` tạo sự kiện lặp trong lịch của người học (file .ics hoặc Google Calendar). App không gửi thông báo.
- **Lối tắt và Chia sẻ** (Android, khi đã cài app): khai báo trong `vite.config.ts`.

## Nhóm 11 khung

- Trang `#/team`: 11 khung, trình độ N5–N1 và chuyên cần 7 ngày qua. Không có đăng nhập.
- Mỗi khung một database riêng trong trình duyệt (`lib/member.ts`); bài học dùng chung ở database gốc `nihongo-n2`.
- Lưu lên Supabase khi có `.env` và máy đã mở link nhóm. Cách bật và ai xem được gì: [docs/nhom.md](docs/nhom.md).
- Tiến độ lưu trên máy trước, tự đưa lên sau mỗi phần học; hai máy cùng một khung thì được gộp (`lib/sync-merge.ts`).
- Bảng, hàm và luật khóa ở `supabase/schema.sql`, thử bằng `npm run test:db` (Postgres ngay trong máy, không cần mạng).

## Dữ liệu

```
data/curated/   nguồn gốc chuẩn (tự biên soạn)  → scripts/build-*  → data/build/*.json → app/public/data/
data/raw/       nguồn mở tải về (không commit)
data/schema/    JSON Schema cho từng loại dữ liệu
curriculum/plan.yaml   lộ trình 51 tuần (id nội dung do npm run sync-plan điền)
```

- Gói tuần 1 (N3): 70 từ, 30 Kanji, 15 mẫu ngữ pháp, 1 bài đọc kiểm tra trình độ, 17 câu bài tập ngữ pháp, 10 câu kiểm tra tuần.
- **Dữ liệu N4–N1 do AI soạn, đã soát tự động và đọc mẫu, chưa có giáo viên duyệt.** Mục mới thêm nên để `reviewed: false` cho tới khi soát; app không đưa mục nháp vào bài học trừ khi bật trong Cài đặt.
- `npm run validate` kiểm tra schema, id trùng, tham chiếu id, ngữ pháp ≥ 3 ví dụ, câu hỏi có đúng 1 đáp án + giải thích, mọi mục có `source`.
- Kho mở rộng (ngoài giáo trình, không tăng bài mỗi ngày): `data/curated/extra/` gồm tình huống đời sống (`life/`), bộ từ (`lists/`), nhóm từ, Kanji, mẫu ngữ pháp dễ nhầm, từ đồng âm, từ nhiều nghĩa. `scripts/build-extra.ts` gộp thành `data/build/extra.json`; `npx tsx scripts/check-extra.ts` đối chiếu cách đọc từng từ và furigana từng câu với JMdict và KANJIDIC2, phải ra 0 lỗi (thêm `--all` để xem những chỗ cần soát bằng mắt). Giao diện: `app/src/modules/extra.tsx`.
- Thêm tuần mới: thêm dòng vào `data/curated/vocab-vi/weekNN.csv`, `kanji-vi/weekNN.csv`, file YAML ngữ pháp/câu hỏi, Markdown bài đọc, rồi liệt kê id trong `curriculum/plan.yaml`.

### Giáo trình N5, N4 (50 bài)

- Bài 1–25 là N5, 26–50 là N4. **Chỉ trình tự ngữ pháp** đi theo Minna no Nihongo Sơ cấp I, II để người học đối chiếu được; câu, hội thoại, danh sách từ, bài đọc, bài nghe và câu hỏi đều tự soạn, không chép từ sách.
- Mỗi bài một file `data/curated/basic/NN.txt`: từ (`W`), mẫu ngữ pháp (`G`), câu hỏi theo dạng đề (`Q O K V C P`), bài đọc (`R`), bài nghe (`L`). Cách ghi xem đầu file `scripts/basic-source.ts`. `ids.csv` giữ id cố định của từng mục, script tự nối thêm; không sửa tay để khỏi mất tiến độ của người học.
- `npx tsx scripts/check-basic.ts [từ bài] [đến bài]` đối chiếu cách đọc với JMdict, furigana, chữ chưa học và đáp án; phải ra 0 lỗi. Thêm `--miss` để xem chữ và từ của cấp còn thiếu.
- Trang từng bài `#/lesson/n5-3`, bảng chữ cái `#/kana` (`app/src/lib/kana.ts`). Kính ngữ N4 soạn trước đó (mục không có `unit`) vẫn học cùng N3 nên bài N3–N1 không đổi.
- Thêm chữ mới vào bài thì chạy `npm run fetch -- --kanjivg` để lấy nét (chỉ tải chữ còn thiếu). Chữ chưa có file nét thì app hiện chữ in và ẩn phần luyện viết.
- **Nội dung do AI soạn, đã soát tự động, chưa có giáo viên duyệt.**

### Mục tiếng Trung (`#/zh`)

- Hai tiếng tách hẳn trong một app: mở lên thì chọn tiếng (`app/src/choose.tsx`, `app/src/lib/lang.ts`), vào rồi chỉ thấy tiếng đó, đổi tiếng trong Cài đặt. Thẻ, cài đặt, sao lưu và bảng nhóm đều tính riêng từng tiếng.
- Bài học tự soạn ở `data/curated/zh/` (20 bài, 259 từ, mức HSK 1 bản cũ). `scripts/build-zh.ts` đối chiếu phiên âm từng chữ với CC-CEDICT, kiểm luật biến thanh của 一 và 不, rồi ghi `app/public/data/zh/`.
- Cần hai nguồn trong `data/raw/zh/`: `cedict/cedict.txt` (CC-CEDICT, tải ở mdbg.net) và `hanzi/package/` (giải nén gói npm `hanzi-writer-data` 2.0.1).
- Giao diện ở `app/src/zh/`, tải riêng khi mở. Tiến độ nằm ở database `<database của khung>-zh`; khi lưu lên Supabase thì đi chung một gói với tiếng Nhật, trong khóa `zh`.
- **Nội dung do AI soạn, đã soát tự động, chưa có giáo viên duyệt.**

## Cách làm việc với Git

- `main` luôn chạy được; tính năng trên `feat/<tên>`, dữ liệu trên `data/<tuần>`.
- Commit dữ liệu tách khỏi commit mã: `data(vocab): thêm 70 từ N3 tuần 1`, `feat(srs): thêm thẻ nghe`.
- Gói dữ liệu ổn định gắn tag `data-YYYY.MM.DD`. Mỗi phiên bản app là một Milestone, mỗi mã F-xx là một issue.
- CI (`.github/workflows/ci.yml`) chạy validate + test; deploy GitHub Pages bằng `deploy.yml`.

## Giấy phép

Mã nguồn: MIT (`LICENSE`). Dữ liệu trong `data/`: CC BY-SA 4.0 (`data/LICENSE`). Nguồn dữ liệu mở: xem `ATTRIBUTION.md`.
