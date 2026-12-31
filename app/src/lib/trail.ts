// Đường đã đi trong app. Nút ← trở về đúng trang tra cứu hay chi tiết vừa xem (từ → nhóm dễ nhầm → lại từ đó), không thì về trang cha.
const trail: string[] = [];

export function walk(path: string) {
  if (path === trail.at(-2)) trail.pop();
  else if (path !== trail.at(-1)) trail.push(path);
  if (trail.length > 60) trail.shift();
}

export function backTo(parent: string): string {
  const prev = trail.at(-2);
  return prev && /^\/(search|(vocab|kanji|grammar|life|alike|sets)\/.)/.test(prev) ? prev : parent;
}

if (typeof window !== 'undefined') {
  const here = () => walk(location.hash.slice(1) || '/');
  here();
  addEventListener('hashchange', here);
}
