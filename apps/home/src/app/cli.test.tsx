import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import {
  cliCommands,
  cliDescription,
  cliEnv,
  cliFamilies,
  cliInstall,
  cliLocalUrl,
} from "./cli/cli-reference";

const bin = fileURLToPath(new URL("../../../../packages/content/src/bin.ts", import.meta.url));

function help(args: readonly string[]): string {
  const result = spawnSync(process.execPath, [bin, ...args, "--help"], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

test("the page copy matches snicol --help and the content README", () => {
  const root = help([]);
  const readme = readFileSync(new URL("../../../../packages/content/README.md", import.meta.url), "utf8");
  assert.equal(root.split("\n")[0], cliDescription);
  assert.ok(root.includes("SNICOL_CONTENT_TOKEN   API key from /cms, such as sk_live_xxx"));
  assert.ok(root.includes("SNICOL_CONTENT_URL     Site origin, such as https://snicol.com"));
  assert.ok(readme.includes(cliInstall));
  assert.ok(readme.includes(cliEnv));
  assert.ok(readme.includes(cliLocalUrl));
  assert.equal(cliEnv.includes("sk_live_xxx"), true);
  assert.equal(/sk_live_[a-z0-9]{8,}/i.test(`${cliEnv}\n${readme}`), false);
  for (const family of cliFamilies) {
    for (const sentence of family.scope) assert.ok(root.includes(sentence), sentence);
    assert.ok(readme.includes(`\`${family.id}\` is ${family.kind}`), family.id);
  }
  assert.equal(cliCommands.length > 5, true);
  const detail = (id: string, syntax: string) =>
    cliCommands.find((command) => command.id === id)?.flags.find((flag) => flag.syntax === syntax)?.detail;
  assert.equal(detail("snicol-blog-create", "--excerpt <text>"), "Required for blog create.");
  assert.ok(root.includes("Required for blog create."));
  for (const id of ["snicol-blog-create", "snicol-note-create", "snicol-journal-create"]) {
    assert.equal(detail(id, "--body <text>"), "Required for create.", id);
  }
  assert.equal(detail("snicol-note-create", "--excerpt <text>"), "");
  assert.equal(detail("snicol-journal-create", "--excerpt <text>"), "");
  for (const command of cliCommands) {
    const stdout = help(command.args);
    assert.equal(stdout.split("\n")[0], command.purpose, command.heading);
    assert.ok(stdout.includes(command.usage), command.heading);
    for (const flag of command.flags) assert.ok(stdout.includes(flag.syntax), `${command.heading} ${flag.syntax}`);
    if (command.note) assert.ok(stdout.includes(command.note), command.heading);
    if (command.example) assert.ok(stdout.includes(command.example), command.heading);
    assert.equal(stdout.includes("sk_live_"), false, command.heading);
  }
});

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/cli" });
const restore = new Map<string, unknown>();
for (const [key, value] of Object.entries({
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  Event: dom.window.Event,
  getComputedStyle: dom.window.getComputedStyle,
  requestAnimationFrame: (callback: FrameRequestCallback) => setTimeout(() => callback(Date.now()), 0),
  cancelAnimationFrame: (handle: number) => clearTimeout(handle),
})) {
  restore.set(key, (globalThis as Record<string, unknown>)[key]);
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
}

const { act, cleanup, render, screen } = await import("@testing-library/react");
const { CopyCode } = await import("./cli/copy-code");
const { CliToc } = await import("./cli/cli-toc");

after(() => {
  cleanup();
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  dom.window.close();
});

test("the CLI page lists every shipped command and a copy control on each block", async () => {
  const page = readFileSync(new URL("./cli/page.tsx", import.meta.url), "utf8");
  const copySource = readFileSync(new URL("./cli/copy-code.tsx", import.meta.url), "utf8");
  assert.match(page, /<SitePageHeader[\s\S]*title="CLI"/);
  assert.match(page, /pageHeaderLabel\("\/cli"\)/);
  assert.doesNotMatch(page, /subtitle=/);
  assert.match(page, /cliCommands/);
  assert.match(page, /data-cli-code/);
  assert.match(copySource, /data-cli-copy/);
  assert.equal(/sk_live_[a-z0-9]{8,}/i.test(`${page}\n${copySource}`), false);

  const { unmount } = render(
    <CliToc
      linkClassName="link"
      links={cliCommands.map((command) => ({ id: command.id, label: command.heading }))}
      listClassName="list"
      navClassName="toc"
    />,
  );
  const toc = screen.getByRole("navigation", { name: "On this page" });
  assert.deepEqual(
    [...toc.querySelectorAll("a")].map((link) => link.textContent),
    cliCommands.map((command) => command.heading),
  );
  unmount();

  render(<CopyCode className="copy" text={cliInstall} />);
  const button = screen.getByRole("button", { name: "Copy code" });
  assert.equal(button.textContent, "Copy");
  const written: string[] = [];
  Object.defineProperty(dom.window.navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: async (value: string) => {
        written.push(value);
      },
    },
  });
  await act(async () => {
    button.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
  });
  assert.deepEqual(written, [cliInstall]);
  assert.equal(button.textContent, "Copied");
  assert.equal(button.getAttribute("aria-label"), "Copied");
});
