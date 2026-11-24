import assert from "node:assert/strict";
import { test } from "node:test";
import { readingMinutes, readingTimeLabel } from "./reading-time";

function text(value: string) {
  return { type: "text", text: value, version: 1 };
}

function paragraph(value: string) {
  return { type: "paragraph", children: [text(value)], version: 1 };
}

function editor(children: readonly unknown[]) {
  return { root: { type: "root", children, version: 1 } };
}

function words(count: number): string {
  return Array.from({ length: count }, () => "word").join(" ");
}

test("reading time is words divided by 230, rounded up, at least 1", () => {
  assert.equal(readingMinutes(editor([paragraph(words(1860))])), 9);
  assert.equal(readingTimeLabel(9), "9 min read");
  assert.equal(readingMinutes(editor([paragraph("")])), 1);
  assert.equal(readingMinutes(editor([paragraph(words(230))])), 1);
  assert.equal(readingMinutes(editor([paragraph(words(231))])), 2);
  assert.equal(readingMinutes(editor([paragraph(words(460))])), 2);
});

test("reading time walks lexical text and skips a code block field", () => {
  const inline = editor([
    {
      type: "paragraph",
      children: [text("hel"), text("lo"), text(` ${words(228)}`)],
      version: 1,
    },
    paragraph("extra"),
    {
      type: "block",
      fields: { blockType: "code", code: words(400) },
      version: 1,
    },
  ]);
  const blocks = editor([paragraph(words(230)), paragraph("extra")]);
  assert.equal(readingMinutes(inline), 1);
  assert.equal(readingMinutes(blocks), 2);
  assert.equal(readingMinutes(null), undefined);
  assert.equal(readingMinutes("hello"), undefined);
  assert.equal(readingMinutes({ root: {} }), undefined);
});
