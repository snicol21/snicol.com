/** Copy taken from `snicol --help` and packages/content/README.md. --help wins when they differ. */

export const cliDescription =
  "snicol creates, updates, lists, and gets blog posts, notes, journal entries, the Now page, and Today I Learned notes on snicol.com.";

export const cliIntroSecond = "Use it from your terminal. An API key from the CMS authorizes each call.";

export const cliInstall = "pnpm install\nnode packages/content/src/bin.ts --help";

export const cliEnv = "export SNICOL_CONTENT_URL=https://snicol.com\nexport SNICOL_CONTENT_TOKEN=sk_live_xxx";

export const cliLocalUrl = "http://127.0.0.1:3004";

export const cliQuickstartLead =
  "These four steps install the command, create a key, set the environment, and list the blog posts.";

export const cliStepInstall = "From this repo, with Node 22.23.5 or later:";

export const cliStepInstallFollow =
  "The bin name is snicol. The examples on this page write snicol for node packages/content/src/bin.ts.";

export const cliStepKey =
  "Sign in as an admin and open /cms/collections/api-keys. Create a key. Give it a name and at least one scope. For the first command below, include the blog scope. Blog read is on for a new key, so list works when the key has the blog scope. Journal read and journal update start off.";

export const cliStepKeySave =
  'Save the key. The page shows the key once, with the line "Copy the key now. This page shows it once." Copy it before you leave. The server stores a hash and a short prefix, not the key. A revoked key receives 401 on every call.';

export const cliStepEnv =
  "SNICOL_CONTENT_URL is the site origin, such as https://snicol.com. For a local content server, use http://127.0.0.1:3004. SNICOL_CONTENT_TOKEN is the API key you just copied. These values are placeholders, not a working key:";

export const cliStepEnvFollow =
  "If either variable is missing, snicol names the missing variable and exits. It does not print the key. A missing URL exits 2. A missing token exits 3.";

export const cliStepFirst =
  "List the blog posts. This checks the URL, the key, and the blog scope, and it does not create anything.";

export const cliStepSuccess =
  "If it worked, the command prints a JSON array and exits 0. Each item has an id, title, slug, excerpt, and body. The list has at most 100 results. If there are no posts yet, the array is empty.";

export const cliStepFailure =
  "If something is wrong, snicol prints a short error to stderr and exits with a code. 2 is a usage error. 3 is an auth error: a missing or revoked key, a 401, or a 403. 4 is any other non-2xx status, a redirect, or a network error. 1 is an unexpected internal error. The page lists every code in Exit codes under For agents.";

export const cliTasksLead =
  "Create a blog post, then a note, then a journal entry. Then edit, list, and get a post or a note.";

export const cliReferenceLead =
  "Every flag, usage line, and example below is from snicol --help. If the README and --help disagree, --help wins.";

export const cliAgentIntro = [
  "This section is for calling snicol from a program or an agent.",
  "It describes only behavior that ships.",
] as const;

export const cliAgentGroups = [
  {
    id: "cli-pass-body",
    heading: "Pass the body",
    facts: [
      "--body <text> sets the body. Piped stdin is ignored.",
      "--body - reads stdin. A terminal stdin is a usage error.",
      "--file <path> reads the file. Piped stdin is ignored.",
      "Passing --body and --file together is a usage error. snicol reads neither source.",
      "Create reads stdin when --body and --file are omitted and stdin is not a terminal.",
      "Pass --body - to read stdin on update.",
    ],
  },
  {
    id: "cli-read-output",
    heading: "Read the output",
    facts: [
      "Success prints one JSON document on stdout with or without --json.",
      "Stdout has no other text.",
      "Create, update, and get print the record. List prints an array of at most 100 records.",
      "A record has id, title, slug, excerpt, and body.",
    ],
  },
  {
    id: "cli-handle-errors",
    heading: "Handle errors",
    facts: [
      "With --json, an error is one JSON document on stderr and stdout is empty.",
      "Without --json, an error is one snicol: line on stderr.",
      'The error shape is {"error":{"code","message","status"}}.',
      "code is usage, auth, api, or internal. status is an HTTP status, or null.",
      "snicol never prompts. A missing flag is a usage error, exit 2.",
      "Pass --json. Branch on the exit code. Read the record or the error document. Do not scrape the snicol: line.",
      "Journal list and get return 403 unless the key has the journal scope and journal read. Journal update returns 403 unless the key has the journal scope and journal update. snicol exits 3.",
    ],
  },
  {
    id: "cli-exit-codes",
    heading: "Exit codes",
    facts: ["snicol exits with one of these codes."],
  },
] as const;

export const cliAgentFacts = cliAgentGroups.flatMap((group) => group.facts);

export function repeatsHeading(heading: string, purpose: string): boolean {
  const bare = purpose.endsWith(".") ? purpose.slice(0, -1) : purpose;
  if (bare === heading) return true;
  return bare === heading.replace(/^Get a /, "Get one ");
}

export const cliExitCodes = [
  { code: "0", text: "Success." },
  {
    code: "1",
    text: "Unexpected internal error. A success response snicol cannot read, or a fault in snicol.",
  },
  { code: "2", text: "Usage error. Bad arguments, a missing flag, a bad URL, or an unreadable body file." },
  { code: "3", text: "Auth error. A missing token, a revoked token, 401, or 403." },
  { code: "4", text: "API error. Another non-2xx status, a redirect, or a network error." },
] as const;

export type CliFamilyId = "blog" | "note" | "journal" | "now" | "til";

export type CliCommandDoc = {
  readonly id: string;
  readonly args: readonly [string, string];
  readonly family: CliFamilyId;
  readonly heading: string;
  readonly purpose: string;
  readonly usage: string;
  readonly flags: readonly string[];
  readonly note?: string;
  readonly body?: readonly string[];
  readonly example?: string;
};

export type CliNext =
  | { readonly kind: "single"; readonly label: string; readonly href: string }
  | {
      readonly kind: "pair";
      readonly first: { readonly label: string; readonly href: string };
      readonly between: string;
      readonly second: { readonly label: string; readonly href: string };
    };

export type CliTask = {
  readonly id: string;
  readonly heading: string;
  readonly short: string;
  readonly purpose: string;
  readonly example: string;
  readonly required: string;
  readonly optional: string;
  readonly note?: string;
  readonly next: CliNext;
};

export type CliTocLink = {
  readonly id: string;
  readonly full: string;
  readonly short: string;
  readonly ariaLabel: string;
};

export type CliTocSection =
  | { readonly kind: "links"; readonly label: string; readonly links: readonly CliTocLink[] }
  | { readonly kind: "groups"; readonly label: string; readonly groups: readonly { readonly label: string; readonly links: readonly CliTocLink[] }[] };

const createFlags = ["--title <text>", "--slug <slug>", "--excerpt <text>", "--date <YYYY-MM-DD>", "--body <text>", "--file <path>", "--json", "--help"] as const;
const updateFlags = ["--title <text>", "--slug <slug>", "--excerpt <text>", "--body <text>", "--file <path>", "--id <id>", "--json", "--help"] as const;
const listFlags = ["--json", "--help"] as const;
const getFlags = ["--id <id>", "--slug <slug>", "--json", "--help"] as const;

const bodyShared = [
  "--body <text> sets the body. Piped stdin is ignored.",
  "--body - reads stdin. A terminal stdin is a usage error.",
  "--file <path> reads the file. Piped stdin is ignored.",
  "Passing --body and --file together is a usage error.",
] as const;

const createBody = [...bodyShared, "Omit --body and --file to read a piped stdin."] as const;

const journalReadDenied = "List and get need the journal scope and journal read. Without both, the server returns 403. snicol exits 3.";
const journalUpdateDenied = "Update needs the journal scope and journal update. Without both, the server returns 403. snicol exits 3.";
const updateNote =
  "Pass --id or the current --slug, and at least one field to change. To change the slug, pass --id and the new --slug.";
const listLimit = "list prints at most 100 results.";
const dateFacts =
  "--date is optional on create. Use YYYY-MM-DD. 2026-02-31 is a usage error, exit 2. Update, list, and get do not take --date.";
const blogDateNote = `${dateFacts} A blog post stores it as publishedAt at noon UTC.`;
const noteDateNote = `${dateFacts} A note stores it as date at noon UTC.`;
const journalDateNote = `${dateFacts} A journal entry stores it as date at noon UTC.`;

const blogCreateUsage =
  "snicol blog create --title <text> --slug <slug> --excerpt <text> [--date <YYYY-MM-DD>] [--body <text> | --file <path>] [--json]";
const noteCreateUsage = "snicol note create --title <text> --slug <slug> [--date <YYYY-MM-DD>] [--body <text> | --file <path>] [--json]";
const journalCreateUsage = "snicol journal create --title <text> --slug <slug> [--date <YYYY-MM-DD>] [--body <text> | --file <path>] [--json]";

function updateUsage(collection: CliFamilyId): string {
  return `snicol ${collection} update (--id <id> | --slug <slug>) [--title <text>] [--slug <slug>] [--excerpt <text>] [--body <text> | --file <path>] [--json]`;
}

export const cliFamilies = [
  {
    id: "blog",
    title: "Blog posts",
    scope: [
      "An API key with the blog scope can create a post. List and get need the blog scope and blog read. Update needs the blog scope and blog update.",
    ],
  },
  {
    id: "note",
    title: "Notes",
    scope: [
      "An API key with the note scope can create a note. List and get need the note scope and note read. Update needs the note scope and note update.",
    ],
  },
  {
    id: "journal",
    title: "Journal entries",
    scope: [
      "An API key with the journal scope can create a journal entry. List and get need the journal scope and journal read. Update needs the journal scope and journal update.",
      "A new key can read and update blog posts and notes when it has those scopes. Journal read and journal update start off.",
    ],
  },
  {
    id: "now",
    title: "Now",
    scope: ["now       The /now page. Get is public. Update needs the blog scope and blog update."],
  },
  {
    id: "til",
    title: "Today I Learned",
    scope: [
      "til       Public Today I Learned notes. Create needs the blog scope. List and get need the blog scope and blog read. Update needs the blog scope and blog update.",
    ],
  },
] as const;

export const cliCommands: readonly CliCommandDoc[] = [
  {
    id: "snicol-blog-create",
    args: ["blog", "create"],
    family: "blog",
    heading: "snicol blog create",
    purpose: "Create a blog post.",
    usage: blogCreateUsage,
    flags: createFlags,
    note: `--excerpt is required for a blog post. --body is the post text. ${blogDateNote}`,
    body: createBody,
    example:
      'snicol blog create --title "Queueing theory" --slug queueing-theory --excerpt "Why queues grow." --body "The first paragraph."',
  },
  {
    id: "snicol-blog-update",
    args: ["blog", "update"],
    family: "blog",
    heading: "snicol blog update",
    purpose: "Update a blog post.",
    usage: updateUsage("blog"),
    flags: updateFlags,
    note: updateNote,
    body: bodyShared,
    example: 'snicol blog update --slug queueing-theory --title "Queueing"',
  },
  {
    id: "snicol-blog-list",
    args: ["blog", "list"],
    family: "blog",
    heading: "snicol blog list",
    purpose: "List blog posts.",
    usage: "snicol blog list [--json]",
    flags: listFlags,
    note: listLimit,
    example: "snicol blog list",
  },
  {
    id: "snicol-blog-get",
    args: ["blog", "get"],
    family: "blog",
    heading: "snicol blog get",
    purpose: "Get a blog post.",
    usage: "snicol blog get (--id <id> | --slug <slug>) [--json]",
    flags: getFlags,
    example: "snicol blog get --slug queueing-theory",
  },
  {
    id: "snicol-note-create",
    args: ["note", "create"],
    family: "note",
    heading: "snicol note create",
    purpose: "Create a note.",
    usage: noteCreateUsage,
    flags: createFlags,
    note: `--excerpt is optional. --body is the note text. ${noteDateNote}`,
    body: createBody,
    example: 'snicol note create --title "Pins" --slug pins --body "A private note."',
  },
  {
    id: "snicol-note-update",
    args: ["note", "update"],
    family: "note",
    heading: "snicol note update",
    purpose: "Update a note.",
    usage: updateUsage("note"),
    flags: updateFlags,
    note: updateNote,
    body: bodyShared,
    example: 'snicol note update --slug pins --excerpt "Pins and tags."',
  },
  {
    id: "snicol-note-list",
    args: ["note", "list"],
    family: "note",
    heading: "snicol note list",
    purpose: "List notes.",
    usage: "snicol note list [--json]",
    flags: listFlags,
    note: listLimit,
    example: "snicol note list",
  },
  {
    id: "snicol-note-get",
    args: ["note", "get"],
    family: "note",
    heading: "snicol note get",
    purpose: "Get a note.",
    usage: "snicol note get (--id <id> | --slug <slug>) [--json]",
    flags: getFlags,
    example: "snicol note get --slug pins",
  },
  {
    id: "snicol-journal-create",
    args: ["journal", "create"],
    family: "journal",
    heading: "snicol journal create",
    purpose: "Create a journal entry.",
    usage: journalCreateUsage,
    flags: createFlags,
    note: `--excerpt is optional. --body is the entry text. ${journalDateNote}`,
    body: createBody,
    example: 'snicol journal create --title "Tuesday" --slug tuesday --body "A private entry."',
  },
  {
    id: "snicol-journal-update",
    args: ["journal", "update"],
    family: "journal",
    heading: "snicol journal update",
    purpose: "Update a journal entry.",
    usage: updateUsage("journal"),
    flags: updateFlags,
    note: `${updateNote} ${journalUpdateDenied}`,
    body: bodyShared,
  },
  {
    id: "snicol-journal-list",
    args: ["journal", "list"],
    family: "journal",
    heading: "snicol journal list",
    purpose: "List journal entries.",
    usage: "snicol journal list [--json]",
    flags: listFlags,
    note: `${listLimit} ${journalReadDenied}`,
  },
  {
    id: "snicol-journal-get",
    args: ["journal", "get"],
    family: "journal",
    heading: "snicol journal get",
    purpose: "Get a journal entry.",
    usage: "snicol journal get (--id <id> | --slug <slug>) [--json]",
    flags: getFlags,
    note: journalReadDenied,
  },
  {
    id: "snicol-now-get",
    args: ["now", "get"],
    family: "now",
    heading: "snicol now get",
    purpose: "Get the Now page.",
    usage: "snicol now get [--json]",
    flags: ["--json", "--help"],
    example: "snicol now get",
  },
  {
    id: "snicol-now-update",
    args: ["now", "update"],
    family: "now",
    heading: "snicol now update",
    purpose: "Update the Now page.",
    usage: "snicol now update [--lede <text>] [--updated-at-label <text>] [--file <path>] [--json]",
    flags: ["--lede <text>", "--updated-at-label <text>", "--file <path>", "--json", "--help"],
    note: "--file reads a JSON array of items. Each item needs title and body. category, href, and linkLabel are optional. Update needs the blog scope and blog update.",
    example: 'snicol now update --lede "What I am building." --file now-items.json',
  },
  {
    id: "snicol-til-create",
    args: ["til", "create"],
    family: "til",
    heading: "snicol til create",
    purpose: "Create a Today I Learned note.",
    usage:
      "snicol til create --title <text> --slug <slug> [--link <url>] [--link-label <text>] [--tags <list>] [--body <text> | --file <path>] [--json]",
    flags: ["--title <text>", "--slug <slug>", "--link <url>", "--link-label <text>", "--tags <list>", "--body <text>", "--file <path>", "--json", "--help"],
    note: "--body is the note text. --tags is a comma-separated list. Create publishes the note.",
    example: 'snicol til create --title "Cache tags" --slug cache-tags --body "Tag the fetch, then expire the tag."',
  },
  {
    id: "snicol-til-update",
    args: ["til", "update"],
    family: "til",
    heading: "snicol til update",
    purpose: "Update a Today I Learned note.",
    usage:
      "snicol til update (--id <id> | --slug <slug>) [--title <text>] [--slug <slug>] [--link <url>] [--link-label <text>] [--tags <list>] [--body <text> | --file <path>] [--json]",
    flags: [
      "--title <text>",
      "--slug <slug>",
      "--link <url>",
      "--link-label <text>",
      "--tags <list>",
      "--body <text>",
      "--file <path>",
      "--id <id>",
      "--json",
      "--help",
    ],
    note: "Pass --id or the current --slug, and at least one field to change. To change the slug, pass --id and the new --slug.",
    example: 'snicol til update --slug cache-tags --title "Fetch tags"',
  },
  {
    id: "snicol-til-list",
    args: ["til", "list"],
    family: "til",
    heading: "snicol til list",
    purpose: "List Today I Learned notes.",
    usage: "snicol til list [--json]",
    flags: ["--json", "--help"],
    note: "list prints at most 100 results.",
    example: "snicol til list",
  },
  {
    id: "snicol-til-get",
    args: ["til", "get"],
    family: "til",
    heading: "snicol til get",
    purpose: "Get a Today I Learned note.",
    usage: "snicol til get (--id <id> | --slug <slug>) [--json]",
    flags: ["--id <id>", "--slug <slug>", "--json", "--help"],
    example: "snicol til get --slug cache-tags",
  },
];

const bodyRequired = "a body from --body, --file, or piped stdin";
const updateRequired = "--id or the current --slug, and at least one of --title, --slug, --excerpt, --body, or --file";
const updateOptional = "--json, and the fields you are not changing";
const listOptional = "--json and --help";
const getOptional = "the identifier you are not using, --json, and --help";

function single(label: string, href: string): CliNext {
  return { kind: "single", label, href };
}

function pair(first: string, firstHref: string, between: string, second: string, secondHref: string): CliNext {
  return {
    kind: "pair",
    first: { label: first, href: firstHref },
    between,
    second: { label: second, href: secondHref },
  };
}

export const cliTaskGroups: readonly {
  readonly id: CliFamilyId;
  readonly title: string;
  readonly tasks: readonly CliTask[];
}[] = [
  {
    id: "blog",
    title: "Blog posts",
    tasks: [
      {
        id: "task-blog-create",
        heading: "Create a blog post",
        short: "create",
        purpose: "Create a blog post.",
        example: 'snicol blog create --title "Queueing theory" --slug queueing-theory --excerpt "Why queues grow." --body "The first paragraph."',
        required: `--title, --slug, --excerpt, and ${bodyRequired}`,
        optional: "--date and --json. --help prints this command.",
        note: "--slug uses lowercase letters, numbers, and hyphens. A key needs the blog scope.",
        next: single("Create a note", "#task-note-create"),
      },
      {
        id: "task-blog-update",
        heading: "Edit a blog post",
        short: "update",
        purpose: "Change a blog post that already exists.",
        example: 'snicol blog update --slug queueing-theory --title "Queueing"',
        required: updateRequired,
        optional: updateOptional,
        note: updateNote,
        next: single("List blog posts", "#task-blog-list"),
      },
      {
        id: "task-blog-list",
        heading: "List blog posts",
        short: "list",
        purpose: "List blog posts.",
        example: "snicol blog list",
        required: "none",
        optional: listOptional,
        note: listLimit,
        next: single("Get a blog post", "#task-blog-get"),
      },
      {
        id: "task-blog-get",
        heading: "Get a blog post",
        short: "get",
        purpose: "Get one blog post.",
        example: "snicol blog get --slug queueing-theory",
        required: "--id or --slug",
        optional: getOptional,
        next: pair("Create a note", "#task-note-create", ", if you have not already, or ", "Edit a note", "#task-note-update"),
      },
    ],
  },
  {
    id: "note",
    title: "Notes",
    tasks: [
      {
        id: "task-note-create",
        heading: "Create a note",
        short: "create",
        purpose: "Create a note.",
        example: 'snicol note create --title "Pins" --slug pins --body "A private note."',
        required: `--title, --slug, and ${bodyRequired}`,
        optional: "--date, --excerpt, and --json.",
        note: "A key needs the note scope. List and get also need note read. Update also needs note update.",
        next: single("Create a journal entry", "#task-journal-create"),
      },
      {
        id: "task-note-update",
        heading: "Edit a note",
        short: "update",
        purpose: "Change a note that already exists.",
        example: 'snicol note update --slug pins --excerpt "Pins and tags."',
        required: updateRequired,
        optional: updateOptional,
        note: updateNote,
        next: single("List notes", "#task-note-list"),
      },
      {
        id: "task-note-list",
        heading: "List notes",
        short: "list",
        purpose: "List notes.",
        example: "snicol note list",
        required: "none",
        optional: listOptional,
        note: listLimit,
        next: single("Get a note", "#task-note-get"),
      },
      {
        id: "task-note-get",
        heading: "Get a note",
        short: "get",
        purpose: "Get one note.",
        example: "snicol note get --slug pins",
        required: "--id or --slug",
        optional: getOptional,
        next: pair(
          "Create a journal entry",
          "#task-journal-create",
          ", if you have not already, or ",
          "Command reference",
          "#cli-reference",
        ),
      },
    ],
  },
  {
    id: "journal",
    title: "Journal entries",
    tasks: [
      {
        id: "task-journal-create",
        heading: "Create a journal entry",
        short: "create",
        purpose: "Create a journal entry.",
        example: 'snicol journal create --title "Tuesday" --slug tuesday --body "A private entry."',
        required: `--title, --slug, and ${bodyRequired}`,
        optional: "--date, --excerpt, and --json.",
        note: "List and get need the journal scope and journal read. Update needs the journal scope and journal update. Without both, the server returns 403. Journal read and journal update start off.",
        next: pair("Edit a blog post", "#task-blog-update", ", or ", "Get the Now page", "#task-now-get"),
      },
    ],
  },
  {
    id: "now",
    title: "Now",
    tasks: [
      {
        id: "task-now-get",
        heading: "Get the Now page",
        short: "get",
        purpose: "Get the Now page.",
        example: "snicol now get",
        required: "none",
        optional: "--json and --help",
        next: single("Update the Now page", "#task-now-update"),
      },
      {
        id: "task-now-update",
        heading: "Update the Now page",
        short: "update",
        purpose: "Change the Now page.",
        example: 'snicol now update --lede "What I am building." --file now-items.json',
        required: "at least one of --lede, --updated-at-label, or --file",
        optional: "--json and --help",
        note: "--file reads a JSON array of items. Update needs the blog scope and blog update.",
        next: single("Create a Today I Learned note", "#task-til-create"),
      },
    ],
  },
  {
    id: "til",
    title: "Today I Learned",
    tasks: [
      {
        id: "task-til-create",
        heading: "Create a Today I Learned note",
        short: "create",
        purpose: "Create a Today I Learned note.",
        example: 'snicol til create --title "Cache tags" --slug cache-tags --body "Tag the fetch, then expire the tag."',
        required: "--title, --slug, and a body from --body or --file",
        optional: "--link, --link-label, --tags, and --json.",
        note: "A key needs the blog scope. Create publishes the note.",
        next: single("List Today I Learned notes", "#task-til-list"),
      },
      {
        id: "task-til-list",
        heading: "List Today I Learned notes",
        short: "list",
        purpose: "List Today I Learned notes.",
        example: "snicol til list",
        required: "none",
        optional: listOptional,
        note: listLimit,
        next: single("Command reference", "#cli-reference"),
      },
    ],
  },
];

const quickstartLinks: readonly CliTocLink[] = [
  { id: "cli-install", full: "1. Install", short: "Install", ariaLabel: "1. Install" },
  { id: "cli-api-key", full: "2. Get an API key", short: "API key", ariaLabel: "2. Get an API key" },
  { id: "cli-setup", full: "3. Set the environment", short: "Environment", ariaLabel: "3. Set the environment" },
  { id: "cli-first-command", full: "4. Run a first command", short: "First command", ariaLabel: "4. Run a first command" },
];

function taskLinks(family: CliFamilyId): readonly CliTocLink[] {
  const group = cliTaskGroups.find((item) => item.id === family);
  const tasks = group?.tasks ?? [];
  return tasks.map((task) => {
    const command = cliCommands.find((item) => item.family === family && item.args[1] === task.short);
    return {
      id: task.id,
      full: command?.heading ?? task.heading,
      short: task.short,
      ariaLabel: task.heading,
    };
  });
}

function referenceLinks(family: CliFamilyId): readonly CliTocLink[] {
  return cliCommands
    .filter((command) => command.family === family)
    .map((command) => ({
      id: command.id,
      full: command.heading,
      short: command.args[1],
      ariaLabel: command.heading,
    }));
}

export const cliToc: readonly CliTocSection[] = [
  { kind: "links", label: "Quickstart", links: quickstartLinks },
  {
    kind: "groups",
    label: "Tasks",
    groups: cliFamilies.map((family) => ({ label: family.title, links: taskLinks(family.id) })),
  },
  {
    kind: "groups",
    label: "Reference",
    groups: cliFamilies.map((family) => ({ label: family.title, links: referenceLinks(family.id) })),
  },
  {
    kind: "links",
    label: "For agents",
    links: [{ id: "cli-agents", full: "For agents", short: "For agents", ariaLabel: "For agents" }],
  },
];
