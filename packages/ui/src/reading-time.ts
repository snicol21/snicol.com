const wordsPerMinute = 230;

// Lexical text nodes are the prose. Code block fields are not text nodes, so they stay out of the count.
const inlineTypes = new Set(["autolink", "linebreak", "link", "tab", "text"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isInline(node: Record<string, unknown>): boolean {
  return typeof node.type === "string" && inlineTypes.has(node.type);
}

function textOf(node: unknown): string {
  if (!isRecord(node)) return "";
  if (node.type === "text" && typeof node.text === "string") return node.text;
  if (node.type === "linebreak" || node.type === "tab") return " ";
  if (!Array.isArray(node.children)) return "";
  const parts = node.children.map(textOf);
  const inline = node.children.every((child) => !isRecord(child) || isInline(child));
  return inline ? parts.join("") : parts.filter((part) => part.length > 0).join(" ");
}

function lexicalRoot(value: unknown): Record<string, unknown> | undefined {
  if (!isRecord(value) || !isRecord(value.root) || !Array.isArray(value.root.children)) return undefined;
  return value.root;
}

export function readingMinutes(content: unknown): number | undefined {
  const root = lexicalRoot(content);
  if (!root) return undefined;
  const words = textOf(root).match(/\S+/g);
  const count = words === null ? 0 : words.length;
  return Math.max(1, Math.ceil(count / wordsPerMinute));
}

export function readingTimeLabel(minutes: number): string {
  return `${minutes} min read`;
}
