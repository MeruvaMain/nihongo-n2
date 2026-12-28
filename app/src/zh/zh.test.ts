import { describe, expect, it } from 'vitest';
import { readLessons } from '../../../scripts/zh-source';
import type { StoredCard } from '../lib/fsrs';
import { emptyTables, mergeTables, pack, unpack } from '../lib/sync-merge';
import { bare, plainPinyin, syllables, toneOf } from './pinyin';
import { lessonQuiz, newWordQuiz, orderQuestion, TONE_SETS, toneQuiz } from './quiz';
import { isMandarin } from './speech';
import { makeDict, planZh, searchCourse, type Course } from './store';
import type { ZhLesson } from './types';

const lessons = readLessons() as ZhLesson[];
const words = lessons.flatMap((l) => l.words);
const course: Course = { lessons, words, byId: new Map(words.map((w) => [w.id, w])) };
const HSK1 = '爱 八 爸爸 杯子 北京 本 不客气 不 菜 茶 吃 出租车 打电话 大 的 点 电脑 电视 电影 东西 都 读 对不起 多 多少 儿子 二 饭店 飞机 分钟 高兴 个 工作 狗 汉语 好 号 喝 和 很 后面 回 会 几 家 叫 今天 九 开 看 看见 块 来 老师 了 冷 里 六 妈妈 吗 买 猫 没关系 没有 米饭 名字 明天 哪 哪儿 那 呢 能 你 年 女儿 朋友 漂亮 苹果 七 前面 钱 请 去 热 人 认识 三 商店 上 上午 少 谁 什么 十 时候 是 书 水 水果 睡觉 说 四 岁 他 她 太 天气 听 同学 喂 我 我们 五 喜欢 下 下午 下雨 先生 现在 想 小 小姐 些 写 谢谢 星期 学生 学习 学校 一 一点儿 医生 医院 衣服 椅子 有 月 再见 在 怎么 怎么样 这 中国 中午 住 桌子 字 昨天 坐 做'.split(' ');

describe('bài học tiếng Trung', () => {
  it('20 bài, không từ nào lặp, đủ 150 từ HSK 1', () => {
    expect(lessons.map((l) => l.no)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(new Set(words.map((w) => w.w)).size).toBe(words.length);
    const have = new Set(words.map((w) => w.w));
    expect(HSK1.filter((w) => !have.has(w))).toEqual([]);
  });

  it('mọi phiên âm tách được, số âm tiết bằng số chữ', () => {
    const all = [...words.flatMap((w) => [{ zh: w.w, py: w.py }, w.ex]), ...lessons.flatMap((l) => [...l.talk, ...l.grammar.flatMap((g) => g.examples)])];
    const bad = all.filter(({ zh, py }) => {
      const s = syllables(py);
      const han = [...zh].filter((c) => /\p{Script=Han}/u.test(c)).length;
      // "diǎnr", "nǎr": chữ 儿 gộp vào âm trước nên ít hơn một âm tiết
      const er = s.filter((x) => x.tone && /[^e]r$/.test(bare(x.text))).length;
      return s.filter((x) => x.tone).length + er !== han || s.some((x) => !x.tone && /\p{L}/u.test(x.text)) || s.map((x) => x.text).join('') !== py.normalize('NFC');
    });
    expect(bad.map((b) => `${b.zh} ${b.py}`)).toEqual([]);
  });

  it('ví dụ xếp câu ghép lại đúng câu gốc', () => {
    for (const e of lessons.flatMap((l) => l.grammar.flatMap((g) => g.examples))) expect(e.parts.join('')).toBe(e.zh.replace(/[，。？！]/g, ''));
  });
});

describe('phiên âm', () => {
  it('tách và nhận thanh', () => {
    expect(syllables("nǚ'ér").filter((s) => s.tone).map((s) => [s.text, s.tone])).toEqual([['nǚ', 3], ['ér', 2]]);
    expect(syllables('xièxie').map((s) => s.tone)).toEqual([4, 5]);
    expect(syllables('Zhōngguórén').map((s) => s.text)).toEqual(['Zhōng', 'guó', 'rén']);
    expect(plainPinyin("Nǚ'ér")).toBe('nuer');
    expect(toneOf('ma')).toBe(5);
  });
  it('không nhận nhầm giọng Quảng Đông', () => {
    expect(['zh-CN', 'zh_CN', 'cmn-Hans-CN', 'zh-TW'].every(isMandarin)).toBe(true);
    expect(['zh-HK', 'zh-CN-liaoning', 'yue-HK', 'zh-Hant-HK', 'ja-JP'].some(isMandarin)).toBe(false);
  });
});

describe('câu hỏi', () => {
  it('đủ 4 lựa chọn khác nhau, đáp án đúng, không có hai đáp án cùng đúng', () => {
    for (const l of lessons)
      for (const q of [...lessonQuiz(l, words.filter((w) => w.lesson <= Math.max(3, l.no)), true, 40), ...newWordQuiz(l.words, words, true)]) {
        if (q.type === 'order') {
          expect([...q.tiles].sort()).toEqual([...q.parts].sort());
          continue;
        }
        expect(new Set(q.options).size).toBe(4);
        const right = { meaning: q.word.vi, hanzi: q.word.w, listen: q.word.w, pinyin: q.word.py, tone: '' }[q.form];
        expect(q.options[q.answer]).toBe(right);
        if (q.form === 'listen') expect(q.options.filter((o) => words.find((w) => w.w === o)!.py === q.word.py)).toHaveLength(1);
        if (q.form === 'hanzi') expect(q.options.filter((o) => words.find((w) => w.w === o)!.vi === q.word.vi)).toHaveLength(1);
      }
  });
  it('xếp câu không bao giờ đưa sẵn thứ tự đúng', () => {
    const e = lessons[0].grammar[0].examples[0];
    for (let i = 0; i < 50; i++) {
      const q = orderQuestion(e);
      if (q.type === 'order' && new Set(q.parts).size > 1) expect(q.tiles.join()).not.toBe(q.parts.join());
    }
  });
  it('bốn chữ trong một bộ là bốn thanh', () => {
    for (const s of TONE_SETS) expect(s.map((x) => toneOf(x.py))).toEqual([1, 2, 3, 4]);
    expect(toneQuiz(10)).toHaveLength(10);
  });
});

describe('kế hoạch học', () => {
  const card = (id: string, dueTs = Infinity, introducedOn = 'cũ') => ({ id: `${id}#rec`, itemId: id, dueTs, introducedOn }) as StoredCard;
  it('ngày đầu: từ mới của bài 1, chưa có mẫu câu', () => {
    const p = planZh(course, [], new Set(), 'd', 5, 40);
    expect(p.fresh).toEqual(lessons[0].words.slice(0, 5));
    expect(p.talk).toBeNull();
  });
  it('hết từ của bài thì tới mẫu câu; học đủ rồi thì thôi', () => {
    const all = lessons[0].words.map((w) => card(w.id));
    expect(planZh(course, all, new Set(), 'd', 5, 40).talk?.no).toBe(1);
    const today = lessons[0].words.slice(0, 5).map((w) => card(w.id, Infinity, 'd'));
    const p = planZh(course, today, new Set(), 'd', 5, 40);
    expect([p.fresh.length, p.talk]).toEqual([0, null]);
    expect(planZh(course, today, new Set(), 'd', 5, 40, true).fresh).toHaveLength(5);
  });
  it('xong bài 1 thì sang bài 2, xong hết thì không còn từ mới', () => {
    expect(planZh(course, lessons[0].words.map((w) => card(w.id)), new Set([1]), 'd', 5, 40).lesson.no).toBe(2);
    const p = planZh(course, words.map((w) => card(w.id)), new Set(lessons.map((l) => l.no)), 'd', 5, 40);
    expect([p.fresh.length, p.talk, p.due.length]).toEqual([0, null, 0]);
  });
});

describe('tra từ', () => {
  const find = (q: string) => searchCourse(words, q)[0]?.w;
  it('bằng chữ, pinyin có hoặc không dấu, tiếng Việt có hoặc không dấu', () => {
    expect([find('你好'), find('nihao'), find('nǐ hǎo'), find('xin chào'), find('cảm ơn'), find('cam on'), find('mèo')]).toEqual(['你好', '你好', '你好', '你好', '谢谢', '谢谢', '猫']);
  });
  it('từ hay dùng nhất ra đúng từ đứng đầu', () => {
    const want = { đi: '去', ăn: '吃', uống: '喝', 'công ty': '公司', 'cong ty': '公司', mua: '买', nhà: '家', 'hôm nay': '今天', 'giám đốc': '经理', qu: '去', 'mẹ': '妈妈', tôi: '我' };
    expect(Object.fromEntries(Object.keys(want).map((q) => [q, find(q)]))).toEqual(want);
    // "nước" vừa là nước uống vừa là quốc gia: phải thấy cả hai
    expect(searchCourse(words, 'nước').slice(0, 3).map((w) => w.w)).toEqual(expect.arrayContaining(['国', '水']));
  });
  it('từ điển Trung–Anh: đúng chữ lên đầu, chữ phồn thể cũng ra, âm Hán Việt đủ mới ghi', () => {
    const d = makeDict(['# nguồn', '经KINH 理LÝ', '经理|經理|jīng lǐ|manager; director', '经||jīng|to pass', '理解||lǐ jiě|to understand'].join('\n'));
    expect(d('经理')[0]).toMatchObject({ w: '经理', hv: 'KINH LÝ' });
    expect(d('經理')[0].w).toBe('经理');
    expect(d('jingli')[0].w).toBe('经理');
    expect(d('manager')[0].w).toBe('经理');
    expect(d('理解')[0].hv).toBe('');
  });
});

describe('gói tiến độ có tiếng Trung', () => {
  const zh = { ...emptyTables(), cards: [{ id: 'zh-你#rec', itemId: 'zh-你', reps: 1 } as StoredCard] };
  it('chưa học tiếng Trung thì gói y như cũ', () => {
    expect(pack(emptyTables(), emptyTables())).not.toHaveProperty('zh');
    expect(unpack({ cards: [] }).zh).toEqual(emptyTables());
  });
  it('đi rồi về không đổi; máy bản cũ làm rơi phần tiếng Trung thì máy mới vẫn giữ', () => {
    const p = pack(emptyTables(), zh);
    const back = unpack(JSON.parse(JSON.stringify(p)));
    expect(JSON.stringify(pack(back.ja, back.zh))).toBe(JSON.stringify(p));
    expect(mergeTables(zh, unpack({ cards: [] }).zh, true).cards).toHaveLength(1);
  });
});
