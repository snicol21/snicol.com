type FailureCode = "api" | "auth" | "internal" | "usage";

type Failure = {
  readonly code: FailureCode;
  readonly message: string;
  readonly status: number | null;
};

type CallResult =
  | { readonly kind: "ok"; readonly status: number; readonly value: unknown }
  | { readonly kind: "error"; readonly failure: Failure };

type RunIO = {
  readonly fetch: typeof fetch;
  readonly readFile: (path: string) => Promise<string>;
  readonly stderr: (text: string) => void;
  readonly stdout: (text: string) => void;
};

type NowTilValues = {
  body?: string;
  file?: string;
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

export const nowTilHelp = {
  now: "now       The /now page. Get is public. Update needs the blog scope and blog update.",
  til: "til       Public Today I Learned notes. Create needs the blog scope. List and get need the blog scope and blog read. Update needs the blog scope and blog update.",
} as const;

function usage(message: string): Failure {
  return { code: "usage", message, status: null };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function errorMessage(value: unknown): string | undefined {
  if (!isRecord(value) || !Array.isArray(value.errors)) return undefined;
  const first = value.errors[0];
  if (!isRecord(first) || typeof first.message !== "string") return undefined;
  return first.message;
}

function httpFailure(status: number, value: unknown): Failure {
  const message = errorMessage(value);
  const code = status === 401 || status === 403 ? "auth" : "api";
  return { code, message: message ? `${status} ${message}` : `${status}`, status };
}

function endpoint(base: URL, path: string, query: Readonly<Record<string, string>>): URL {
  const url = new URL(base.origin);
  const prefix = base.pathname.replace(/\/$/, "");
  url.pathname = `${prefix}${path}`;
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
  return url;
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
      value = JSON.parse(text) as unknown;
    } catch {
      value = undefined;
    }
  }
  return { kind: "ok", status: response.status, value };
}

function printJson(io: RunIO, value: unknown, token: string): void {
  const text = JSON.stringify(value, null, 2);
  io.stdout(`${token ? text.split(token).join("<redacted>") : text}\n`);
}

function tagsOf(value: string | undefined): string[] | undefined {
  if (value === undefined) return undefined;
  return value
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0);
}

function tilView(value: unknown): Record<string, unknown> | undefined {
  const doc = isRecord(value) && "doc" in value ? value.doc : value;
  if (!isRecord(doc) || typeof doc.id !== "number" || typeof doc.title !== "string" || typeof doc.slug !== "string") {
    return undefined;
  }
  return {
    id: doc.id,
    title: doc.title,
    slug: doc.slug,
    body: typeof doc.body === "string" ? doc.body : "",
    link: typeof doc.link === "string" ? doc.link : null,
    linkLabel: typeof doc.linkLabel === "string" ? doc.linkLabel : null,
    tags: Array.isArray(doc.tags) ? doc.tags.filter((tag) => typeof tag === "string") : [],
    publishedAt: typeof doc.publishedAt === "string" ? doc.publishedAt : null,
    status: doc._status === "published" || doc._status === "draft" ? doc._status : null,
  };
}

function nowView(value: unknown): Record<string, unknown> | undefined {
  const doc = isRecord(value) && "result" in value ? value.result : value;
  if (!isRecord(doc) || typeof doc.lede !== "string") return undefined;
  return {
    lede: doc.lede,
    updatedAtLabel: typeof doc.updatedAtLabel === "string" ? doc.updatedAtLabel : null,
    items: Array.isArray(doc.items) ? doc.items : [],
    updatedAt: typeof doc.updatedAt === "string" ? doc.updatedAt : null,
  };
}

export function nowTilHelpText(family?: "now" | "til", command?: string): string {
  if (!family) return "";
  if (!command) {
    if (family === "now") {
      return ["snicol now <command> [options]", "", "Commands", "  get", "  update", "", "Run snicol now <command> --help for one command.", ""].join(
        "\n",
      );
    }
    return [
      "snicol til <command> [options]",
      "",
      "Commands",
      "  create",
      "  update",
      "  list",
      "  get",
      "",
      "Run snicol til <command> --help for one command.",
      "",
    ].join("\n");
  }
  if (family === "now" && command === "get") {
    return [
      "Get the Now page.",
      "",
      "Usage",
      "  snicol now get [--json]",
      "",
      "Options",
      "  --json",
      "  --help",
      "",
      "Environment",
      "  SNICOL_CONTENT_URL",
      "  SNICOL_CONTENT_TOKEN",
      "",
    ].join("\n");
  }
  if (family === "now" && command === "update") {
    return [
      "Update the Now page.",
      "",
      "Usage",
      "  snicol now update [--lede <text>] [--updated-at-label <text>] [--file <path>] [--json]",
      "",
      "Options",
      "  --lede <text>",
      "  --updated-at-label <text>",
      "  --file <path>",
      "  --json",
      "  --help",
      "",
      "--file reads a JSON array of items. Each item needs title and body. category, href, and linkLabel are optional. Update needs the blog scope and blog update.",
      "",
      "Example",
      '  snicol now update --lede "What I am building." --file now-items.json',
      "",
      "Environment",
      "  SNICOL_CONTENT_URL",
      "  SNICOL_CONTENT_TOKEN",
      "",
    ].join("\n");
  }
  if (family === "til" && command === "create") {
    return [
      "Create a Today I Learned note.",
      "",
      "Usage",
      "  snicol til create --title <text> --slug <slug> [--link <url>] [--link-label <text>] [--tags <list>] [--body <text> | --file <path>] [--json]",
      "",
      "Options",
      "  --title <text>",
      "  --slug <slug>",
      "  --link <url>",
      "  --link-label <text>",
      "  --tags <list>",
      "  --body <text>",
      "  --file <path>",
      "  --json",
      "  --help",
      "",
      "--body is the note text. --tags is a comma-separated list. Create publishes the note.",
      "",
      "Example",
      '  snicol til create --title "Cache tags" --slug cache-tags --body "Tag the fetch, then expire the tag."',
      "",
      "Environment",
      "  SNICOL_CONTENT_URL",
      "  SNICOL_CONTENT_TOKEN",
      "",
    ].join("\n");
  }
  if (family === "til" && command === "update") {
    return [
      "Update a Today I Learned note.",
      "",
      "Usage",
      "  snicol til update (--id <id> | --slug <slug>) [--title <text>] [--slug <slug>] [--link <url>] [--link-label <text>] [--tags <list>] [--body <text> | --file <path>] [--json]",
      "",
      "Options",
      "  --title <text>",
      "  --slug <slug>",
      "  --link <url>",
      "  --link-label <text>",
      "  --tags <list>",
      "  --body <text>",
      "  --file <path>",
      "  --id <id>",
      "  --json",
      "  --help",
      "",
      "Pass --id or the current --slug, and at least one field to change. To change the slug, pass --id and the new --slug.",
      "",
      "Example",
      '  snicol til update --slug cache-tags --title "Fetch tags"',
      "",
      "Environment",
      "  SNICOL_CONTENT_URL",
      "  SNICOL_CONTENT_TOKEN",
      "",
    ].join("\n");
  }
  if (family === "til" && command === "list") {
    return ["List Today I Learned notes.", "", "Usage", "  snicol til list [--json]", "", "Options", "  --json", "  --help", "", "list prints at most 100 results.", "", "Example", "  snicol til list", "", "Environment", "  SNICOL_CONTENT_URL", "  SNICOL_CONTENT_TOKEN", ""].join(
      "\n",
    );
  }
  if (family === "til" && command === "get") {
    return [
      "Get a Today I Learned note.",
      "",
      "Usage",
      "  snicol til get (--id <id> | --slug <slug>) [--json]",
      "",
      "Options",
      "  --id <id>",
      "  --slug <slug>",
      "  --json",
      "  --help",
      "",
      "Example",
      "  snicol til get --slug cache-tags",
      "",
      "Environment",
      "  SNICOL_CONTENT_URL",
      "  SNICOL_CONTENT_TOKEN",
      "",
    ].join("\n");
  }
  return "";
}

async function loadBody(
  io: RunIO,
  bodyFlag: string | undefined,
  fileFlag: string | undefined,
): Promise<{ readonly kind: "absent" } | { readonly kind: "text"; readonly text: string } | { readonly kind: "error"; readonly failure: Failure }> {
  if (fileFlag !== undefined) {
    if (fileFlag.length === 0 || fileFlag === "-") return { kind: "error", failure: usage("--file needs a path. Pass --body - to read stdin.") };
    try {
      const text = await io.readFile(fileFlag);
      if (text.length === 0) return { kind: "error", failure: usage("the body is empty") };
      return { kind: "text", text };
    } catch {
      return { kind: "error", failure: usage(`could not read --file ${fileFlag}`) };
    }
  }
  if (bodyFlag === "-") return { kind: "error", failure: usage("stdin bodies are not used for this command. Pass --body <text> or --file <path>.") };
  if (bodyFlag !== undefined) {
    if (bodyFlag.length === 0) return { kind: "error", failure: usage("the body is empty") };
    return { kind: "text", text: bodyFlag };
  }
  return { kind: "absent" };
}

async function locateTil(input: {
  readonly base: URL;
  readonly fetch: typeof fetch;
  readonly id: string | undefined;
  readonly slug: string | undefined;
  readonly token: string;
}): Promise<Failure | { readonly id: string }> {
  if (input.id) return { id: input.id };
  const url = endpoint(input.base, "/cms/api/til", { depth: "0", draft: "false", limit: "2" });
  url.searchParams.set("where[slug][equals]", input.slug ?? "");
  const result = await call({ fetch: input.fetch, method: "GET", token: input.token, url });
  if (result.kind === "error") return result.failure;
  if (result.status !== 200) return httpFailure(result.status, result.value);
  const docs = isRecord(result.value) && Array.isArray(result.value.docs) ? result.value.docs : undefined;
  if (!docs || docs.length === 0) return usage("nothing matched that slug");
  if (docs.length > 1) return usage("more than one result matched that slug");
  const view = tilView(docs[0]);
  if (!view || typeof view.id !== "number") return { code: "internal", message: "the matched result had no id", status: result.status };
  return { id: String(view.id) };
}

export async function runNowOrTil(input: {
  readonly base: URL;
  readonly command: string;
  readonly family: "now" | "til";
  readonly io: RunIO;
  readonly token: string;
  readonly values: NowTilValues;
}): Promise<Failure | { readonly value: unknown }> {
  const { base, command, family, io, token, values } = input;
  if (family === "now") {
    if (command === "get") {
      const result = await call({
        fetch: io.fetch,
        method: "GET",
        token,
        url: endpoint(base, "/cms/api/globals/now", { depth: "0" }),
      });
      if (result.kind === "error") return result.failure;
      if (result.status !== 200) return httpFailure(result.status, result.value);
      const view = nowView(result.value);
      if (!view) return { code: "internal", message: "the get response was missing a lede", status: result.status };
      return { value: view };
    }
    if (command !== "update") return usage("choose a command: get or update.");
    const data: Record<string, unknown> = {};
    if (values.lede) data.lede = values.lede;
    if (values.updatedAtLabel) data.updatedAtLabel = values.updatedAtLabel;
    if (values.file) {
      try {
        const parsed: unknown = JSON.parse(await io.readFile(values.file));
        if (!Array.isArray(parsed)) return usage("--file must contain a JSON array of items");
        data.items = parsed;
      } catch {
        return usage(`could not read --file ${values.file}`);
      }
    }
    if (Object.keys(data).length === 0) return usage("now update needs --lede, --updated-at-label, or --file");
    const result = await call({
      body: data,
      fetch: io.fetch,
      method: "POST",
      token,
      url: endpoint(base, "/cms/api/globals/now", { depth: "0" }),
    });
    if (result.kind === "error") return result.failure;
    if (result.status !== 200) return httpFailure(result.status, result.value);
    const view = nowView(result.value);
    if (!view) return { code: "internal", message: "the update response was missing a lede", status: result.status };
    return { value: view };
  }

  const query = { depth: "0", draft: "false" };
  if (command === "list") {
    const url = endpoint(base, "/cms/api/til", { ...query, limit: "100", sort: "-publishedAt" });
    const result = await call({ fetch: io.fetch, method: "GET", token, url });
    if (result.kind === "error") return result.failure;
    if (result.status !== 200) return httpFailure(result.status, result.value);
    const docs = isRecord(result.value) && Array.isArray(result.value.docs) ? result.value.docs : undefined;
    if (!docs) return { code: "internal", message: "the list response was not a list", status: result.status };
    const views = [];
    for (const doc of docs) {
      const view = tilView(doc);
      if (!view) return { code: "internal", message: "the list response included a result without an id, title, and slug", status: result.status };
      views.push(view);
    }
    return { value: views };
  }

  if (command === "create") {
    if (!values.title || !values.slug) return usage("til create needs --title, --slug");
    const loaded = await loadBody(io, values.body, values.file);
    if (loaded.kind === "error") return loaded.failure;
    if (loaded.kind === "absent") return usage("til create needs --body");
    const data: Record<string, unknown> = {
      _status: "published",
      body: loaded.text,
      slug: values.slug,
      title: values.title,
    };
    if (values.link) data.link = values.link;
    if (values.linkLabel) data.linkLabel = values.linkLabel;
    const tags = tagsOf(values.tags);
    if (tags) data.tags = tags;
    const result = await call({
      body: data,
      fetch: io.fetch,
      method: "POST",
      token,
      url: endpoint(base, "/cms/api/til", query),
    });
    if (result.kind === "error") return result.failure;
    if (result.status !== 200 && result.status !== 201) return httpFailure(result.status, result.value);
    const view = tilView(result.value);
    if (!view) return { code: "internal", message: "the create response was missing an id, title, and slug", status: result.status };
    return { value: view };
  }

  if (command !== "get" && command !== "update") return usage("choose a command: create, update, list, or get.");
  const id = values.id?.trim();
  if (id !== undefined && !/^[1-9][0-9]*$/.test(id)) return usage("--id must be a positive integer");
  if (!id && !values.slug) return usage(`til ${command} needs --id or --slug`);
  const located = await locateTil({ base, fetch: io.fetch, id, slug: values.slug, token });
  if ("code" in located) return located;

  if (command === "get") {
    const result = await call({
      fetch: io.fetch,
      method: "GET",
      token,
      url: endpoint(base, `/cms/api/til/${located.id}`, query),
    });
    if (result.kind === "error") return result.failure;
    if (result.status !== 200) return httpFailure(result.status, result.value);
    const view = tilView(result.value);
    if (!view) return { code: "internal", message: "the get response was missing an id, title, and slug", status: result.status };
    return { value: view };
  }

  const data: Record<string, unknown> = {};
  if (values.title) data.title = values.title;
  if (values.slug && id) data.slug = values.slug;
  if (values.link) data.link = values.link;
  if (values.linkLabel) data.linkLabel = values.linkLabel;
  const tags = tagsOf(values.tags);
  if (tags) data.tags = tags;
  const loaded = await loadBody(io, values.body, values.file);
  if (loaded.kind === "error") return loaded.failure;
  if (loaded.kind === "text") data.body = loaded.text;
  if (Object.keys(data).length === 0) {
    return usage("til update needs --title, --slug, --body, --link, --link-label, or --tags");
  }
  const result = await call({
    body: data,
    fetch: io.fetch,
    method: "PATCH",
    token,
    url: endpoint(base, `/cms/api/til/${located.id}`, query),
  });
  if (result.kind === "error") return result.failure;
  if (result.status !== 200) return httpFailure(result.status, result.value);
  const view = tilView(result.value);
  if (!view) return { code: "internal", message: "the update response was missing an id, title, and slug", status: result.status };
  return { value: view };
}

export function printNowTil(io: RunIO, value: unknown, token: string): void {
  printJson(io, value, token);
}
