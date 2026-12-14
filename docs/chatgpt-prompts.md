# Lấy dữ liệu từ ChatGPT / Gemini đưa vào app

## Quy trình (5 bước)

1. Mở ChatGPT (hoặc Gemini). Dán **Prompt 0** một lần ở đầu cuộc trò chuyện.
2. Dán prompt loại dữ liệu cần lấy (từ vựng / Kanji / ngữ pháp) và sửa phần trong `<< >>`.
3. Bấm nút **Copy** ở khung code ChatGPT trả về, rồi dán vào một file mới trong thư mục `nihongo-n2/data/inbox/`, đặt tên theo bảng:

   | Loại | Tên file (ví dụ) |
   |---|---|
   | Từ vựng | `vocab-n2-tuan5.csv` |
   | Kanji | `kanji-n2-tuan5.csv` |
   | Ngữ pháp | `grammar-n2-tuan5.yaml` |

   Tên **bắt buộc** bắt đầu bằng `vocab-` / `kanji-` / `grammar-` + cấp `n3` / `n2` / `n1`. Lưu file dạng **UTF-8** (Notepad: *Save as → Encoding: UTF-8*).
4. Chạy trong terminal (thư mục `nihongo-n2`):

   ```powershell
   npm run import
   ```

   ```powershell
   npm run data
   ```

   `import` tự đánh lại id, bỏ mục đã có, đánh dấu “bản nháp chưa duyệt”. `data` báo lỗi định dạng nếu có.
5. Có lỗi thì copy dòng lỗi gửi lại cho ChatGPT: *“Sửa lỗi này và trả lại toàn bộ file”* — hoặc gửi cho Claude sửa.

> Hoặc đơn giản hơn: dán thẳng kết quả của ChatGPT vào khung chat với Claude và nói “nhập cái này vào app”.

**Lưu ý chất lượng:** ChatGPT hay sai âm Hán Việt, sai furigana và đặt từ sai cấp. Mọi mục nhập vào đều mang nhãn *Nháp* trong app; trong Cài đặt bật “Hiện nội dung nháp” để học. Thấy sai thì sửa trực tiếp file trong `data/curated/`. Đừng yêu cầu ChatGPT chép bài từ sách (Shinkanzen, Mimikara, đề thi thật) — chỉ để nó tự soạn.

**Tránh trùng:** mỗi lần xin ChatGPT, nói rõ chủ đề khác nhau (Prompt 1 có chỗ ghi). Từ trùng sẽ tự bị bỏ khi `import`.

---

## Prompt 0 — dán một lần đầu cuộc trò chuyện

```text
Bạn là giáo viên tiếng Nhật người Việt, soạn dữ liệu học JLPT cho một ứng dụng flashcard.
Quy tắc chung cho MỌI câu trả lời sau:
- Chỉ trả về đúng MỘT khung code (```), không giải thích gì thêm trước hay sau.
- Tự soạn ví dụ mới; KHÔNG chép câu từ sách giáo trình hay đề thi thật.
- Furigana viết dạng 漢字[かな] ngay sau MỖI cụm Kanji, ví dụ: 会議[かいぎ]に出[で]る。 Không ghi furigana cho kana.
- Nghĩa tiếng Việt tự nhiên, ngắn gọn. Âm Hán Việt viết IN HOA, mỗi chữ cách nhau một dấu cách (ví dụ: KINH TẾ).
- Chỉ dùng từ/mẫu thật sự thuộc cấp độ được yêu cầu (theo các danh sách JLPT phổ biến).
- Kiểm tra lại cách đọc và âm Hán Việt trước khi trả lời.
Trả lời "OK" nếu đã hiểu.
```

## Prompt 1 — Từ vựng (CSV)

```text
Soạn << 60 >> từ vựng JLPT << N2 >>, chủ đề: << kinh tế, công ty, xã hội >>.
Không lặp các từ sau (nếu có): << dán danh sách từ đã có, hoặc để trống >>.
Gán tất cả week = << 5 >>.

Trả về CSV, dòng đầu đúng y như sau:
id,word,reading,pos,meaningVi,meaningEn,hanViet,exampleJa,exampleVi,topics,week,reviewed

Quy tắc cột:
- id: để trống
- word: cách viết thông dụng (Kanji nếu thường viết Kanji)
- reading: hiragana (katakana nếu là từ ngoại lai)
- pos: n, vs, v1, v5k, v5s, v5r, v5u, v5g, v5m, v5b, v5t, adj-i, adj-na, adv, conj, exp; nhiều loại nối bằng ; (ví dụ n;vs)
- meaningVi, meaningEn: nhiều nghĩa nối bằng ;  (ví dụ "tăng; nâng lên")
- hanViet: âm Hán Việt IN HOA; để trống nếu từ không có Kanji
- exampleJa: 1 câu ví dụ tự nhiên cỡ N2, có furigana dạng 漢字[かな]
- exampleVi: dịch câu ví dụ
- topics: chủ đề bằng tiếng Việt, ví dụ: kinh tế
- reviewed: false
- Bọc trong dấu ngoặc kép "..." mọi ô có dấu phẩy.
```

## Prompt 2 — Kanji (CSV)

```text
Soạn << 25 >> chữ Kanji JLPT << N2 >> (ưu tiên chữ xuất hiện trong từ vựng vừa soạn).
Không lặp các chữ: << dán các chữ đã có, ví dụ 関係経験 >>.
Gán tất cả week = << 5 >>.

Trả về CSV, dòng đầu đúng y như sau:
id,char,on,kun,hanViet,strokes,meaningVi,week,reviewed

Quy tắc cột:
- id: để trống
- on: âm On bằng KATAKANA, nhiều âm nối bằng ;  (ví dụ: カン;ケン)
- kun: âm Kun bằng hiragana, phần okurigana đặt trong ngoặc, nối bằng ; (ví dụ: うご(く);うご(かす)); để trống nếu không có
- hanViet: âm Hán Việt IN HOA
- strokes: số nét (số nguyên)
- meaningVi: nghĩa tiếng Việt, đặt trong "..."
- reviewed: false
```

## Prompt 3 — Ngữ pháp (YAML)

```text
Soạn << 8 >> mẫu ngữ pháp JLPT << N2 >>.
Không lặp các mẫu: << dán danh sách mẫu đã có >>.
Gán tất cả week = << 5 >>.

Trả về MỘT mảng YAML, mỗi mẫu theo đúng khuôn sau (giữ nguyên tên khóa):

- id: tam-1
  pattern: 〜にもかかわらず
  level: N2
  connection:
    - V・Aい 普通形 + にもかかわらず
    - Naである / Nである + にもかかわらず
  meaningVi: "Mặc dù…, bất chấp…"
  nuance: "Văn viết, trang trọng; vế sau là kết quả trái với dự đoán. Khác のに ở chỗ không mang cảm xúc bất mãn."
  confusedWith: [tam-2]
  examples:
    - ja: 雨[あめ]にもかかわらず、多[おお]くの人[ひと]が集[あつ]まった。
      vi: Mặc dù trời mưa, rất nhiều người đã tụ tập.
    - ja: …
      vi: …
    - ja: …
      vi: …
  week: 5
  source: ai-draft
  reviewed: false

Quy tắc:
- id dạng tam-1, tam-2, … (sẽ được đánh lại khi nhập)
- confusedWith: id (tam-x) của mẫu DỄ NHẦM trong cùng danh sách; ít nhất 1
- examples: đúng 3 câu, có furigana dạng 漢字[かな]
- Mọi giá trị chữ có dấu hai chấm (:) phải đặt trong "..."
```

## Prompt 4 — Bài đọc + câu hỏi (gửi Claude nhập giúp)

Bài đọc và câu hỏi có nhiều liên kết (glossary, id câu hỏi), nên nhập bằng tay dễ lỗi. Lấy từ ChatGPT rồi **dán vào chat cho Claude** để Claude chuyển thành file.

```text
Viết 1 bài đọc JLPT << N2 >> dạng << đoạn văn ngắn 200–250 chữ / đoạn trung bình 450 chữ / bảng thông tin >>,
chủ đề << làm việc từ xa >>. Văn phong giống đề thi nhưng hoàn toàn tự soạn.
Có furigana dạng 漢字[かな] cho mọi Kanji.
Sau bài, cho:
1) 6 từ khó: từ | cách đọc | nghĩa tiếng Việt
2) 3 câu hỏi trắc nghiệm tiếng Nhật, mỗi câu 4 lựa chọn, ghi đáp án đúng và giải thích ngắn bằng tiếng Việt.
```

## Prompt 5 — Dịch kho từ vựng sang tiếng Việt (quan trọng nhất)

App đã có sẵn **kho ~6.300 từ + 1.600 Kanji N3–N1** (từ danh sách JLPT của tanos.co.uk và KANJIDIC), nhưng nghĩa đang là **tiếng Anh**. Dịch dần theo tuần học:

1. Mở file `data/curated/vocab-vi/bulk-n3.csv` (hoặc `bulk-n2.csv`, `bulk-n1.csv`) bằng Notepad/VS Code. Từ được xếp theo tuần (cột `week`), từ thông dụng lên trước.
2. Copy **dòng tiêu đề + khoảng 80 dòng** của tuần sắp học, dán vào ChatGPT sau prompt dưới đây.
3. Lưu kết quả thành `data/inbox/vocab-n3-dich-tuan2.csv` (đúng cấp), rồi `npm run import` → `npm run data`. Script tự điền nghĩa Việt + ví dụ vào đúng từ trong kho (báo “dịch N mục trong kho”).

```text
Dưới đây là CSV từ vựng JLPT. Với MỖI dòng:
- Điền cột meaningVi: nghĩa tiếng Việt ngắn gọn, nhiều nghĩa nối bằng ;  (dựa vào meaningEn nhưng dịch tự nhiên, đúng nghĩa trong tiếng Nhật)
- Kiểm tra cột hanViet (âm Hán Việt IN HOA); sửa nếu sai
- Điền exampleJa: 1 câu ví dụ tự soạn, furigana dạng 漢字[かな]; exampleVi: dịch câu ví dụ
- Giữ nguyên các cột khác. Bọc "..." ô có dấu phẩy.
Trả về toàn bộ CSV (cả dòng tiêu đề) trong MỘT khung code.

<< dán CSV vào đây >>
```

Với Kanji (`data/curated/kanji-vi/bulk-n*.csv`): dùng prompt tương tự, chỉ yêu cầu dịch cột `meaningVi` sang tiếng Việt; lưu thành `data/inbox/kanji-n2-dich.csv`.

> Trong app, mục chưa dịch hiện nghĩa tiếng Anh. Bấm **“✓ Đã biết – bỏ qua”** trên thẻ mới để bỏ những từ đã thuộc (hẹn ôn lại sau 4 tháng, không tính vào số từ mới mỗi ngày).
