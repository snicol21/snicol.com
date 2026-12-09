import assert from "node:assert/strict";
import { test } from "node:test";
import { excerptPreview, excerptPreviewLimit } from "./excerpt-preview";

const bigOExcerpt =
  'For those who are new to programming, learning Big O notation can be challenging, but it\'s a crucial skill that is often tested in interviews at big companies. Through the use of Big O notation, developers can "think like a programmer".';
const bigOFirst =
  "For those who are new to programming, learning Big O notation can be challenging, but it's a crucial skill that is often tested in interviews at big companies.";

test("a short excerpt is unchanged and an empty excerpt stays empty", () => {
  assert.equal(excerptPreview("A short note about the cost of nested loops."), "A short note about the cost of nested loops.");
  assert.equal(excerptPreview(""), "");
  assert.equal(excerptPreview("   \n  "), "");
});

test("the Big O excerpt keeps the first sentence and drops the second", () => {
  assert.equal(bigOExcerpt.length, 236);
  assert.equal(bigOFirst.length, 159);
  assert.equal(excerptPreview(bigOExcerpt), bigOFirst);
  assert.equal(excerptPreview(bigOExcerpt).endsWith("."), true);
});

test("a single sentence past the limit ends on a word with one ellipsis", () => {
  const sentence = `${"alpha ".repeat(60).trim()} extra words keep going`;
  assert.ok(sentence.length >= 300, String(sentence.length));
  const preview = excerptPreview(sentence);
  assert.equal(preview.endsWith("…"), true);
  assert.ok(preview.length <= excerptPreviewLimit + 1, String(preview.length));
  assert.equal(sentence.startsWith(preview.slice(0, -1)), true);
  assert.equal(preview.includes("…") && preview.indexOf("…") === preview.length - 1, true);
});

test("e.g. and Dr. stay inside the sentence", () => {
  const first = "Read e.g. the notes from Dr. Smith before the first sentence ends here.";
  const second = "Second sentence starts with enough extra words to push the whole excerpt past one hundred sixty characters so only the first sentence stays.";
  const preview = excerptPreview(`${first} ${second}`);
  assert.ok(first.length <= excerptPreviewLimit, String(first.length));
  assert.ok(`${first} ${second}`.length > excerptPreviewLimit);
  assert.equal(preview, first);
});

test("straight and curly quotes stay on the sentence they close", () => {
  const straight = 'She wrote "Done."';
  const curly = "She wrote “Done.”";
  const rest = `He left ${"the room ".repeat(18)}and stayed out.`;
  assert.ok(`${straight} ${rest}`.length > excerptPreviewLimit);
  assert.equal(excerptPreview(`${straight} ${rest}`), straight);
  assert.equal(excerptPreview(`${curly} ${rest}`), curly);
});

test("whole sentences join until one more would pass the limit", () => {
  const first = `${"A".repeat(70)}.`;
  const second = `${"B".repeat(70)}.`;
  const third = `${"C".repeat(70)}.`;
  const joined = `${first} ${second}`;
  assert.ok(joined.length <= excerptPreviewLimit, String(joined.length));
  assert.ok(`${joined} ${third}`.length > excerptPreviewLimit);
  assert.equal(excerptPreview(`${joined} ${third}`), joined);
});

test("decimals and U.S. stay intact, and Mr. Smith is not a sentence end", () => {
  const decimal = `Use version 3.5 ${"of the tool ".repeat(16)}before stopping.`;
  const states = `In the U.S. Army ${"camp near town ".repeat(12)}before stopping.`;
  const mister = `She said Mr. Smith ${"to the group ".repeat(12)}before stopping.`;
  for (const text of [decimal, states, mister]) {
    assert.ok(text.length > excerptPreviewLimit, String(text.length));
    const preview = excerptPreview(text);
    const body = preview.endsWith("…") ? preview.slice(0, -1) : preview;
    assert.equal(text.startsWith(body), true, preview);
  }
  assert.equal(excerptPreview(decimal).includes("3.5"), true);
  assert.equal(excerptPreview(decimal).includes("3. 5"), false);
  assert.equal(excerptPreview(states).includes("U.S. Army"), true);
  assert.equal(excerptPreview(states).includes("U. S."), false);
  assert.equal(excerptPreview(mister).includes("Mr. Smith"), true);
  assert.equal(excerptPreview(mister).endsWith("Mr."), false);
});

test("a cut before the limit strips a trailing comma", () => {
  const preview = excerptPreview(`${"hello, ".repeat(40)}tail`);
  assert.equal(preview.endsWith("…"), true);
  assert.equal(/[,;:\-–—]$/u.test(preview.slice(0, -1)), false);
  assert.ok(preview.length <= excerptPreviewLimit + 1);
});
