import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

function read(path) {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
}

const publicHomePages = [
  "apps/home/src/app/page.tsx",
  "apps/home/src/app/about/page.tsx",
  "apps/home/src/app/cli/page.tsx",
  "apps/home/src/app/now/page.tsx",
  "apps/home/src/app/uses/page.tsx",
  "apps/home/src/app/resume/page.tsx",
];

test("public home pages do not read the session or opt into dynamic rendering", () => {
  const layout = read("apps/home/src/app/layout.tsx");
  const shell = read("apps/home/src/app/home-shell.tsx");
  assert.doesNotMatch(layout, /export const dynamic/);
  assert.doesNotMatch(layout, /readCurrentSession|readVerifiedSession|cookies\(/);
  assert.match(shell, /session=\{\{ kind: "discover" \}\}/);
  for (const path of publicHomePages) {
    const source = read(path);
    assert.doesNotMatch(source, /export const dynamic\s*=\s*"force-dynamic"/, path);
    assert.doesNotMatch(source, /readCurrentSession|readVerifiedSession|cookies\(/, path);
  }
  assert.doesNotMatch(read("apps/home/src/app/page.tsx"), /signedIn=\{false\}/);
  assert.doesNotMatch(read("apps/home/src/app/home-directory.tsx"), /useDiscoveredSignedIn|signedIn/);
  assert.match(read("apps/home/src/app/page.tsx"), /<HomeContent posts=\{posts\} \/>/);
});

test("public blog pages are ISR and do not read the session", () => {
  const layout = read("apps/content/src/app/(site)/layout.tsx");
  const shell = read("apps/content/src/app/(site)/content-shell.tsx");
  assert.doesNotMatch(layout, /export const dynamic/);
  assert.doesNotMatch(layout, /readCurrentSession|readVerifiedSession|cookies\(/);
  assert.match(shell, /session=\{\{ kind: "discover" \}\}/);
  for (const path of [
    "apps/content/src/app/(site)/blog/page.tsx",
    "apps/content/src/app/(site)/blog/[slug]/page.tsx",
    "apps/content/src/app/(site)/til/page.tsx",
  ]) {
    const source = read(path);
    assert.match(source, /export const revalidate = 3600;/, path);
    assert.doesNotMatch(source, /force-dynamic/, path);
    assert.doesNotMatch(source, /readCurrentSession|readVerifiedSession|cookies\(/, path);
  }
  assert.match(read("apps/content/src/app/(site)/blog/[slug]/page.tsx"), /generateStaticParams/);
  assert.match(read("apps/content/src/revalidate-blog.ts"), /revalidatePath\("\/blog"/);
  assert.match(read("apps/home/src/app/api/revalidate/route.ts"), /revalidatePath\("\/"\)/);
});

test("private routes stay dynamic and server-checked", () => {
  const login = read("apps/home/src/app/login/page.tsx");
  const admin = read("apps/home/src/app/admin/page.tsx");
  assert.match(login, /export const dynamic = "force-dynamic"/);
  assert.match(admin, /export const dynamic = "force-dynamic"/);
  assert.match(admin, /requireOwnerSession\("\/admin"\)/);
  const security = read("apps/home/src/app/account/security/page.tsx");
  assert.match(security, /export const dynamic = "force-dynamic"/);
  assert.match(security, /requireSession\("\/account\/security"\)/);
  assert.match(read("apps/home/src/app/api/session/route.ts"), /export const dynamic = "force-dynamic"/);
  assert.match(read("apps/content/src/app/api/session/route.ts"), /export const dynamic = "force-dynamic"/);
  assert.match(read("apps/home/src/app/page.tsx"), /export const revalidate = 600;/);
  assert.match(read("packages/auth/src/session-status.ts"), /Cache-Control": "private, no-store"/);
  assert.match(read("packages/auth/src/session-status.ts"), /Vary: "Cookie"/);
  for (const path of ["notes", "journal"]) {
    const index = read(`apps/content/src/app/(site)/${path}/page.tsx`);
    const detail = read(`apps/content/src/app/(site)/${path}/[slug]/page.tsx`);
    assert.match(index, /export const dynamic = "force-dynamic"/, path);
    assert.match(index, /requireSectionSession/, path);
    assert.match(detail, /export const dynamic = "force-dynamic"/, `${path} detail`);
    assert.match(detail, /requireSectionSession/, `${path} detail`);
  }
  assert.match(read("apps/content/src/proxy.ts"), /isCmsDocument/);
  assert.match(read("apps/home/src/proxy.ts"), /protectPrefixes/);
});
