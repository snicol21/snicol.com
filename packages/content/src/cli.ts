import { parseArgs } from "node:util";

const collections = ["blog", "note", "journal"] as const;
const commands = ["create", "update", "list", "get"] as const;

type CollectionName = (typeof collections)[number];
type CommandName = (typeof commands)[number];

type RunIO = {
  readonly argv: readonly string[];
  readonly env: NodeJS.ProcessEnv;
  readonly fetch: typeof fetch;
  readonly stderr: (text: string) => void;
  readonly stdout: (text: string) => void;
};

type DocumentView = {
  readonly id: number;
  readonly title: string;
  readonly slug: string;
  readonly excerpt: string | null;
  readonly body: string;
};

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

function helpText(collection?: CollectionName, command?: CommandName): string {
  if (!collection) {
    return [
      "snicol writes blog posts, notes, and journal entries.",
      "",
      "Usage",
      "  snicol <collection> <command> [options]",
      "  snicol --help",
      "",
      "Collections",
      "  blog      Posts. Create, update, list, and get.",
      "  note      Notes. Create, update, list, and get.",
      "  journal   Journal entries. Create only.",
      "",
      "Commands",
      "  create",
      "  update",
      "  list",
      "  get",
      "",
      "Options",
      "  --title <text>",
      "  --slug <slug>      Lowercase letters, numbers, and hyphens.",
      "  --excerpt <text>   Required for blog create.",
      "  --body <text>      Required for create.",
      "  --id <id>",
      "  --help",
      "",
      "Environment",
      "  SNICOL_CONTENT_URL     Base URL, such as https://snicol.com",
      "  SNICOL_CONTENT_TOKEN   Agent key, such as sk_live_xxx",
      "",
      "A key with the blog scope can create, update, list, and get posts.",
      "A key with the note scope can create, update, list, and get notes.",
      "A key with the journal scope can create a journal entry.",
      "A key cannot list, get, or update journal entries. The server refuses those calls.",
      "Create and revoke keys at /cms/collections/api-keys while signed in as an admin.",
      "The CMS shows a new key once. A revoked key receives 401 on every call.",
      "list returns at most 100 documents.",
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
    if (collection === "journal") lines.push("A key cannot list, get, or update journal entries.");
    lines.push("");
    return lines.join("\n");
  }
  const usage = commandUsage(collection, command);
  const lines = [`${usage.summary}`, "", "Usage", `  ${usage.usage}`, "", "Options", ...usage.options.map((option) => `  ${option}`)];
  if (usage.note) lines.push("", usage.note);
  lines.push("", "Example", `  ${usage.example}`, "", "Environment", "  SNICOL_CONTENT_URL", "  SNICOL_CONTENT_TOKEN", "");
  return lines.join("\n");
}

function commandUsage(collection: CollectionName, command: CommandName): {
  readonly summary: string;
  readonly usage: string;
  readonly options: readonly string[];
  readonly note?: string;
  readonly example: string;
} {
  const journalRefusal = "A key cannot list, get, or update journal entries. The server refuses this command.";
  const options = ["--title <text>", "--slug <slug>", "--excerpt <text>", "--body <text>", "--id <id>", "--help"];
  switch (command) {
    case "create":
      return {
        summary: `Create one ${collection} document.`,
        usage:
          collection === "blog"
            ? "snicol blog create --title <text> --slug <slug> --excerpt <text> --body <text>"
            : `snicol ${collection} create --title <text> --slug <slug> --body <text>`,
        options,
        note: collection === "blog" ? "--excerpt is required for a blog post. --body is the post text." : "--excerpt is optional. --body is the document text.",
        example:
          collection === "blog"
            ? 'snicol blog create --title "Queueing theory" --slug queueing-theory --excerpt "Why queues grow." --body "The first paragraph."'
            : `snicol ${collection} create --title "Tuesday" --slug tuesday --body "The first paragraph."`,
      };
    case "update":
      return {
        summary: `Update one ${collection} document.`,
        usage: `snicol ${collection} update (--id <id> | --slug <slug>) [--title <text>] [--slug <slug>] [--excerpt <text>] [--body <text>]`,
        options,
        note:
          collection === "journal"
            ? journalRefusal
            : "Pass --id or the current --slug, and at least one field to change. To change the slug, pass --id and the new --slug.",
        example:
          collection === "journal"
            ? "snicol journal update --slug tuesday --title \"Nope\""
            : `snicol ${collection} update --slug tuesday --title "A new title"`,
      };
    case "list":
      return {
        summary: `List ${collection} documents.`,
        usage: `snicol ${collection} list`,
        options: ["--help"],
        note: collection === "journal" ? journalRefusal : "The command prints at most 100 documents.",
        example: `snicol ${collection} list`,
      };
    case "get":
      return {
        summary: `Get one ${collection} document.`,
        usage: `snicol ${collection} get (--id <id> | --slug <slug>)`,
        options: ["--id <id>", "--slug <slug>", "--help"],
        note: collection === "journal" ? journalRefusal : undefined,
        example: `snicol ${collection} get --slug tuesday`,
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

async function call(input: {
  readonly body?: unknown;
  readonly fetch: typeof fetch;
  readonly method: "GET" | "PATCH" | "POST";
  readonly token: string;
  readonly url: URL;
}): Promise<{ readonly error: string } | { readonly status: number; readonly value: unknown }> {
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
    return { error: `could not reach ${input.url.origin}` };
  }
  if (response.status >= 300 && response.status < 400) return { error: "the content server redirected the request" };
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
  return { status: response.status, value };
}

function failure(status: number, value: unknown): string {
  const message = errorMessage(value);
  return message ? `${status} ${message}` : `${status}`;
}

export async function run(io: RunIO): Promise<number> {
  let values: {
    body?: string;
    excerpt?: string;
    help?: boolean;
    id?: string;
    slug?: string;
    title?: string;
  };
  let positionals: string[];
  try {
    const parsed = parseArgs({
      args: [...io.argv],
      allowPositionals: true,
      options: {
        body: { type: "string" },
        excerpt: { type: "string" },
        help: { type: "boolean", short: "h" },
        id: { type: "string" },
        slug: { type: "string" },
        title: { type: "string" },
      },
      strict: true,
    });
    values = parsed.values;
    positionals = parsed.positionals;
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const unknown = message.match(/^Unknown option '(--[a-z-]+)'/);
    io.stderr(unknown ? `snicol: unknown option ${unknown[1]}\n` : "snicol: could not read the arguments. Run snicol --help.\n");
    return 1;
  }

  const [collectionArg, commandArg, extra] = positionals;
  if (values.help) {
    const collection = collectionArg && isCollection(collectionArg) ? collectionArg : undefined;
    const command = commandArg && isCommand(commandArg) ? commandArg : undefined;
    io.stdout(helpText(collection, command));
    return 0;
  }
  if (extra !== undefined) {
    io.stderr("snicol: too many arguments. Run snicol --help.\n");
    return 1;
  }
  if (!collectionArg || !isCollection(collectionArg)) {
    io.stderr("snicol: choose a collection: blog, note, or journal.\n");
    return 1;
  }
  if (!commandArg || !isCommand(commandArg)) {
    io.stderr("snicol: choose a command: create, update, list, or get.\n");
    return 1;
  }

  const token = io.env.SNICOL_CONTENT_TOKEN?.trim();
  const urlValue = io.env.SNICOL_CONTENT_URL?.trim();
  const problems: string[] = [];
  if (!urlValue) problems.push("SNICOL_CONTENT_URL is not set.");
  if (!token) problems.push("SNICOL_CONTENT_TOKEN is not set.");
  const base = urlValue ? contentBase(urlValue) : undefined;
  if (base && "error" in base) problems.push(base.error);
  if (problems.length > 0 || !token || !base || "error" in base) {
    for (const problem of problems) io.stderr(`snicol: ${scrub(problem, token)}\n`);
    return 1;
  }

  const write = (text: string) => io.stderr(`snicol: ${scrub(text, token)}\n`);
  const slugName = collectionSlug(collectionArg);
  const query: Record<string, string> = { depth: "0" };
  if (collectionArg === "blog") query.draft = "false";
  const root = endpoint(base, `/cms/api/${slugName}`, query);

  if (commandArg === "list") {
    root.searchParams.set("limit", "100");
    const result = await call({ fetch: io.fetch, method: "GET", token, url: root });
    if ("error" in result) {
      write(result.error);
      return 1;
    }
    if (result.status !== 200) {
      write(failure(result.status, result.value));
      return 1;
    }
    const docs = typeof result.value === "object" && result.value !== null && "docs" in result.value ? result.value.docs : undefined;
    if (!Array.isArray(docs)) {
      write("the list response was not a document list");
      return 1;
    }
    const views: DocumentView[] = [];
    for (const doc of docs) {
      const view = documentView(doc);
      if (!view) {
        write("the list response included a document without an id, title, and slug");
        return 1;
      }
      views.push(view);
    }
    printJson(io, views, token);
    return 0;
  }

  if (commandArg === "create") {
    const title = values.title;
    const slug = values.slug;
    const body = values.body;
    const missing: string[] = [];
    if (!title) missing.push("--title");
    if (!slug) missing.push("--slug");
    if (collectionArg === "blog" && !values.excerpt) missing.push("--excerpt");
    if (!body) missing.push("--body");
    if (!title || !slug || !body || missing.length > 0) {
      write(`${collectionArg} create needs ${missing.join(", ")}`);
      return 1;
    }
    const data: Record<string, unknown> = {
      content: lexicalFromText(body),
      slug,
      title,
    };
    if (values.excerpt) data.excerpt = values.excerpt;
    if (collectionArg === "blog") data._status = "published";
    const result = await call({ body: data, fetch: io.fetch, method: "POST", token, url: root });
    if ("error" in result) {
      write(result.error);
      return 1;
    }
    if (result.status !== 200 && result.status !== 201) {
      write(failure(result.status, result.value));
      return 1;
    }
    const view = documentView(docOf(result.value));
    if (!view) {
      write("the create response was not a document");
      return 1;
    }
    printJson(io, view, token);
    return 0;
  }

  const id = values.id?.trim();
  if (id !== undefined && !/^[1-9][0-9]*$/.test(id)) {
    write("--id must be a positive integer");
    return 1;
  }
  if (!id && !values.slug) {
    write(`${collectionArg} ${commandArg} needs --id or --slug`);
    return 1;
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
  if ("error" in located) {
    write(located.error);
    return 1;
  }

  if (commandArg === "get") {
    const result = await call({
      fetch: io.fetch,
      method: "GET",
      token,
      url: endpoint(base, `/cms/api/${slugName}/${located.id}`, query),
    });
    if ("error" in result) {
      write(result.error);
      return 1;
    }
    if (result.status !== 200) {
      write(failure(result.status, result.value));
      return 1;
    }
    const view = documentView(docOf(result.value));
    if (!view) {
      write("the get response was not a document");
      return 1;
    }
    printJson(io, view, token);
    return 0;
  }

  const data: Record<string, unknown> = {};
  if (values.title) data.title = values.title;
  if (values.slug && id) data.slug = values.slug;
  if (values.excerpt) data.excerpt = values.excerpt;
  if (values.body) data.content = lexicalFromText(values.body);
  if (Object.keys(data).length === 0) {
    write(`${collectionArg} update needs --title, --slug, --excerpt, or --body`);
    return 1;
  }
  const result = await call({
    body: data,
    fetch: io.fetch,
    method: "PATCH",
    token,
    url: endpoint(base, `/cms/api/${slugName}/${located.id}`, query),
  });
  if ("error" in result) {
    write(result.error);
    return 1;
  }
  if (result.status !== 200) {
    write(failure(result.status, result.value));
    return 1;
  }
  const view = documentView(docOf(result.value));
  if (!view) {
    write("the update response was not a document");
    return 1;
  }
  printJson(io, view, token);
  return 0;
}

async function locate(input: {
  readonly base: URL;
  readonly fetch: typeof fetch;
  readonly id: string | undefined;
  readonly query: Readonly<Record<string, string>>;
  readonly slug: string | undefined;
  readonly slugName: "journal" | "notes" | "posts";
  readonly token: string;
}): Promise<{ readonly error: string } | { readonly id: string }> {
  if (input.id) return { id: input.id };
  const url = endpoint(input.base, `/cms/api/${input.slugName}`, { ...input.query, limit: "2" });
  url.searchParams.set("where[slug][equals]", input.slug ?? "");
  const result = await call({ fetch: input.fetch, method: "GET", token: input.token, url });
  if ("error" in result) return result;
  if (result.status !== 200) return { error: failure(result.status, result.value) };
  const docs = typeof result.value === "object" && result.value !== null && "docs" in result.value ? result.value.docs : undefined;
  if (!Array.isArray(docs) || docs.length === 0) return { error: "no document matched that slug" };
  if (docs.length > 1) return { error: "more than one document matched that slug" };
  const view = documentView(docs[0]);
  if (!view) return { error: "the matched document had no id" };
  return { id: String(view.id) };
}
