// Sửa từ vựng lúc build theo data/curated/vocab-fixes.txt và gắn chủ đề cho từ chưa có.
import { existsSync, readFileSync } from 'node:fs';
import type { Vocab } from '../app/src/lib/types';
import { p } from './common';

type Fix = { op: 'merge' | 'drop' | 'set'; a: string; b: string };

function loadFixes(): Fix[] {
  const file = p('data/curated/vocab-fixes.txt');
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.startsWith('#'))
    .map((l) => {
      const [op, a, ...rest] = l.split('|');
      return { op: op.trim() as Fix['op'], a: a.trim(), b: rest.join('|').trim() };
    });
}

const LIST_FIELDS = new Set(['meaningVi', 'pos']);

export function applyVocabFixes(items: Vocab[]): Vocab[] {
  const byId = new Map(items.map((v) => [v.id, v]));
  const removed = new Set<string>();
  const need = (id: string, line: string) => {
    const v = byId.get(id);
    if (!v) throw new Error(`vocab-fixes: không có từ ${id} (${line})`);
    return v;
  };
  for (const f of loadFixes()) {
    const line = `${f.op}|${f.a}|${f.b}`;
    if (f.op === 'set') {
      const v = need(f.a, line);
      const i = f.b.indexOf('=');
      const key = f.b.slice(0, i) as keyof Vocab;
      const val = f.b.slice(i + 1);
      (v as unknown as Record<string, unknown>)[key] = LIST_FIELDS.has(key) ? val.split(';').map((s) => s.trim()).filter(Boolean) : val;
    } else if (f.op === 'drop') {
      need(f.a, line);
      removed.add(f.a);
    } else if (f.op === 'merge') {
      const gone = need(f.a, line);
      const keep = need(f.b, line);
      if (removed.has(f.b)) throw new Error(`vocab-fixes: ${f.b} đã bị bỏ, không thể giữ (${line})`);
      removed.add(f.a);
      keep.variants = [...new Set([...(keep.variants ?? []), gone.word, ...(gone.variants ?? [])])];
      keep.formerIds = [...new Set([...(keep.formerIds ?? []), gone.id, ...(gone.formerIds ?? [])])];
      if (!keep.examples.length && gone.examples.length) keep.examples = gone.examples;
      if (!keep.hanViet && gone.hanViet) keep.hanViet = gone.hanViet;
    } else throw new Error(`vocab-fixes: lệnh lạ ${line}`);
  }
  const out = items.filter((v) => !removed.has(v.id));
  for (const v of out) if (v.variants) v.variants = v.variants.filter((w) => w !== v.word);
  return out;
}

// Chủ đề: gắn theo từ khóa trong nghĩa tiếng Việt cho từ chưa có chủ đề.
const RAW_TOPIC_RULES: [string, RegExp][] = [
  ['sức khỏe', /bệnh|thuốc|bác sĩ|y tế|sức khỏe|đau|sốt|ho|cảm cúm|thương|máu|da|răng|mắt|tim|phổi|dạ dày|não|cơ thể|mệt|khám|chẩn đoán|hắt hơi|nôn|chóng mặt|tiêm|phẫu thuật/],
  ['kinh tế', /kinh tế|tiền|giá|thuế|lương|ngân hàng|đầu tư|doanh thu|chi phí|thị trường|buôn bán|mua bán|tài chính|lời|lỗ|nợ|vay|thanh toán|tiền tệ|cổ phiếu|giảm giá|hàng hóa|thương mại|thương nghiệp/],
  ['công việc', /công việc|công ty|nhân viên|làm việc|đi làm|sếp|cấp dưới|văn phòng|hợp đồng|họp|tuyển|nghỉ hưu|chức|đảm nhiệm|nghề|thợ|công nhân|kinh doanh|dự án|báo cáo/],
  ['học tập', /học|trường|thi|kỳ thi|điểm|giáo viên|giảng|lớp|bài tập|sách|chữ|từ điển|ngữ pháp|câu|văn|đọc|viết|nghiên cứu|khoa học|toán|phép|số học|kiến thức|tính từ|danh từ|động từ|phó từ|đại từ|ký hiệu/],
  ['tự nhiên', /núi|sông|biển|hồ|cây|hoa|lá|cỏ|rừng|động vật|chim|cá|côn trùng|thời tiết|mưa|tuyết|gió|bão|nắng|trời|mây|sao|trăng|mặt trời|đất|đá|nước|lửa|động đất|núi lửa|thiên nhiên|khí hậu|mùa|sương|cầu vồng|giọt|khoáng/],
  ['du lịch', /du lịch|khách sạn|hành lý|vé|sân bay|máy bay|tàu|ga|xe buýt|lữ quán|tham quan|chuyến đi|hộ chiếu|hải quan|bản đồ|đường|giao thông|xe|ô tô|lái|đỗ xe|cầu/],
  ['giải trí', /giải trí|phim|nhạc|hát|trò chơi|chơi|thể thao|bóng|đua|lễ hội|tiệc|vui|sở thích|tranh|nghệ thuật|biểu diễn|sân khấu|diễn viên|máy ảnh|ảnh|pháo hoa|câu lạc bộ/],
  ['xã hội', /xã hội|chính trị|chính phủ|luật|nhà nước|quốc|dân|cảnh sát|tội|bầu|đảng|chiến tranh|quân|tin tức|báo|công cộng|môi trường|ô nhiễm|tòa|thẩm phán|tôn giáo|văn hóa|truyền thống|lịch sử/],
  ['con người', /người|tính cách|cảm xúc|tâm trạng|vui mừng|buồn|giận|sợ|ghen|xấu hổ|yêu|ghét|bạn|gia đình|cha|mẹ|con|anh|chị|em|vợ|chồng|họ hàng|ông|bà|cháu|thái độ|khiêm|lịch sự|hỗn|tự tin|nhớ/],
  ['đời sống', /nhà|phòng|bếp|ăn|uống|cơm|món|nấu|quần áo|áo|giày|mặc|giặt|dọn|rác|đồ dùng|đồ đạc|nội thất|cửa|tủ|giường|chăn|gối|mua sắm|cửa hàng|siêu thị|điện|nước nóng|tắm|ngủ|thức dậy|hằng ngày/]
];

// Khớp nguyên âm tiết (tránh "đá" khớp nhầm trong "đáng").
const TOPIC_RULES: [string, RegExp][] = RAW_TOPIC_RULES.map(([t, re]) => [t, new RegExp(`(?<!\\p{L})(?:${re.source})(?!\\p{L})`, 'u')]);

// Bổ sung theo nghĩa tiếng Anh (JMdict/tanos) khi nghĩa tiếng Việt quá ngắn để đoán.
const EN_RULES: Record<string, RegExp> = {
  'sức khỏe': /\b(ill|illness|disease|sick|medicine|medical|doctor|hospital|health|pain|injury|injured|wound|blood|skin|tooth|teeth|eye|heart|lung|stomach|body|fever|cough|nurse|patient)(s|es|ing|ed|al|ic|y)?\b/,
  'kinh tế': /\b(money|price|cost|tax|salary|wage|bank|invest|sales|market|trade|commerce|finance|financial|economy|economic|profit|loss|debt|loan|pay|fee|discount|goods|merchandise|currency|yen)(s|es|ing|ed|al|ic|y)?\b/,
  'công việc': /\b(work|job|company|employee|office|business|contract|meeting|hire|retire|post|duty|craftsman|worker|staff|career|occupation|profession)(s|es|ing|ed|al|ic|y)?\b/,
  'học tập': /\b(study|school|student|teacher|lecture|class|lesson|exam|test|book|letter|character|dictionary|grammar|sentence|writing|reading|research|science|math|arithmetic|knowledge|word|noun|verb|adjective|adverb|pronoun|symbol)(s|es|ing|ed|al|ic|y)?\b/,
  'tự nhiên': /\b(mountain|river|sea|lake|tree|flower|leaf|grass|forest|animal|bird|fish|insect|weather|rain|snow|wind|storm|sun|sky|cloud|star|moon|earth|soil|stone|rock|water|fire|earthquake|volcano|nature|climate|season|dew|mist|fog)(s|es|ing|ed|al|ic|y)?\b/,
  'du lịch': /\b(travel|trip|tour|hotel|luggage|baggage|ticket|airport|airplane|plane|train|station|bus|inn|sightseeing|passport|customs|map|road|street|traffic|car|vehicle|drive|driving|parking|bridge|ship|boat|port)(s|es|ing|ed|al|ic|y)?\b/,
  'giải trí': /\b(entertain|movie|film|music|song|sing|game|play|sport|ball|race|festival|party|hobby|picture|painting|art|perform|stage|actor|camera|photo|firework|club|leisure)(s|es|ing|ed|al|ic|y)?\b/,
  'xã hội': /\b(society|social|politics|political|government|law|legal|state|nation|national|citizen|police|crime|criminal|vote|election|party|war|army|military|news|public|environment|pollution|court|judge|religion|culture|tradition|history)(s|es|ing|ed|al|ic|y)?\b/,
  'con người': /\b(person|people|human|character|personality|feeling|emotion|mood|happy|sad|angry|fear|jealous|ashamed|love|hate|friend|family|father|mother|child|brother|sister|wife|husband|relative|grandfather|grandmother|grandchild|attitude|humble|polite|rude|confident|confidence)(s|es|ing|ed|al|ic|y)?\b/,
  'đời sống': /\b(house|home|room|kitchen|eat|drink|meal|rice|food|dish|cook|cloth|shirt|shoe|wear|wash|laundry|clean|garbage|rubbish|furniture|door|cupboard|bed|blanket|pillow|shop|store|electric|bath|sleep|daily|household|towel|kettle|pot|bowl|cup)\w*/
};

export function guessTopics(v: Vocab): string[] {
  const vi = v.meaningVi.join('; ').toLowerCase();
  const en = v.meaningEn.join('; ').toLowerCase();
  let hits = TOPIC_RULES.filter(([, re]) => re.test(vi)).map(([t]) => t);
  if (!hits.length) hits = Object.entries(EN_RULES).filter(([, re]) => re.test(en)).map(([t]) => t);
  return hits.length ? hits.slice(0, 2) : ['chung'];
}

const FURIGANA = /\[[^\]]*\]/g;
/** Câu ví dụ hiển thị không furigana cho đồng bộ (bấm vào Kanji để xem cách đọc). */
export const plainExample = (s: string) => s.replace(FURIGANA, '');

/** Id từ vựng bị gộp hoặc bỏ (sync-plan không đưa vào lộ trình). */
export function removedVocabIds(): Set<string> {
  return new Set(loadFixes().filter((f) => f.op !== 'set').map((f) => f.a));
}
