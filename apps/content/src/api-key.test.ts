import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { decideAgentAuth, hashApiKey, isApiKeyToken, mintApiKey, type StoredApiKey } from "./api-key";
import { apiKeyFromSave, shownApiKey } from "./admin/shown-api-key";

test("a minted key is stored as sha256 and the hash does not contain the token", () => {
  const minted = mintApiKey();
  assert.equal(isApiKeyToken(minted.token), true);
  assert.equal(minted.token.startsWith(minted.prefix), true);
  assert.equal(minted.prefix.length < minted.token.length, true);
  assert.equal(minted.tokenHash, createHash("sha256").update(minted.token).digest("hex"));
  assert.equal(minted.tokenHash.includes(minted.token), false);
  assert.equal(minted.tokenHash.includes("_"), false);
  const again = hashApiKey(minted.token);
  assert.equal(again, minted.tokenHash);
});

test("a revoked key and an unknown key are rejected and the decision omits the token", () => {
  const minted = mintApiKey();
  const stored: StoredApiKey = {
    id: 3,
    name: "Agent",
    prefix: minted.prefix,
    revoked: false,
    scopes: ["blog"],
    tokenHash: minted.tokenHash,
  };
  const ok = decideAgentAuth({ authorization: `Bearer ${minted.token}`, match: stored });
  assert.deepEqual(ok, { kind: "key", id: 3, scopes: ["blog"] });
  const revoked = decideAgentAuth({ authorization: `Bearer ${minted.token}`, match: { ...stored, revoked: true } });
  assert.deepEqual(revoked, { kind: "rejected" });
  const unknown = decideAgentAuth({ authorization: `Bearer ${minted.token}`, match: undefined });
  assert.deepEqual(unknown, { kind: "rejected" });
  const anonymous = decideAgentAuth({ authorization: null, match: undefined });
  assert.deepEqual(anonymous, { kind: "anonymous" });
  const otherScheme = decideAgentAuth({ authorization: "JWT session", match: stored });
  assert.deepEqual(otherScheme, { kind: "anonymous" });
  assert.equal(JSON.stringify(revoked).includes(minted.token), false);
  assert.equal(JSON.stringify(unknown).includes(minted.token), false);
});

test("a create response supplies the key for that row only", () => {
  const minted = mintApiKey();
  const update = { operation: "create", entitySlug: "api-keys", doc: { id: 4, token: minted.token } };
  assert.equal(apiKeyFromSave({ documentId: 4, update }), minted.token);
  assert.equal(apiKeyFromSave({ documentId: 5, update }), null);
  assert.equal(apiKeyFromSave({ documentId: 4, update: { operation: "update", entitySlug: "api-keys", doc: { id: 4, token: minted.token } } }), null);
});

test("the admin field shows a key once and then the remembered copy", () => {
  const minted = mintApiKey();
  assert.equal(shownApiKey(minted.token, null), minted.token);
  assert.equal(shownApiKey(undefined, minted.token), minted.token);
  assert.equal(shownApiKey(undefined, null), null);
  assert.equal(shownApiKey("not-a-key", minted.token), minted.token);
});
