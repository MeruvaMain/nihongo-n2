# Ghi nguồn dữ liệu

| Dữ liệu | Nguồn | Giấy phép | Dùng cho |
|---|---|---|---|
| Từ vựng (cách đọc, từ loại, nghĩa tiếng Anh) | JMdict – Electronic Dictionary Research and Development Group (EDRDG), bản JSON [jmdict-simplified](https://github.com/scriptin/jmdict-simplified) | CC BY-SA 4.0 ([điều khoản EDRDG](https://www.edrdg.org/edrdg/licence.html)) | id từ, cách đọc, nghĩa tham chiếu |
| Thông tin Kanji | KANJIDIC2 – EDRDG, qua jmdict-simplified | CC BY-SA 4.0 | âm On/Kun, số nét |
| Thứ tự nét | [KanjiVG](https://kanjivg.tagaini.net/) – Ulrich Apel | CC BY-SA 3.0 | hình nét viết (`app/public/kanjivg/`, tải bằng `npm run fetch`) |
| Câu ví dụ | [Tatoeba](https://tatoeba.org/) | CC BY 2.0 FR | ví dụ có bản dịch (mục có `source: tatoeba:<id>`) |
| Danh sách từ vựng JLPT N5–N1 (kho bulk) | tanos.co.uk – Jonathan Waller, qua jamsinclair/open-anki-jlpt-decks | CC BY | từ, cách đọc, nghĩa tiếng Anh, nhãn cấp độ – không phải danh sách chính thức |
| Cấp độ JLPT + nghĩa Kanji | davidluzgouveia/kanji-data (gốc KANJIDIC2, nhãn JLPT của tanos) | MIT / CC BY-SA 4.0 | kho Kanji bulk |
| Âm Hán Việt | tự soạn (data/curated/hanviet.txt) | CC BY-SA 4.0 | |
| Nghĩa tiếng Việt, ngữ pháp, bài đọc, câu hỏi | Tự biên soạn (AI soạn nháp, người học duyệt) | CC BY-SA 4.0 | nội dung học chính |
| Kho mở rộng: đời sống, bộ từ, nhóm dễ nhầm, mẫu ngữ pháp thêm | tự soạn (data/curated/extra) – AI soạn nháp, đã đối chiếu cách đọc với JMdict và KANJIDIC2, chưa có giáo viên duyệt | CC BY-SA 4.0 | |
| Giáo trình N5, N4 (50 bài) | tự soạn (data/curated/basic) – AI soạn nháp, đã đối chiếu cách đọc với JMdict, chưa có giáo viên duyệt. Chỉ thứ tự ngữ pháp tham khảo Minna no Nihongo Sơ cấp I, II (3A Corporation); không chép câu, hội thoại, bài tập hay danh sách từ của sách, app không liên kết với nhà xuất bản | CC BY-SA 4.0 | từ, Kanji, ngữ pháp, bài đọc, bài nghe, câu hỏi |
| Từ điển Trung–Anh | [CC-CEDICT](https://cc-cedict.org/) – MDBG | CC BY-SA 4.0 | tra từ tiếng Trung (`data/zh/dict.txt`, đã rút gọn định dạng) và đối chiếu phiên âm |
| Nét chữ Trung giản thể | [Make Me a Hanzi](https://github.com/skishore/makemeahanzi), qua [hanzi-writer-data](https://github.com/chanind/hanzi-writer-data) 2.0.1, gốc font Arphic PL KaitiM GB / UKai | Arphic Public License (`data/zh/ARPHICPL.TXT`) | tập viết (chỉ lấy đường giữa nét của các chữ trong bài, đã đổi hệ tọa độ) |
| Bài học tiếng Trung mức HSK 1 | tự soạn (data/curated/zh) – AI soạn nháp, không phải danh sách chính thức | CC BY-SA 4.0 | từ, mẫu câu, hội thoại, nghĩa tiếng Việt, âm Hán Việt |
| Giọng đọc | Web Speech API của trình duyệt; tùy chọn VOICEVOX (đọc điều khoản từng giọng) | theo nhà cung cấp | phần nghe |

Thư viện: [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) (MIT), [Dexie.js](https://dexie.org/) (Apache-2.0), [WanaKana](https://github.com/WaniKani/WanaKana) (MIT), React (MIT).

Nội dung sách Minna no Nihongo, Shinkanzen Master, TRY! và đề mẫu JLPT chính thức **không** có trong repo; chỉ ghi tên sách và số trang để đối chiếu.
