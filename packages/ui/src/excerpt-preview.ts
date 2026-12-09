export const excerptPreviewLimit = 160;

const abbreviations = new Set(["dr", "e.g", "i.e", "jr", "mr", "mrs", "ms", "sr", "st", "u.s", "vs"]);

function collapsed(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function isClosing(char: string): boolean {
  return `"”’')]}»`.includes(char);
}

function isSentenceStart(char: string): boolean {
  if (/[\p{Lu}\p{Nd}]/u.test(char)) return true;
  return `"“‘'([{«`.includes(char);
}

function isAbbreviation(text: string, dot: number): boolean {
  let start = dot;
  while (start > 0) {
    const prev = text.charAt(start - 1);
    if (!/[\p{L}.]/u.test(prev)) break;
    start -= 1;
  }
  return abbreviations.has(text.slice(start, dot).toLowerCase());
}

function sentencesOf(text: string): readonly string[] {
  const sentences: string[] = [];
  let start = 0;
  for (let index = 0; index < text.length; index += 1) {
    const mark = text.charAt(index);
    if (mark !== "." && mark !== "!" && mark !== "?") continue;
    if (mark === "." && isAbbreviation(text, index)) continue;
    let end = index + 1;
    while (end < text.length && isClosing(text.charAt(end))) end += 1;
    let next = end;
    while (next < text.length && /\s/u.test(text.charAt(next))) next += 1;
    if (next === end || next >= text.length || !isSentenceStart(text.charAt(next))) continue;
    sentences.push(text.slice(start, end));
    start = next;
    index = next - 1;
  }
  const rest = text.slice(start);
  if (rest.length > 0) sentences.push(rest);
  return sentences;
}

function isBreak(char: string): boolean {
  return char === "," || char === ";" || char === ":" || char === "-" || char === "–" || char === "—";
}

function clipAtWord(text: string, limit: number): string {
  const head = text.slice(0, limit);
  const space = head.lastIndexOf(" ");
  let cut = space > 0 ? head.slice(0, space) : head;
  while (cut.length > 0 && isBreak(cut.charAt(cut.length - 1))) cut = cut.slice(0, -1);
  return `${cut}…`;
}

export function excerptPreview(text: string, limit: number = excerptPreviewLimit): string {
  const normalized = collapsed(text);
  if (normalized.length <= limit) return normalized;
  let chosen = "";
  for (const sentence of sentencesOf(normalized)) {
    const next = chosen.length === 0 ? sentence : `${chosen} ${sentence}`;
    if (next.length > limit) break;
    chosen = next;
  }
  if (chosen.length > 0) return chosen;
  return clipAtWord(normalized, limit);
}
