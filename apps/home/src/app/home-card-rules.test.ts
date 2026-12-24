import assert from "node:assert/strict";
import { test } from "node:test";
import { homeCardSpeculationRule, homeCardSpeculationRules } from "./home-card-rules";

const privatePaths = ["/login", "/cms", "/admin", "/notes", "/journal", "/account"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

test("home card rules are inline speculation JSON for public directory cards", () => {
  assert.equal(homeCardSpeculationRules, JSON.stringify(homeCardSpeculationRule));
  const bytes = Buffer.byteLength(homeCardSpeculationRules);
  assert.equal(bytes, 544);
  const parsed: unknown = JSON.parse(homeCardSpeculationRules);
  assert.equal(isRecord(parsed), true);
  if (!isRecord(parsed)) return;
  assert.equal("prefetch" in parsed, false);
  const prerender = parsed.prerender;
  assert.ok(Array.isArray(prerender));
  assert.equal(prerender.length, 1);
  const rule: unknown = prerender[0];
  assert.equal(isRecord(rule), true);
  if (!isRecord(rule)) return;
  assert.equal(rule.eagerness, "moderate");
  assert.equal(isRecord(rule.where), true);
  if (!isRecord(rule.where)) return;
  const clauses: unknown = rule.where.and;
  assert.ok(Array.isArray(clauses));
  const selector = clauses[0];
  const sameOrigin = clauses[1];
  assert.equal(isRecord(selector) && selector.selector_matches, "a.directory-link");
  assert.equal(isRecord(sameOrigin) && sameOrigin.href_matches, "/*");
  const excluded: string[] = [];
  for (const clause of clauses) {
    if (!isRecord(clause) || !isRecord(clause.not)) continue;
    const href = clause.not.href_matches;
    assert.equal(typeof href, "string");
    if (typeof href === "string") excluded.push(href);
  }
  for (const path of privatePaths) {
    assert.ok(excluded.includes(path), path);
    assert.ok(excluded.includes(`${path}/*`), `${path}/*`);
  }
  assert.equal(excluded.length, privatePaths.length * 2);
  assert.equal(clauses.length, 2 + excluded.length);
});
