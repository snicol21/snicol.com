import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { bigOMarkdown, bigOPost } from "./content/big-o-post";

const source = readFileSync(new URL("./content/big-o-notation.md", import.meta.url), "utf8");

test("the Big O source stays verbatim and the excerpt is the given sentence", () => {
  assert.equal(bigOMarkdown(), source);
  assert.equal(source.startsWith("If you're someone like me who came into programming"), true);
  assert.equal(
    source.endsWith(
      "By applying these principles and understanding the fundamentals of Big O notation, you can write more efficient and performant algorithms for a variety of applications.\n",
    ) ||
      source.endsWith(
        "By applying these principles and understanding the fundamentals of Big O notation, you can write more efficient and performant algorithms for a variety of applications.",
      ),
    true,
  );
  assert.equal(bigOPost.title, "Big O Notation");
  assert.equal(bigOPost.slug, "big-o-notation");
  assert.equal(bigOPost.author, "Spencer Nicol");
  assert.equal(bigOPost.publishedAt, "2023-03-29T00:00:00.000Z");
  assert.equal(
    bigOPost.excerpt,
    'For those who are new to programming, learning Big O notation can be challenging, but it\'s a crucial skill that is often tested in interviews at big companies. Through the use of Big O notation, developers can "think like a programmer".',
  );
  assert.equal(source.includes("## Why Understanding Algorithm Efficiency Matters"), true);
  assert.equal(source.includes("```java"), true);
  assert.equal(source.includes("- The number of operations is constant."), true);
});
