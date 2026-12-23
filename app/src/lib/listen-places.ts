// Bối cảnh của từng bài nghe, gán bằng tay sau khi đọc lời thoại. Chỉ vẽ NƠI đang nói chuyện, không vẽ thứ gì gợi ý đáp án.

export const PLACES = ['office', 'school', 'home', 'shop', 'food', 'street', 'train', 'counter', 'phone', 'talk', 'plain'] as const;
export type Place = (typeof PLACES)[number];

export const PLACE_VI: Record<Place, string> = {
  office: 'Văn phòng', school: 'Trường học', home: 'Ở nhà', shop: 'Cửa hàng', food: 'Quán ăn', street: 'Ngoài phố',
  train: 'Trên tàu', counter: 'Quầy tiếp đón', phone: 'Qua điện thoại', talk: 'Buổi nói chuyện', plain: ''
};

/** `nhóm: nơi số,số-số nơi …`; nhóm là phần đầu id câu hỏi. */
const RAW = `
q-l-n4-: school 1,5,7,12,28 phone 2,9,15,18,29 food 3,22,26 shop 4,11 office 6,8,10,16,19,23-25,27,30 counter 13,17,21 home 14 street 20
q-l-n3-: office 1,11,14,15,24,26-28,30,41,44,60,68,71,72 school 2,9,16,25,37,42,46,48,58,61,65 home 3,10,35,57,69 street 4,8,22,23,29,32-34,36,39,43,50,52,63,64,67,70 food 5,13,20,40,47,49,51,54,56 phone 6,17,31 talk 7,21,53,55 shop 12,45,59 counter 18,38 train 62,66
q-l-n3-: street 19
q-m3d-: office 1,7,9,10 home 2 food 3,6 counter 4 talk 5 street 8
q-m3d2-: office 1 home 2 street 3,6,9,10 food 4,11 talk 5 school 7 counter 8
q-l-n2-: office 1,10,13-15,19,21,22,30-33,36,37,39-41,43-48,51,53,54,67,71-75,77,80 school 2,23,49 phone 3,4,50,78 food 5,6,8,24,26,55-58,63 shop 7,18,35,52,76 talk 9,11,12,27,29,60,62,64 home 16,17,20,34,65,70 street 25,28,38,42,59,61,79 counter 66,68,69
q-m2d-: office 1,4,5,7,8,10 school 2 food 3 talk 6 home 9,11,12
q-m2d2-: office 1,2,7,9,10 street 3 food 4,6 talk 5 home 8
q-l-n1-: office 1,4,7-9,11,13,14,17-19,21,26-29 school 2 food 3,23 talk 5,6,15,16,25 home 10,30 counter 12,20 phone 22 street 24
`;

const table = new Map<string, Place>();
for (const line of RAW.trim().split('\n')) {
  const [group, rest] = line.split(': ');
  const words = rest.split(' ');
  for (let i = 0; i < words.length; i += 2)
    for (const part of words[i + 1].split(',')) {
      const [a, b = a] = part.split('-').map(Number);
      for (let n = a; n <= b; n++) table.set(group + n, words[i] as Place);
    }
}

/** Câu mới chưa gán: bài một người nói thì là buổi nói chuyện, còn lại để nền chung. */
export function placeOf(id: string, format = ''): Place {
  const m = id.match(/^(.*-)0*(\d+)$/);
  return (m && table.get(m[1] + m[2])) || (format === 'listen-gist' ? 'talk' : 'plain');
}
export const placeAssigned = (id: string) => {
  const m = id.match(/^(.*-)0*(\d+)$/);
  return !!m && table.has(m[1] + m[2]);
};
