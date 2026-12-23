import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import {
  cliAgentFacts,
  cliAgentIntro,
  cliCommands,
  cliDescription,
  cliEnv,
  cliExitCodes,
  cliFamilies,
  cliInstall,
  cliAgentGroups,
  cliIntroSecond,
  cliLocalUrl,
  cliQuickstartLead,
  cliReferenceLead,
  cliStepEnv,
  cliStepEnvFollow,
  cliStepFailure,
  cliStepFirst,
  cliStepInstall,
  cliStepInstallFollow,
  cliStepKey,
  cliStepKeySave,
  cliStepSuccess,
  cliTaskGroups,
  cliTasksLead,
  cliToc,
  repeatsHeading,
  type CliTocSection,
} from "./cli/cli-reference";

const bin = fileURLToPath(new URL("../../../../packages/content/src/bin.ts", import.meta.url));

function help(args: readonly string[]): string {
  const result = spawnSync(process.execPath, [bin, ...args, "--help"], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

function normalize(text: string): string {
  return text.replaceAll("`", "");
}

function sourcesNever(text: string): number {
  return (text.match(/does not print the key|never prints the key/g) ?? []).length;
}

function linksOf(section: CliTocSection): readonly { readonly ariaLabel: string; readonly id: string }[] {
  if (section.kind === "links") return section.links;
  return section.groups.flatMap((group) => group.links);
}

test("the page copy matches snicol --help and the content README", () => {
  const root = help([]);
  const readme = normalize(readFileSync(new URL("../../../../packages/content/README.md", import.meta.url), "utf8"));
  assert.equal(root.split("\n")[0], cliDescription);
  assert.equal(
    cliDescription,
    "snicol creates, updates, lists, and gets blog posts, notes, journal entries, the Now page, and Today I Learned notes on snicol.com.",
  );
  assert.equal(cliIntroSecond, "Use it from your terminal. An API key from the CMS authorizes each call.");
  assert.equal(
    cliQuickstartLead,
    "These four steps install the command, create a key, set the environment, and list the blog posts.",
  );
  assert.equal(cliStepInstall, "From this repo, with Node 22.23.5 or later:");
  assert.equal(
    cliStepInstallFollow,
    "The bin name is snicol. The examples on this page write snicol for node packages/content/src/bin.ts.",
  );
  assert.equal(
    cliStepKey,
    "Sign in as an admin and open /cms/collections/api-keys. Create a key. Give it a name and at least one scope. For the first command below, include the blog scope. Blog read is on for a new key, so list works when the key has the blog scope. Journal read and journal update start off.",
  );
  assert.equal(
    cliStepKeySave,
    'Save the key. The page shows the key once, with the line "Copy the key now. This page shows it once." Copy it before you leave. The server stores a hash and a short prefix, not the key. A revoked key receives 401 on every call.',
  );
  assert.equal(
    cliStepEnv,
    `SNICOL_CONTENT_URL is the site origin, such as https://snicol.com. For a local content server, use ${cliLocalUrl}. SNICOL_CONTENT_TOKEN is the API key you just copied. These values are placeholders, not a working key:`,
  );
  assert.equal(
    cliStepEnvFollow,
    "If either variable is missing, snicol names the missing variable and exits. It does not print the key. A missing URL exits 2. A missing token exits 3.",
  );
  assert.equal(
    cliStepFailure,
    "If something is wrong, snicol prints a short error to stderr and exits with a code. 2 is a usage error. 3 is an auth error: a missing or revoked key, a 401, or a 403. 4 is any other non-2xx status, a redirect, or a network error. 1 is an unexpected internal error. The page lists every code in Exit codes under For agents.",
  );
  assert.equal(
    cliStepSuccess,
    "If it worked, the command prints a JSON array and exits 0. Each item has an id, title, slug, excerpt, and body. The list has at most 100 results. If there are no posts yet, the array is empty.",
  );
  assert.equal(cliStepFirst, "List the blog posts. This checks the URL, the key, and the blog scope, and it does not create anything.");
  assert.equal(
    cliTasksLead,
    "Create a blog post, then a note, then a journal entry. Then edit, list, and get a post or a note.",
  );
  assert.equal(
    cliReferenceLead,
    "Every flag, usage line, and example below is from snicol --help. If the README and --help disagree, --help wins.",
  );
  assert.deepEqual(cliAgentIntro, [
    "This section is for calling snicol from a program or an agent.",
    "It describes only behavior that ships.",
  ]);
  assert.ok(root.includes("SNICOL_CONTENT_TOKEN   API key from /cms, such as sk_live_xxx"));
  assert.ok(root.includes("SNICOL_CONTENT_URL     Site origin, such as https://snicol.com"));
  assert.ok(readme.includes(cliInstall));
  assert.ok(readme.includes(cliEnv));
  assert.ok(readme.includes(cliLocalUrl));
  const configSentence = "It reads two environment variables and does not read a config file.";
  const introAt = readme.indexOf(
    "snicol creates, updates, lists, and gets blog posts, notes, journal entries, the Now page, and Today I Learned notes on snicol.com.",
  );
  const configAt = readme.indexOf(configSentence);
  assert.ok(introAt >= 0 && configAt > introAt);
  assert.ok(configAt < readme.indexOf("SNICOL_CONTENT_URL"));
  assert.ok(readme.includes("--id <id> is the numeric id from list or get."));
  assert.ok(readme.includes("the journal scope and"));
  assert.ok(readme.includes("Node 22.23.5 or later"));
  assert.equal(readme.includes("22.18"), false);
  assert.equal(sourcesNever(readme), 1);
  assert.equal(cliEnv.includes("sk_live_xxx"), true);
  assert.equal(/sk_live_[a-z0-9]{8,}/i.test(`${cliEnv}\n${readme}`), false);
  for (const family of cliFamilies) {
    for (const sentence of family.scope) assert.ok(root.includes(sentence), sentence);
  }
  const agentLines = (root.split("For agents\n")[1] ?? "").split("Exit codes")[0]
    ?.split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const facts = new Set<string>(cliAgentFacts);
  for (const line of agentLines ?? []) assert.equal(facts.has(line), true, line);
  for (const fact of cliAgentFacts) assert.ok(root.includes(fact) || readme.includes(fact), fact);
  for (const row of cliExitCodes) assert.ok(root.includes(`  ${row.code}  ${row.text}`), row.text);
  assert.equal(cliCommands.length, 18);
  for (const command of cliCommands) {
    const stdout = help(command.args);
    assert.equal(stdout.split("\n")[0], command.purpose, command.heading);
    assert.ok(stdout.includes(command.usage), `${command.heading} usage`);
    for (const flag of command.flags) assert.ok(stdout.includes(`  ${flag}`), `${command.heading} ${flag}`);
    if (command.note) assert.ok(stdout.includes(command.note), command.heading);
    for (const line of command.body ?? []) assert.ok(stdout.includes(line), `${command.heading} ${line}`);
    if (command.example) assert.ok(stdout.includes(command.example), command.heading);
    else assert.equal(stdout.includes("\nExample\n"), false, command.heading);
    assert.equal(stdout.includes("sk_live_"), false, command.heading);
    if (command.args[1] === "create" || command.args[1] === "update") {
      assert.match(command.usage, /--file <path>/);
      assert.match(command.usage, /\[--json\]/);
    }
    if (command.args[1] === "list" || command.args[1] === "get") {
      assert.match(command.usage, /\[--json\]/);
      assert.equal(command.usage.includes("--file"), false);
    }
    if (command.args[1] === "create") assert.equal(command.usage.includes("--id"), false);
  }
});

test("tasks, the TOC, and the page stay inside the shipped command set", () => {
  const page = readFileSync(new URL("./cli/page.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("./cli/cli.module.css", import.meta.url), "utf8");
  const sources = ["page.tsx", "cli-reference.ts", "cli-toc.tsx", "copy-code.tsx", "cli.module.css"]
    .map((name) => readFileSync(new URL(`./cli/${name}`, import.meta.url), "utf8"))
    .join("\n");
  assert.match(page, /<SitePageHeader[\s\S]*title="CLI"/);
  assert.match(page, /crumbTrail\(routeCrumb\("\/cli", "current"\)\)/);
  assert.match(page, /pageHeaderLabel\("\/cli"\)/);
  assert.doesNotMatch(page, /subtitle=/);
  assert.equal(sources.includes("pending row 135"), false);
  assert.equal(/sk_live_(?!xxx\b)/i.test(sources), false);
  assert.equal(css.includes("section:first-child > h2"), false);
  assert.match(css, /\.reading h2 \{[^}]*margin-top: var\(--snicol-space-12\)/);
  assert.match(css, /\.reading h3 \{[^}]*font-size: var\(--snicol-text-xl\)/);
  assert.match(css, /\.reading h2,\s*\.reading h3,\s*\.reading h4 \{[^}]*scroll-margin-top:/);
  assert.match(css, /\.reading h4 \{[^}]*margin-top: var\(--snicol-space-6\)/);
  assert.match(css, /\.reading h4 \{[^}]*font-size: var\(--snicol-text-xl\)/);
  assert.match(css, /min-height: 44px/);
  assert.match(css, /overflow-x: auto/);
  assert.match(css, /@media \(min-width: 768px\) \{[^}]*white-space: pre-wrap;/);
  assert.match(css, /@media \(min-width: 768px\) \{[^}]*overflow-wrap: normal;/);
  assert.match(css, /@media \(min-width: 80rem\) \{[\s\S]*overflow: visible;/);
  assert.match(css, /top:\s*min\(\s*calc\(var\(--snicol-bar-height\) \+ var\(--snicol-space-4\)\),\s*calc\(100dvh - var\(--toc-block, 0px\)\)\s*\)/);
  assert.doesNotMatch(css, /max-height:/);
  assert.doesNotMatch(css, /overflow:\s*auto/);
  assert.doesNotMatch(css, /overflow-wrap: anywhere/);
  assert.match(css, /\.reading \.meta \{[^}]*margin-bottom: var\(--snicol-space-2\)/);
  assert.match(css, /\.tocGroup \{[^}]*align-items: baseline;/);
  assert.match(css, /\.tocBranch > \.tocLabel \{[^}]*margin-top: var\(--snicol-space-4\);/);
  assert.match(css, /@media \(min-width: 80rem\) \{[\s\S]*line-height: calc\(9 \/ 7\);/);
  assert.match(css, /@media \(min-width: 80rem\) \{[\s\S]*\.toc > \* \+ \* \{[^}]*margin-top: var\(--snicol-space-6\);/);
  assert.match(page, /<h2 id="cli-tasks">Tasks<\/h2>/);
  assert.match(page, /<h3 id=\{`tasks-\$\{group\.id\}`\}>/);
  assert.match(page, /<h4 id=\{task\.id\}>/);
  assert.match(page, /<h4 id=\{command\.id\}>/);
  assert.match(page, /<h3 id=\{`reference-\$\{family\.id\}`\}>/);
  assert.match(page, /<h3 id=\{group\.id\}>/);
  assert.doesNotMatch(page, /<h2 id=\{`tasks-/);
  assert.doesNotMatch(page, /<h2 id=\{`reference-/);
  assert.doesNotMatch(page, /<h3 id=\{task\.id\}>/);
  assert.doesNotMatch(page, /<h3 id=\{command\.id\}>/);
  assert.deepEqual(
    cliAgentGroups.map((group) => group.heading),
    ["Pass the body", "Read the output", "Handle errors", "Exit codes"],
  );
  assert.equal(repeatsHeading("List blog posts", "List blog posts."), true);
  assert.equal(repeatsHeading("Get a blog post", "Get one blog post."), true);
  assert.equal(repeatsHeading("Get a note", "Get one note."), true);
  assert.equal(repeatsHeading("Edit a blog post", "Change a blog post that already exists."), false);
  assert.equal(page.includes("Those commands are in Command reference."), false);
  assert.equal(page.includes("What already ships"), false);
  assert.equal((sources.match(/does not print the key|never prints the key/g) ?? []).length, 1);
  assert.deepEqual(
    cliAgentGroups.find((group) => group.id === "cli-exit-codes")?.facts,
    ["snicol exits with one of these codes."],
  );
  assert.equal(
    cliAgentGroups.some((group) =>
      group.facts.some((fact) => fact === "snicol never prompts. A missing flag is a usage error, exit 2."),
    ),
    true,
  );
  assert.equal(cliAgentGroups.some((group) => group.id === "cli-exit-codes"), true);
  assert.match(page, /<h3 id=\{group\.id\}>/);
  assert.match(page, /href="#cli-exit-codes"/);
  const toc = readFileSync(new URL("./cli/cli-toc.tsx", import.meta.url), "utf8");
  assert.match(toc, /addEventListener\("hashchange", update\)/);
  assert.match(toc, /scrollMarginTop/);
  assert.match(toc, /heading\.getBoundingClientRect\(\)\.top <= margin \+ 1/);
  const markers = ["cli-quickstart", "cli-install", "cli-api-key", "cli-setup", "cli-first-command", "Tasks", "cli-reference", "cli-agents"];
  let at = -1;
  for (const marker of markers) {
    const next = page.indexOf(marker, at + 1);
    assert.ok(next > at, marker);
    at = next;
  }
  const keyStep = page.slice(page.indexOf('id="cli-api-key"'), page.indexOf('id="cli-setup"'));
  assert.equal(keyStep.includes("CodeBlock"), false);
  assert.equal(cliTaskGroups.find((group) => group.id === "journal")?.tasks.map((task) => task.short).join(), "create");
  const labels: string[] = [];
  for (const section of cliToc) {
    if (section.kind === "groups") {
      for (const link of linksOf(section)) labels.push(link.ariaLabel);
    }
  }
  assert.equal(new Set(labels).size, labels.length);
  assert.equal(cliToc.map((section) => section.label).join("|"), "Quickstart|Tasks|Reference|For agents");
  const journalTasks = cliToc.find((section) => section.label === "Tasks");
  assert.equal(journalTasks?.kind, "groups");
  if (journalTasks?.kind === "groups") {
    assert.deepEqual(
      journalTasks.groups.find((group) => group.label === "Journal entries")?.links.map((link) => link.short),
      ["create"],
    );
  }
});

test("the /cli heading outline does not skip a level", () => {
  const outline: { readonly level: number; readonly id: string; readonly text: string }[] = [
    { level: 1, id: "page-title", text: "CLI" },
    { level: 2, id: "cli-quickstart", text: "Quickstart" },
    { level: 3, id: "cli-install", text: "1. Install" },
    { level: 3, id: "cli-api-key", text: "2. Get an API key" },
    { level: 3, id: "cli-setup", text: "3. Set the environment" },
    { level: 3, id: "cli-first-command", text: "4. Run a first command" },
    { level: 2, id: "cli-tasks", text: "Tasks" },
  ];
  for (const group of cliTaskGroups) {
    outline.push({ level: 3, id: `tasks-${group.id}`, text: group.title });
    for (const task of group.tasks) outline.push({ level: 4, id: task.id, text: task.heading });
  }
  outline.push({ level: 2, id: "cli-reference", text: "Command reference" });
  for (const family of cliFamilies) {
    outline.push({ level: 3, id: `reference-${family.id}`, text: family.title });
    for (const command of cliCommands) {
      if (command.family === family.id) outline.push({ level: 4, id: command.id, text: command.heading });
    }
  }
  outline.push({ level: 2, id: "cli-agents", text: "For agents" });
  for (const group of cliAgentGroups) outline.push({ level: 3, id: group.id, text: group.heading });

  let previous = 0;
  for (const heading of outline) {
    assert.ok(heading.level <= previous + 1, `${heading.text} skips to h${heading.level}`);
    previous = heading.level;
  }
  for (let index = 0; index < outline.length; index += 1) {
    const heading = outline[index];
    if (heading?.level !== 2) continue;
    assert.equal(outline[index + 1]?.level, 3, `${heading.text} has no child`);
  }
  const ids = new Set(outline.map((heading) => heading.id));
  for (const section of cliToc) {
    for (const link of linksOf(section)) {
      assert.equal(ids.has(link.id), true, link.id);
      const heading = outline.find((item) => item.id === link.id);
      assert.ok(heading !== undefined && heading.level >= 2 && heading.level <= 4, link.id);
    }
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

test("the TOC exposes full names and unique short labels", () => {
  const { unmount } = render(
    <CliToc
      branchClassName="branch"
      fullClassName="full"
      groupClassName="group"
      labelClassName="label"
      linkClassName="link"
      navClassName="toc"
      sections={cliToc}
      shortClassName="short"
    />,
  );
  const toc = screen.getByRole("navigation", { name: "On this page" });
  const full = [...toc.querySelectorAll('[data-cli-toc-variant="full"] a')].map((link) => link.textContent);
  const short = [...toc.querySelectorAll('[data-cli-toc-variant="short"] a')];
  assert.ok(full.includes("1. Install"));
  assert.ok(full.includes("snicol blog create"));
  assert.equal(full.filter((label) => label === "snicol journal update").length, 1);
  assert.equal(short.some((link) => link.textContent === "create" && link.getAttribute("aria-label") === "Create a blog post"), true);
  assert.equal(
    short.some((link) => link.textContent === "create" && link.getAttribute("aria-label") === "snicol blog create"),
    true,
  );
  const aria = short.map((link) => link.getAttribute("aria-label"));
  assert.equal(new Set(aria).size, aria.length);
  unmount();
});

test("the TOC follows the last heading at or above the scroll margin", async () => {
  const margin = 80;
  const tops = new Map<string, number>([
    ["a", 200],
    ["b", 400],
    ["c", 700],
  ]);
  for (const id of tops.keys()) {
    const heading = document.createElement("h2");
    heading.id = id;
    heading.style.scrollMarginTop = `${margin}px`;
    heading.getBoundingClientRect = () => new dom.window.DOMRect(0, tops.get(id) ?? 0, 100, 20);
    document.body.appendChild(heading);
  }
  const { unmount } = render(
    <CliToc
      branchClassName="branch"
      fullClassName="full"
      groupClassName="group"
      labelClassName="label"
      linkClassName="link"
      navClassName="toc"
      sections={[
        {
          kind: "links",
          label: "Quickstart",
          links: [
            { id: "a", full: "A", short: "A", ariaLabel: "A" },
            { id: "b", full: "B", short: "B", ariaLabel: "B" },
            { id: "c", full: "C", short: "C", ariaLabel: "C" },
          ],
        },
      ]}
      shortClassName="short"
    />,
  );
  const current = () => document.querySelector("[aria-current='true']")?.getAttribute("href");
  assert.equal(current(), undefined);
  tops.set("a", 40);
  tops.set("b", 70);
  tops.set("c", 400);
  await act(async () => {
    window.dispatchEvent(new Event("scroll"));
  });
  assert.equal(current(), "#b");
  tops.set("c", margin);
  await act(async () => {
    window.dispatchEvent(new Event("hashchange"));
  });
  assert.equal(current(), "#c");
  unmount();
  for (const id of tops.keys()) document.getElementById(id)?.remove();
});

test("the copy control shows Copied only after a successful copy", async () => {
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

  Object.defineProperty(dom.window.navigator, "clipboard", { configurable: true, value: undefined });
  dom.window.document.execCommand = () => false;
  await act(async () => {
    button.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
  });
  assert.equal(button.textContent, "Copy");

  const selected: string[] = [];
  dom.window.document.execCommand = () => {
    selected.push(dom.window.document.querySelector("textarea")?.value ?? "");
    return true;
  };
  await act(async () => {
    button.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
  });
  assert.deepEqual(selected, [cliInstall]);
  assert.equal(button.textContent, "Copied");
});
