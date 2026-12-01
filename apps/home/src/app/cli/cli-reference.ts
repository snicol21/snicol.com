/** Copy taken from `snicol --help` and packages/content/README.md. --help wins when they differ. */

export const cliDescription =
  "snicol creates, updates, lists, and gets blog posts, notes, and journal entries on snicol.com.";

export const cliInstall = "pnpm install\nnode packages/content/src/bin.ts --help";

export const cliEnv = "export SNICOL_CONTENT_URL=https://snicol.com\nexport SNICOL_CONTENT_TOKEN=sk_live_xxx";

export const cliLocalUrl = "http://127.0.0.1:3004";

export type CliFlag = {
  readonly syntax: string;
  readonly detail: string;
};

export type CliCommandDoc = {
  readonly id: string;
  readonly args: readonly [string, string];
  readonly family: "blog" | "note" | "journal";
  readonly heading: string;
  readonly purpose: string;
  readonly usage: string;
  readonly flags: readonly CliFlag[];
  readonly note?: string;
  readonly example?: string;
};

const helpFlag: CliFlag = { syntax: "--help", detail: "" };
const idFlag: CliFlag = { syntax: "--id <id>", detail: "Numeric id, from list or get." };
const slugFlag: CliFlag = { syntax: "--slug <slug>", detail: "Lowercase letters, numbers, and hyphens." };
const titleCreate: CliFlag = { syntax: "--title <text>", detail: "Required for create." };
const bodyCreate = (detail: string): CliFlag => ({ syntax: "--body <text>", detail });
const journalRefusal = "API keys cannot run this command on journal entries. The server returns 403.";
const updateNote =
  "Pass --id or the current --slug, and at least one field to change. To change the slug, pass --id and the new --slug.";
const listLimit = "list prints at most 100 results.";

const updateFlags: readonly CliFlag[] = [
  { syntax: "--title <text>", detail: "" },
  slugFlag,
  { syntax: "--excerpt <text>", detail: "" },
  { syntax: "--body <text>", detail: "" },
  idFlag,
  helpFlag,
];

export const cliFamilies = [
  {
    id: "blog",
    title: "Blog posts",
    kind: "a post",
    scope: ["An API key with the blog scope can create, update, list, and get posts."],
  },
  {
    id: "note",
    title: "Notes",
    kind: "a note",
    scope: ["An API key with the note scope can create, update, list, and get notes."],
  },
  {
    id: "journal",
    title: "Journal entries",
    kind: "a journal entry",
    scope: [
      "An API key with the journal scope can create a journal entry.",
      "API keys cannot list, get, or update journal entries. The server returns 403.",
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
    usage: "snicol blog create --title <text> --slug <slug> --excerpt <text> --body <text>",
    flags: [
      titleCreate,
      slugFlag,
      { syntax: "--excerpt <text>", detail: "Required for a blog post." },
      bodyCreate("Required for create. The post text."),
      helpFlag,
    ],
    note: "--excerpt is required for a blog post. --body is the post text.",
    example:
      'snicol blog create --title "Queueing theory" --slug queueing-theory --excerpt "Why queues grow." --body "The first paragraph."',
  },
  {
    id: "snicol-blog-update",
    args: ["blog", "update"],
    family: "blog",
    heading: "snicol blog update",
    purpose: "Update a blog post.",
    usage:
      "snicol blog update (--id <id> | --slug <slug>) [--title <text>] [--slug <slug>] [--excerpt <text>] [--body <text>]",
    flags: updateFlags,
    note: updateNote,
    example: 'snicol blog update --slug queueing-theory --title "Queueing"',
  },
  {
    id: "snicol-blog-list",
    args: ["blog", "list"],
    family: "blog",
    heading: "snicol blog list",
    purpose: "List blog posts.",
    usage: "snicol blog list",
    flags: [helpFlag],
    note: listLimit,
    example: "snicol blog list",
  },
  {
    id: "snicol-blog-get",
    args: ["blog", "get"],
    family: "blog",
    heading: "snicol blog get",
    purpose: "Get a blog post.",
    usage: "snicol blog get (--id <id> | --slug <slug>)",
    flags: [idFlag, slugFlag, helpFlag],
    example: "snicol blog get --slug queueing-theory",
  },
  {
    id: "snicol-note-create",
    args: ["note", "create"],
    family: "note",
    heading: "snicol note create",
    purpose: "Create a note.",
    usage: "snicol note create --title <text> --slug <slug> --body <text>",
    flags: [
      titleCreate,
      slugFlag,
      { syntax: "--excerpt <text>", detail: "Optional." },
      bodyCreate("Required for create. The note text."),
      helpFlag,
    ],
    note: "--excerpt is optional. --body is the note text.",
    example: 'snicol note create --title "Pins" --slug pins --body "A private note."',
  },
  {
    id: "snicol-note-update",
    args: ["note", "update"],
    family: "note",
    heading: "snicol note update",
    purpose: "Update a note.",
    usage:
      "snicol note update (--id <id> | --slug <slug>) [--title <text>] [--slug <slug>] [--excerpt <text>] [--body <text>]",
    flags: updateFlags,
    note: updateNote,
    example: 'snicol note update --slug pins --excerpt "Pins and tags."',
  },
  {
    id: "snicol-note-list",
    args: ["note", "list"],
    family: "note",
    heading: "snicol note list",
    purpose: "List notes.",
    usage: "snicol note list",
    flags: [helpFlag],
    note: listLimit,
    example: "snicol note list",
  },
  {
    id: "snicol-note-get",
    args: ["note", "get"],
    family: "note",
    heading: "snicol note get",
    purpose: "Get a note.",
    usage: "snicol note get (--id <id> | --slug <slug>)",
    flags: [idFlag, slugFlag, helpFlag],
    example: "snicol note get --slug pins",
  },
  {
    id: "snicol-journal-create",
    args: ["journal", "create"],
    family: "journal",
    heading: "snicol journal create",
    purpose: "Create a journal entry.",
    usage: "snicol journal create --title <text> --slug <slug> --body <text>",
    flags: [
      titleCreate,
      slugFlag,
      { syntax: "--excerpt <text>", detail: "Optional." },
      bodyCreate("Required for create. The entry text."),
      helpFlag,
    ],
    note: "--excerpt is optional. --body is the entry text.",
    example: 'snicol journal create --title "Tuesday" --slug tuesday --body "A private entry."',
  },
  {
    id: "snicol-journal-update",
    args: ["journal", "update"],
    family: "journal",
    heading: "snicol journal update",
    purpose: "Update a journal entry.",
    usage:
      "snicol journal update (--id <id> | --slug <slug>) [--title <text>] [--slug <slug>] [--excerpt <text>] [--body <text>]",
    flags: updateFlags,
    note: journalRefusal,
  },
  {
    id: "snicol-journal-list",
    args: ["journal", "list"],
    family: "journal",
    heading: "snicol journal list",
    purpose: "List journal entries.",
    usage: "snicol journal list",
    flags: [helpFlag],
    note: journalRefusal,
  },
  {
    id: "snicol-journal-get",
    args: ["journal", "get"],
    family: "journal",
    heading: "snicol journal get",
    purpose: "Get a journal entry.",
    usage: "snicol journal get (--id <id> | --slug <slug>)",
    flags: [idFlag, slugFlag, helpFlag],
    note: journalRefusal,
  },
];
