import { parseArgs } from "node:util";
import { nowTilHelp, nowTilHelpText, printNowTil, runNowOrTil } from "./cli-now-til.ts";

const collections = ["blog", "note", "journal"] as const;
const commands = ["create", "update", "list", "get"] as const;

type CollectionName = (typeof collections)[number];
type CommandName = (typeof commands)[number];

type RunIO = {
  readonly argv: readonly string[];
  readonly env: NodeJS.ProcessEnv;
  readonly fetch: typeof fetch;
  readonly readFile: (path: string) => Promise<string>;
  readonly stderr: (text: string) => void;
  readonly stdin: {
    readonly isTTY: boolean;
    read: () => Promise<string>;
  };
  readonly stdout: (text: string) => void;
};

type DocumentView = {
  readonly id: number;
  readonly title: string;
  readonly slug: string;
  readonly excerpt: string | null;
  readonly body: string;
};

type FailureCode = "api" | "auth" | "internal" | "usage";

type Failure = {
  readonly code: FailureCode;
  readonly message: string;
  readonly status: number | null;
};

type CallResult = { readonly kind: "ok"; readonly status: number; readonly value: unknown } | { readonly kind: "error"; readonly failure: Failure };

type LoadedBody = { readonly kind: "absent" } | { readonly kind: "empty" } | { readonly kind: "text"; readonly text: string } | { readonly kind: "error"; readonly failure: Failure };

export const exitSuccess = 0;
export const exitInternal = 1;
export const exitUsage = 2;
export const exitAuth = 3;
export const exitApi = 4;

function exitFor(code: FailureCode): number {
  switch (code) {
    case "internal":
      return exitInternal;
    case "usage":
      return exitUsage;
    case "auth":
      return exitAuth;
    case "api":
      return exitApi;
    default: {
      const unreachable: never = code;
      return unreachable;
    }
  }
}

function usage(message: string): Failure {
  return { code: "usage", message, status: null };
}

function isCollection(value: string): value is CollectionName {
  return collections.some((collection) => collection === value);
}

function isCommand(value: string): value is CommandName {
  return commands.some((command) => command === value);
}

function collectionSlug(collection: CollectionName): "journal" | "notes" | "posts" {
  switch (collection) {
    case "blog":
      return "posts";
    case "note":
      return "notes";
    case "journal":
      return "journal";
    default: {
      const unreachable: never = collection;
      return unreachable;
    }
  }
}

export function lexicalFromText(text: string) {
  const paragraphs = text.split(/\n{2,}/).filter((part) => part.length > 0);
  const blocks = (paragraphs.length > 0 ? paragraphs : [text]).map((paragraph) => ({
    children: [{ text: paragraph, type: "text", version: 1 }],
    direction: "ltr",
    format: "",
    indent: 0,
    type: "paragraph",
    version: 1,
  }));
  return {
    root: {
      children: blocks,
      direction: "ltr",
      format: "",
      indent: 0,
      type: "root",
      version: 1,
    },
  };
}

function textFromNode(node: unknown): string {
  if (typeof node !== "object" || node === null) return "";
  if ("text" in node && typeof node.text === "string") return node.text;
  if (!("children" in node) || !Array.isArray(node.children)) return "";
  return node.children.map(textFromNode).join("");
}

export function textFromLexical(value: unknown): string {
  if (typeof value !== "object" || value === null || !("root" in value)) return "";
  const { root } = value;
  if (typeof root !== "object" || root === null || !("children" in root) || !Array.isArray(root.children)) return "";
  return root.children
    .map(textFromNode)
    .filter((part) => part.length > 0)
    .join("\n\n");
}

const journalReadDenied = `List and get need the journal scope and journal read. Without both, the server returns 403. snicol exits ${exitAuth}.`;
const journalUpdateDenied = `Update needs the journal scope and journal update. Without both, the server returns 403. snicol exits ${exitAuth}.`;

function journalNote(): string {
  return `List and get need the journal scope and journal read. Update needs the journal scope and journal update. Without both, the server returns 403. snicol exits ${exitAuth}.`;
}

function subject(collection: CollectionName, plural: boolean): string {
  switch (collection) {
    case "blog":
      return plural ? "blog posts" : "a blog post";
    case "note":
      return plural ? "notes" : "a note";
    case "journal":
      return plural ? "journal entries" : "a journal entry";
    default: {
      const unreachable: never = collection;
      return unreachable;
    }
  }
}

function exitCodeLines(): readonly string[] {
  return [
    "Exit codes",
    "snicol exits with one of these codes.",
    `  ${exitSuccess}  Success.`,
    `  ${exitInternal}  Unexpected internal error. A success response snicol cannot read, or a fault in snicol.`,
    `  ${exitUsage}  Usage error. Bad arguments, a missing flag, a bad URL, or an unreadable body file.`,
    `  ${exitAuth}  Auth error. A missing token, a revoked token, 401, or 403.`,
    `  ${exitApi}  API error. Another non-2xx status, a redirect, or a network error.`,
  ];
}

function helpText(collection?: CollectionName, command?: CommandName): string {
  if (!collection) {
    return [
      "snicol creates, updates, lists, and gets blog posts, notes, journal entries, the Now page, and Today I Learned notes on snicol.com.",
      "",
      "Usage",
      "  snicol <collection> <command> [options]",
      "  snicol --help",
      "",
      "Collections",
      "  blog      Posts. Create needs the blog scope. List and get need the blog scope and blog read. Update needs the blog scope and blog update.",
      "  note      Notes. Create needs the note scope. List and get need the note scope and note read. Update needs the note scope and note update.",
      "  journal   Journal entries. Create needs the journal scope. List and get need the journal scope and journal read. Update needs the journal scope and journal update.",
      `  ${nowTilHelp.now}`,
      `  ${nowTilHelp.til}`,
      "",
      "Commands",
      "  create",
      "  update",
      "  list",
      "  get",
      "",
      "Options",
      "  --title <text>       Required for create.",
      "  --slug <slug>        Lowercase letters, numbers, and hyphens.",
      "  --excerpt <text>     Required for blog create.",
      "  --date <YYYY-MM-DD>  Optional on create.",
      "  --body <text>        Required for create.",
      "  --file <path>        Read the body from a file.",
      "  --id <id>            Numeric id, from list or get.",
      "  --json               Print one JSON document.",
      "  --help",
      "",
      "--date is optional on create. Use YYYY-MM-DD. 2026-02-31 is a usage error, exit 2. Update, list, and get do not take --date. A blog post stores it as publishedAt at noon UTC. A note or a journal entry stores it as date at noon UTC.",
      "",
      "Environment",
      "  SNICOL_CONTENT_URL     Site origin, such as https://snicol.com",
      "  SNICOL_CONTENT_TOKEN   API key from /cms, such as sk_live_xxx",
      "",
      "An API key with the blog scope can create a post. List and get need the blog scope and blog read. Update needs the blog scope and blog update.",
      "An API key with the note scope can create a note. List and get need the note scope and note read. Update needs the note scope and note update.",
      "An API key with the journal scope can create a journal entry. List and get need the journal scope and journal read. Update needs the journal scope and journal update.",
      "A new key can read and update blog posts and notes when it has those scopes. Journal read and journal update start off.",
      "Without the scope and the toggle, the server returns 403.",
      "Create and revoke API keys at /cms/collections/api-keys while signed in as an admin.",
      "The CMS shows a new API key once. A revoked API key receives 401 on every call.",
      "list prints at most 100 results.",
      "",
      "For agents",
      "  snicol never prompts. A missing flag is a usage error, exit 2.",
      "  --body <text> sets the body. Piped stdin is ignored.",
      "  --body - reads stdin. A terminal stdin is a usage error.",
      "  --file <path> reads the file. Piped stdin is ignored.",
      "  Passing --body and --file together is a usage error. snicol reads neither source.",
      "  Create reads stdin when --body and --file are omitted and stdin is not a terminal.",
      "  Pass --body - to read stdin on update.",
      "  Success prints one JSON document on stdout with or without --json.",
      "  Create, update, and get print the record. List prints an array of at most 100 records.",
      "  With --json, an error is one JSON document on stderr and stdout is empty.",
      '  The error shape is {"error":{"code","message","status"}}.',
      "  code is usage, auth, api, or internal. status is an HTTP status, or null.",
      `  Journal list and get return 403 unless the key has the journal scope and journal read. Journal update returns 403 unless the key has the journal scope and journal update. snicol exits ${exitAuth}.`,
      "",
      ...exitCodeLines(),
      "",
    ].join("\n");
  }
  if (!command) {
    const lines = [
      `snicol ${collection} <command> [options]`,
      "",
      "Commands",
      "  create",
      "  update",
      "  list",
      "  get",
      "",
      `Run snicol ${collection} <command> --help for one command.`,
    ];
    if (collection === "journal") lines.push(journalNote());
    lines.push("");
    return lines.join("\n");
  }
  const usage = commandUsage(collection, command);
  const lines = [`${usage.summary}`, "", "Usage", `  ${usage.usage}`, "", "Options", ...usage.options.map((option) => `  ${option}`)];
  if (usage.note) lines.push("", usage.note);
  if (usage.body) lines.push("", "Body", ...usage.body.map((line) => `  ${line}`));
  if (usage.example) lines.push("", "Example", `  ${usage.example}`);
  lines.push("", "Environment", "  SNICOL_CONTENT_URL", "  SNICOL_CONTENT_TOKEN", "");
  return `${lines.join("\n")}\n`;
}

const bodyLines = [
  "--body <text> sets the body. Piped stdin is ignored.",
  "--body - reads stdin. A terminal stdin is a usage error.",
  "--file <path> reads the file. Piped stdin is ignored.",
  "Passing --body and --file together is a usage error.",
];

function commandUsage(collection: CollectionName, command: CommandName): {
  readonly summary: string;
  readonly usage: string;
  readonly options: readonly string[];
  readonly note?: string;
  readonly body?: readonly string[];
  readonly example?: string;
} {
  const options = ["--title <text>", "--slug <slug>", "--excerpt <text>", "--date <YYYY-MM-DD>", "--body <text>", "--file <path>", "--id <id>", "--json", "--help"];
  const dateFacts =
    "--date is optional on create. Use YYYY-MM-DD. 2026-02-31 is a usage error, exit 2. Update, list, and get do not take --date.";
  const blogDateNote = `${dateFacts} A blog post stores it as publishedAt at noon UTC.`;
  const noteDateNote = `${dateFacts} A note stores it as date at noon UTC.`;
  const journalDateNote = `${dateFacts} A journal entry stores it as date at noon UTC.`;
  const examples = {
    blog: {
      create: 'snicol blog create --title "Queueing theory" --slug queueing-theory --excerpt "Why queues grow." --body "The first paragraph."',
      get: "snicol blog get --slug queueing-theory",
      list: "snicol blog list",
      update: 'snicol blog update --slug queueing-theory --title "Queueing"',
    },
    journal: {
      create: 'snicol journal create --title "Tuesday" --slug tuesday --body "A private entry."',
    },
    note: {
      create: 'snicol note create --title "Pins" --slug pins --body "A private note."',
      get: "snicol note get --slug pins",
      list: "snicol note list",
      update: 'snicol note update --slug pins --excerpt "Pins and tags."',
    },
  } as const;
  switch (command) {
    case "create":
      return {
        summary: `Create ${subject(collection, false)}.`,
        usage:
          collection === "blog"
            ? "snicol blog create --title <text> --slug <slug> --excerpt <text> [--date <YYYY-MM-DD>] [--body <text> | --file <path>] [--json]"
            : `snicol ${collection} create --title <text> --slug <slug> [--date <YYYY-MM-DD>] [--body <text> | --file <path>] [--json]`,
        options: options.filter((option) => option !== "--id <id>"),
        note:
          collection === "blog"
            ? `--excerpt is required for a blog post. --body is the post text. ${blogDateNote}`
            : collection === "note"
              ? `--excerpt is optional. --body is the note text. ${noteDateNote}`
              : `--excerpt is optional. --body is the entry text. ${journalDateNote}`,
        body: [...bodyLines, "Omit --body and --file to read a piped stdin."],
        example: examples[collection].create,
      };
    case "update":
      return {
        summary: `Update ${subject(collection, false)}.`,
        usage: `snicol ${collection} update (--id <id> | --slug <slug>) [--title <text>] [--slug <slug>] [--excerpt <text>] [--body <text> | --file <path>] [--json]`,
        options: options.filter((option) => option !== "--date <YYYY-MM-DD>"),
        note:
          collection === "journal"
            ? `Pass --id or the current --slug, and at least one field to change. To change the slug, pass --id and the new --slug. ${journalUpdateDenied}`
            : "Pass --id or the current --slug, and at least one field to change. To change the slug, pass --id and the new --slug.",
        body: bodyLines,
        example: collection === "journal" ? undefined : examples[collection].update,
      };
    case "list":
      return {
        summary: `List ${subject(collection, true)}.`,
        usage: `snicol ${collection} list [--json]`,
        options: ["--json", "--help"],
        note: collection === "journal" ? `list prints at most 100 results. ${journalReadDenied}` : "list prints at most 100 results.",
        example: collection === "journal" ? undefined : examples[collection].list,
      };
    case "get":
      return {
        summary: `Get ${subject(collection, false)}.`,
        usage: `snicol ${collection} get (--id <id> | --slug <slug>) [--json]`,
        options: ["--id <id>", "--slug <slug>", "--json", "--help"],
        note: collection === "journal" ? journalReadDenied : undefined,
        example: collection === "journal" ? undefined : examples[collection].get,
      };
    default: {
      const unreachable: never = command;
      return unreachable;
    }
  }
}

function scrub(text: string, token: string | undefined): string {
  if (!token) return text;
  return text.split(token).join("<redacted>");
}

function wantsJson(argv: readonly string[]): boolean {
  return argv.some((arg) => arg === "--json" || arg.startsWith("--json="));
}

function contentBase(value: string): URL | { readonly error: string } {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return { error: "SNICOL_CONTENT_URL must be an http or https URL." };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { error: "SNICOL_CONTENT_URL must be an http or https URL." };
  }
  if (url.username.length > 0 || url.password.length > 0) {
    return { error: "SNICOL_CONTENT_URL must not include a username or a password." };
  }
  if (url.search.length > 0 || url.hash.length > 0) {
    return { error: "SNICOL_CONTENT_URL must not include a query or a hash." };
  }
  return url;
}

function endpoint(base: URL, path: string, query: Readonly<Record<string, string>>): URL {
  const url = new URL(base.origin);
  const prefix = base.pathname.replace(/\/$/, "");
  url.pathname = `${prefix}${path}`;
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
  return url;
}

function documentView(value: unknown): DocumentView | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  if (!("id" in value) || typeof value.id !== "number") return undefined;
  if (!("title" in value) || typeof value.title !== "string") return undefined;
  if (!("slug" in value) || typeof value.slug !== "string") return undefined;
  const excerpt = "excerpt" in value && typeof value.excerpt === "string" ? value.excerpt : null;
  const body = "content" in value ? textFromLexical(value.content) : "";
  return { id: value.id, title: value.title, slug: value.slug, excerpt, body };
}

function docOf(value: unknown): unknown {
  if (typeof value === "object" && value !== null && "doc" in value) return value.doc;
  return value;
}

function errorMessage(value: unknown): string | undefined {
  if (typeof value !== "object" || value === null || !("errors" in value) || !Array.isArray(value.errors)) return undefined;
  const first = value.errors[0];
  if (typeof first !== "object" || first === null || !("message" in first) || typeof first.message !== "string") return undefined;
  return first.message;
}

function printJson(io: RunIO, value: unknown, token: string): void {
  io.stdout(`${scrub(JSON.stringify(value, null, 2), token)}\n`);
}

function report(io: RunIO, token: string | undefined, json: boolean, failure: Failure): number {
  const message = scrub(failure.message, token);
  if (json) {
    const document = { error: { code: failure.code, message, status: failure.status } };
    io.stderr(`${scrub(JSON.stringify(document, null, 2), token)}\n`);
  } else {
    io.stderr(`snicol: ${message}\n`);
  }
  return exitFor(failure.code);
}

function reportMany(io: RunIO, token: string | undefined, json: boolean, failures: readonly Failure[], code: FailureCode): number {
  const first = failures[0];
  if (!first) return exitFor(code);
  if (failures.length === 1) return report(io, token, json, first);
  if (json) {
    return report(io, token, json, { code, message: failures.map((failure) => failure.message).join(" "), status: null });
  }
  for (const failure of failures) io.stderr(`snicol: ${scrub(failure.message, token)}\n`);
  return exitFor(code);
}

function httpFailure(status: number, value: unknown): Failure {
  const message = errorMessage(value);
  const code = status === 401 || status === 403 ? "auth" : "api";
  return { code, message: message ? `${status} ${message}` : `${status}`, status };
}

async function call(input: {
  readonly body?: unknown;
  readonly fetch: typeof fetch;
  readonly method: "GET" | "PATCH" | "POST";
  readonly token: string;
  readonly url: URL;
}): Promise<CallResult> {
  let response: Response;
  try {
    response = await input.fetch(input.url, {
      body: input.body === undefined ? undefined : JSON.stringify(input.body),
      headers: {
        accept: "application/json",
        authorization: `Bearer ${input.token}`,
        ...(input.body === undefined ? {} : { "content-type": "application/json" }),
      },
      method: input.method,
      redirect: "manual",
    });
  } catch {
    return { kind: "error", failure: { code: "api", message: `could not reach ${input.url.origin}`, status: null } };
  }
  if (response.status >= 300 && response.status < 400) {
    return {
      kind: "error",
      failure: { code: "api", message: "the content server redirected the request", status: response.status },
    };
  }
  const text = await response.text();
  let value: unknown;
  if (text.length === 0) value = undefined;
  else {
    try {
      const parsed: unknown = JSON.parse(text);
      value = parsed;
    } catch {
      value = undefined;
    }
  }
  return { kind: "ok", status: response.status, value };
}

async function readStdinBody(io: RunIO): Promise<LoadedBody> {
  if (io.stdin.isTTY) return { kind: "error", failure: usage("stdin is a terminal. Pass --body <text> or --file <path>.") };
  try {
    const text = await io.stdin.read();
    if (text.length === 0) return { kind: "empty" };
    return { kind: "text", text };
  } catch {
    return { kind: "error", failure: usage("could not read stdin") };
  }
}

async function loadBody(io: RunIO, command: CommandName, bodyFlag: string | undefined, fileFlag: string | undefined): Promise<LoadedBody> {
  if (command !== "create" && command !== "update") return { kind: "absent" };
  if (fileFlag !== undefined) {
    if (fileFlag.length === 0 || fileFlag === "-") return { kind: "error", failure: usage("--file needs a path. Pass --body - to read stdin.") };
    try {
      const text = await io.readFile(fileFlag);
      if (text.length === 0) return { kind: "empty" };
      return { kind: "text", text };
    } catch {
      return { kind: "error", failure: usage(`could not read --file ${fileFlag}`) };
    }
  }
  if (bodyFlag === "-") return readStdinBody(io);
  if (bodyFlag !== undefined) {
    if (bodyFlag.length === 0) return { kind: "empty" };
    return { kind: "text", text: bodyFlag };
  }
  if (command === "create" && !io.stdin.isTTY) {
    const piped = await readStdinBody(io);
    if (piped.kind === "empty") return { kind: "absent" };
    return piped;
  }
  return { kind: "absent" };
}

const entryDatePattern = /^(\d{4})-(\d{2})-(\d{2})$/;

export function entryDate(value: string): string | undefined {
  const match = entryDatePattern.exec(value);
  if (!match) return undefined;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return undefined;
  return value;
}

function parseFailure(error: unknown): Failure {
  const message = error instanceof Error ? error.message : "";
  const unknown = message.match(/^Unknown option '(--[a-z-]+)'/);
  if (unknown) return usage(`unknown option ${unknown[1]}`);
  const missing = message.match(/^Option '(--[a-z-]+)(?: <[^>]+>)?' argument missing/);
  if (missing) return usage(`${missing[1]} needs a value`);
  return usage("could not read the arguments. Run snicol --help.");
}

export async function run(io: RunIO): Promise<number> {
  let values: {
    body?: string;
    excerpt?: string;
    file?: string;
    date?: string;
    help?: boolean;
    id?: string;
    json?: boolean;
    lede?: string;
    link?: string;
    linkLabel?: string;
    slug?: string;
    tags?: string;
    title?: string;
    updatedAtLabel?: string;
  };
  let positionals: string[];
  try {
    const parsed = parseArgs({
      args: [...io.argv],
      allowPositionals: true,
      options: {
        body: { type: "string" },
        date: { type: "string" },
        excerpt: { type: "string" },
        file: { type: "string" },
        help: { type: "boolean", short: "h" },
        id: { type: "string" },
        json: { type: "boolean" },
        lede: { type: "string" },
        link: { type: "string" },
        "link-label": { type: "string" },
        slug: { type: "string" },
        tags: { type: "string" },
        title: { type: "string" },
        "updated-at-label": { type: "string" },
      },
      strict: true,
    });
    values = {
      ...parsed.values,
      linkLabel: parsed.values["link-label"],
      updatedAtLabel: parsed.values["updated-at-label"],
    };
    positionals = parsed.positionals;
  } catch (error) {
    return report(io, undefined, wantsJson(io.argv), parseFailure(error));
  }

  const json = values.json === true;
  const [collectionArg, commandArg, extra] = positionals;
  if (values.help) {
    if (collectionArg === "now" || collectionArg === "til") {
      io.stdout(nowTilHelpText(collectionArg, commandArg));
      return exitSuccess;
    }
    const collection = collectionArg && isCollection(collectionArg) ? collectionArg : undefined;
    const command = commandArg && isCommand(commandArg) ? commandArg : undefined;
    io.stdout(helpText(collection, command));
    return exitSuccess;
  }
  if (extra !== undefined) return report(io, undefined, json, usage("too many arguments. Run snicol --help."));
  if (collectionArg === "now" || collectionArg === "til") {
    if (!commandArg) {
      return report(
        io,
        undefined,
        json,
        usage(collectionArg === "now" ? "choose a command: get or update." : "choose a command: create, update, list, or get."),
      );
    }
    const token = io.env.SNICOL_CONTENT_TOKEN?.trim();
    const urlValue = io.env.SNICOL_CONTENT_URL?.trim();
    const problems: Failure[] = [];
    if (!urlValue) problems.push(usage("SNICOL_CONTENT_URL is not set."));
    if (!token) problems.push({ code: "auth", message: "SNICOL_CONTENT_TOKEN is not set.", status: null });
    const base = urlValue ? contentBase(urlValue) : undefined;
    if (base && "error" in base) problems.push(usage(base.error));
    if (problems.length > 0 || !token || !base || "error" in base) {
      const code = problems.some((problem) => problem.code === "auth") ? "auth" : "usage";
      return reportMany(io, token, json, problems, code);
    }
    const result = await runNowOrTil({
      base,
      command: commandArg,
      family: collectionArg,
      io,
      token,
      values,
    });
    if ("code" in result) return report(io, token, json, result);
    printNowTil(io, result.value, token);
    return exitSuccess;
  }
  if (!collectionArg || !isCollection(collectionArg)) return report(io, undefined, json, usage("choose a collection: blog, note, journal, now, or til."));
  if (!commandArg || !isCommand(commandArg)) return report(io, undefined, json, usage("choose a command: create, update, list, or get."));

  if (values.date !== undefined && commandArg !== "create") {
    return report(io, undefined, json, usage(`${commandArg} does not take --date`));
  }
  if (commandArg === "create" && values.date !== undefined && entryDate(values.date) === undefined) {
    return report(io, undefined, json, usage("--date must be YYYY-MM-DD"));
  }
  if (values.body !== undefined && values.file !== undefined) {
    return report(io, undefined, json, usage("--body and --file cannot be used together"));
  }
  if ((commandArg === "list" || commandArg === "get") && (values.body !== undefined || values.file !== undefined)) {
    return report(io, undefined, json, usage(`${commandArg} does not take --body or --file`));
  }
  if (commandArg === "list" && values.id !== undefined) {
    return report(io, undefined, json, usage("list does not take --id"));
  }
  if (commandArg === "get" && values.id !== undefined && values.slug !== undefined) {
    return report(io, undefined, json, usage("get takes --id or --slug, not both"));
  }

  const createTitle = values.title;
  const createSlug = values.slug;
  let createBody = "";
  if (commandArg === "create") {
    if (values.id !== undefined) return report(io, undefined, json, usage("create does not take --id"));
    const missing: string[] = [];
    if (!createTitle) missing.push("--title");
    if (!createSlug) missing.push("--slug");
    if (collectionArg === "blog" && !values.excerpt) missing.push("--excerpt");
    if (missing.length > 0) return report(io, undefined, json, usage(`${collectionArg} create needs ${missing.join(", ")}`));
    const loaded = await loadBody(io, commandArg, values.body, values.file);
    if (loaded.kind === "error") return report(io, undefined, json, loaded.failure);
    if (loaded.kind === "empty") return report(io, undefined, json, usage("the body is empty"));
    if (loaded.kind === "absent") return report(io, undefined, json, usage(`${collectionArg} create needs --body`));
    createBody = loaded.text;
  }

  const id = values.id?.trim();
  let updateBody: LoadedBody = { kind: "absent" };
  if (commandArg === "get" || commandArg === "update") {
    if (id !== undefined && !/^[1-9][0-9]*$/.test(id)) return report(io, undefined, json, usage("--id must be a positive integer"));
    if (!id && !values.slug) return report(io, undefined, json, usage(`${collectionArg} ${commandArg} needs --id or --slug`));
    if (commandArg === "update") {
      updateBody = await loadBody(io, commandArg, values.body, values.file);
      if (updateBody.kind === "error") return report(io, undefined, json, updateBody.failure);
      if (updateBody.kind === "empty") return report(io, undefined, json, usage("the body is empty"));
    }
  }

  const token = io.env.SNICOL_CONTENT_TOKEN?.trim();
  const urlValue = io.env.SNICOL_CONTENT_URL?.trim();
  const problems: Failure[] = [];
  if (!urlValue) problems.push(usage("SNICOL_CONTENT_URL is not set."));
  if (!token) problems.push({ code: "auth", message: "SNICOL_CONTENT_TOKEN is not set.", status: null });
  const base = urlValue ? contentBase(urlValue) : undefined;
  if (base && "error" in base) problems.push(usage(base.error));
  if (problems.length > 0 || !token || !base || "error" in base) {
    const code = problems.some((problem) => problem.code === "auth") ? "auth" : "usage";
    return reportMany(io, token, json, problems, code);
  }

  const slugName = collectionSlug(collectionArg);
  const query: Record<string, string> = { depth: "0" };
  if (collectionArg === "blog") query.draft = "false";
  const root = endpoint(base, `/cms/api/${slugName}`, query);

  if (commandArg === "list") {
    root.searchParams.set("limit", "100");
    const result = await call({ fetch: io.fetch, method: "GET", token, url: root });
    if (result.kind === "error") return report(io, token, json, result.failure);
    if (result.status !== 200) return report(io, token, json, httpFailure(result.status, result.value));
    const docs = typeof result.value === "object" && result.value !== null && "docs" in result.value ? result.value.docs : undefined;
    if (!Array.isArray(docs)) return report(io, token, json, { code: "internal", message: "the list response was not a list", status: result.status });
    const views: DocumentView[] = [];
    for (const doc of docs) {
      const view = documentView(doc);
      if (!view) {
        return report(io, token, json, {
          code: "internal",
          message: "the list response included a result without an id, title, and slug",
          status: result.status,
        });
      }
      views.push(view);
    }
    printJson(io, views, token);
    return exitSuccess;
  }

  if (commandArg === "create") {
    if (!createTitle || !createSlug) return report(io, token, json, { code: "internal", message: "create lost its required flags", status: null });
    const data: Record<string, unknown> = {
      content: lexicalFromText(createBody),
      slug: createSlug,
      title: createTitle,
    };
    if (values.excerpt) data.excerpt = values.excerpt;
    if (values.date) {
      const noon = `${values.date}T12:00:00.000Z`;
      if (collectionArg === "blog") data.publishedAt = noon;
      else data.date = noon;
    }
    if (collectionArg === "blog") data._status = "published";
    const result = await call({ body: data, fetch: io.fetch, method: "POST", token, url: root });
    if (result.kind === "error") return report(io, token, json, result.failure);
    if (result.status !== 200 && result.status !== 201) return report(io, token, json, httpFailure(result.status, result.value));
    const view = documentView(docOf(result.value));
    if (!view) return report(io, token, json, { code: "internal", message: "the create response was missing an id, title, and slug", status: result.status });
    printJson(io, view, token);
    return exitSuccess;
  }

  const located = await locate({
    base,
    fetch: io.fetch,
    id,
    query,
    slug: values.slug,
    slugName,
    token,
  });
  if ("code" in located) return report(io, token, json, located);

  if (commandArg === "get") {
    const result = await call({
      fetch: io.fetch,
      method: "GET",
      token,
      url: endpoint(base, `/cms/api/${slugName}/${located.id}`, query),
    });
    if (result.kind === "error") return report(io, token, json, result.failure);
    if (result.status !== 200) return report(io, token, json, httpFailure(result.status, result.value));
    const view = documentView(docOf(result.value));
    if (!view) return report(io, token, json, { code: "internal", message: "the get response was missing an id, title, and slug", status: result.status });
    printJson(io, view, token);
    return exitSuccess;
  }

  const data: Record<string, unknown> = {};
  if (values.title) data.title = values.title;
  if (values.slug && id) data.slug = values.slug;
  if (values.excerpt) data.excerpt = values.excerpt;
  if (updateBody.kind === "text") data.content = lexicalFromText(updateBody.text);
  if (Object.keys(data).length === 0) {
    return report(io, token, json, usage(`${collectionArg} update needs --title, --slug, --excerpt, or --body`));
  }
  const result = await call({
    body: data,
    fetch: io.fetch,
    method: "PATCH",
    token,
    url: endpoint(base, `/cms/api/${slugName}/${located.id}`, query),
  });
  if (result.kind === "error") return report(io, token, json, result.failure);
  if (result.status !== 200) return report(io, token, json, httpFailure(result.status, result.value));
  const view = documentView(docOf(result.value));
  if (!view) return report(io, token, json, { code: "internal", message: "the update response was missing an id, title, and slug", status: result.status });
  printJson(io, view, token);
  return exitSuccess;
}

async function locate(input: {
  readonly base: URL;
  readonly fetch: typeof fetch;
  readonly id: string | undefined;
  readonly query: Readonly<Record<string, string>>;
  readonly slug: string | undefined;
  readonly slugName: "journal" | "notes" | "posts";
  readonly token: string;
}): Promise<Failure | { readonly id: string }> {
  if (input.id) return { id: input.id };
  const url = endpoint(input.base, `/cms/api/${input.slugName}`, { ...input.query, limit: "2" });
  url.searchParams.set("where[slug][equals]", input.slug ?? "");
  const result = await call({ fetch: input.fetch, method: "GET", token: input.token, url });
  if (result.kind === "error") return result.failure;
  if (result.status !== 200) return httpFailure(result.status, result.value);
  const docs = typeof result.value === "object" && result.value !== null && "docs" in result.value ? result.value.docs : undefined;
  if (!Array.isArray(docs) || docs.length === 0) return usage("nothing matched that slug");
  if (docs.length > 1) return usage("more than one result matched that slug");
  const view = documentView(docs[0]);
  if (!view) return { code: "internal", message: "the matched result had no id", status: result.status };
  return { id: String(view.id) };
}
