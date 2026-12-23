// Mẫu ngữ pháp nào dùng sơ đồ nào. Một mẫu có hai nghĩa thì ghi ở hai dòng (hiện hai sơ đồ).
// Mẫu không có sơ đồ đúng nghĩa thì bỏ trống, không gắn gượng.

export const SCENES = {
  cause: 'A là nguyên nhân, B là kết quả',
  causeGood: 'Nhờ A nên có kết quả tốt B',
  causeBad: 'Vì A nên ra kết quả xấu B',
  purpose: 'Làm A để đạt được đích B',
  cond: 'Có A thì B xảy ra',
  need: 'Phải có A thì mới tới được B',
  contrast: 'Tưởng theo A sẽ đi thẳng, thực tế lại rẽ sang B',
  evenif: 'A thế nào đi nữa, B vẫn vậy',
  opposite: 'A một đằng, B ngược lại',
  instant: 'A vừa xảy ra là B tới ngay',
  just: 'A vừa mới xong, còn rất gần hiện tại',
  moment: 'Đúng thời điểm: sắp, đang, hoặc vừa xong',
  when: 'B diễn ra vào dịp A',
  before: 'B làm trước, A tới sau',
  after: 'Xong A rồi mới tới B',
  during: 'A đang kéo dài thì B xen vào',
  window: 'Làm B khi A còn chưa hết',
  since: 'Từ mốc A trở đi, kéo dài tới nay',
  span: 'Trải dài suốt từ A đến B',
  repeat: 'Cứ mỗi lần A là lại có B',
  interval: 'Lặp lại, cách nhau một khoảng đều',
  together: 'A thay đổi thì B thay đổi theo',
  trend: 'Thay đổi dần dần theo một hướng',
  lean: 'Dễ nghiêng về phía A',
  only: 'Chỉ riêng A, không phải cái khác',
  add: 'Đã có A, còn thêm cả B',
  combine: 'A và B kết hợp, thành hiệu quả lớn hơn',
  compare: 'Đặt A cạnh B để so sánh',
  best: 'A đứng đầu, không gì hơn',
  replace: 'B thế vào chỗ của A',
  except: 'Tất cả, trừ A',
  without: 'Không có A, vẫn sang B',
  base: 'A làm nền, B dựng lên trên',
  under: 'B nằm trong hoàn cảnh, phạm vi của A',
  along: 'B đi đúng theo đường A',
  around: 'Mọi thứ xoay quanh A',
  via: 'Đi qua A để tới B',
  depend: 'A khác nhau thì B cũng khác nhau',
  view: 'Nhìn từ vị trí của A',
  toward: 'Hướng tới A',
  topic: 'Lấy A làm chủ đề để nói',
  hear: 'Nghe từ người khác, kể lại',
  guess: 'Đoán qua dấu hiệu, chưa chắc',
  maybe: 'Khả năng thấp nhưng vẫn có',
  sure: 'Gần như chắc chắn',
  risk: 'Có nguy cơ xảy ra chuyện xấu',
  notall: 'Không phải lúc nào cũng vậy',
  seem: 'Trông giống A, chưa hẳn là A',
  no: 'Đường tới A bị chặn, không thể',
  forbid: 'Bị cấm, không được phép',
  hard: 'Đường tới A rất dốc, khó làm',
  must: 'Các lối khác đều đóng, chỉ còn A',
  noneed: 'Không cần A cũng xong',
  should: 'Nên đi theo hướng A',
  rule: 'Đã được quy định sẵn',
  decide: 'Đứng trước nhiều lối, chọn một',
  force: 'Bị người khác bắt làm A',
  burst: 'Không kìm lại được',
  extreme: 'Mức độ vượt cả thang đo',
  level: 'Lên tới tận mức A',
  keep: 'Trạng thái A giữ nguyên, không đổi',
  part: 'A mới xong một phần',
  full: 'A làm trọn đến hết',
  covered: 'Toàn là A, đâu cũng thấy A',
  list: 'Kể ra vài ví dụ: A, B…',
  trigger: 'A mở đầu, kéo theo những điều sau',
  once: 'Đã qua mốc A thì không quay lại',
  stop: 'Dừng hẳn ở A, sau đó không còn nữa',
  longend: 'Qua một chặng dài, cuối cùng tới B',
  side: 'Việc chính là A, kèm thêm B',
  aside: 'Tạm gác A sang bên, nói tới B',
  ignore: 'A cản, B vẫn cứ đi',
  both: 'A và B diễn ra cùng lúc',
  about: 'Sắp chạm tới A',
  role: 'Mang vai trò, tư cách A',
  want: 'Mong cho A thành hiện thực',
  heart: 'Gửi tình cảm A vào việc B',
  regret: 'Giá mà đã đi lối kia',
  ask: 'Lên tiếng nhờ, xin, bảo ai đó',
  honor: 'Tôn kính: nâng hành động của người trên',
  humble: 'Khiêm nhường: hạ hành động của mình',
  polite: 'Lời nói lịch sự, trang trọng hơn',
  swing: 'Qua lại giữa A và B'
} as const;
export type Scene = keyof typeof SCENES;

/** cấp-số thứ tự: "3:9,16" = g-n3-009, g-n3-016 */
const RAW = `
honor 4:1-5,7,8,15
humble 4:1,8-12,15 3:111,112
polite 4:13,14
ask 4:6,16 3:38,39 2:121
purpose 3:1,9,10,25 1:49,50
trend 3:2,91 2:59
decide 3:3 2:112
rule 3:4,76
just 3:5,108
moment 3:6
sure 3:7,53,54 2:81,101 1:67
cause 3:8,9,78,88,110 2:64,67,87,97,98,102,107 1:11,46-48
causeGood 3:16
causeBad 3:17 2:86,89,100
guess 3:11,12 2:116
hear 3:11,41,44,45,67,71 2:71
depend 3:13 2:6,51 1:24
topic 3:14,32,65,66 1:39,41
toward 3:15,95
opposite 3:15 2:37,76,108,109 1:20,89
window 3:18
during 3:18,19,89
repeat 3:20,98 1:4
side 3:21 1:13-15
replace 3:22,52
together 3:23,69,70 2:7,8
about 3:24 1:100
notall 3:26,63,80 2:69
no 3:27,55,58 2:38,39,47-49,118 1:65
noneed 3:28,57 2:84 1:61,71
maybe 3:29 1:73
view 3:30 2:21,73-75
role 3:31 1:22,40
lean 3:33-35 1:68,91
keep 3:36,37 1:76
cond 3:40 2:29,91,110 1:43
seem 3:12,42,104 2:60,117 1:75,78,79,95
covered 3:47,94 2:61 1:77
add 3:48,90 2:17-20,35 1:17,19,83
level 3:49 2:99,105 1:9,90
compare 3:50,51 1:98
should 3:56,107 1:72
without 3:59 2:31,65
contrast 3:60,61,102,109 2:14,24,25,28,70 1:59,60
evenif 3:62 2:12,13,26,27,111 1:25,55-58,82
along 3:68,70 2:9 1:87
list 3:46,72 2:95,96 1:81,84
around 3:73 2:5
via 3:74 1:7,93
span 3:74,79 2:1,106
heart 3:75
need 3:81,83 2:30,90,103 1:23,53
since 3:82 1:5
want 3:84,100,106 2:94
extreme 3:85 2:62,93 1:35-37,70
regret 3:86 2:88
instant 3:87 2:50,52,53 1:1-3
part 3:92
full 3:93 2:92
hard 3:96 2:43,45
interval 3:97
force 3:99
only 3:101 2:80,83,113,114 1:16,21,99
best 2:82,104,114
must 3:103 2:41,42 1:62,64
when 2:2,3,54
before 2:4 1:10
after 2:55
base 2:10,11 1:86,88
under 2:78 1:96
ignore 2:15,79 1:26,27
aside 2:16,36
once 2:22,23 1:52
both 2:28
trigger 2:32,33 1:6
except 2:34
burst 2:40 1:30,63
risk 2:44,115 1:51
longend 2:56,57 1:69
stop 2:58 1:8,66
forbid 1:92,94
combine 1:97
swing 1:85
`;

const TABLE = new Map<string, Scene[]>();
for (const line of RAW.trim().split('\n')) {
  const [scene, ...groups] = line.split(' ');
  for (const g of groups) {
    const [lvl, nums] = g.split(':');
    for (const part of nums.split(',')) {
      const [from, to = from] = part.split('-').map(Number);
      for (let n = from; n <= to; n++) {
        const id = `g-n${lvl}-${String(n).padStart(3, '0')}`;
        TABLE.set(id, [...(TABLE.get(id) ?? []), scene as Scene]);
      }
    }
  }
}
export const scenesOf = (id: string): Scene[] => TABLE.get(id) ?? [];
export const allScenes = () => TABLE;
