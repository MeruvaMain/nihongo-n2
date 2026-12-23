/** Chữ được chia sẻ từ app khác (Web Share Target): bỏ đường link, lấy phần chữ để tra. */
export function sharedText(search: string): string {
  const p = new URLSearchParams(search);
  const s = p.get('text') || p.get('title') || '';
  return s
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/^[\s"“”「]+|[\s"“”」]+$/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 300);
}
