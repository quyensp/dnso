/** Tách phần khai báo đầu tệp (front matter) khỏi nội dung. */
export function splitFrontMatter(src: string): { meta: string; body: string } {
  const m = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(src)
  return m && /^[\w-]+:/m.test(m[1]) ? { meta: m[1], body: src.slice(m[0].length) } : { meta: '', body: src }
}
