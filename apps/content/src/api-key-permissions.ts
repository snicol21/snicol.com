export const apiKeyPermissionCollections = ["blog", "note", "journal"] as const;

export type ApiKeyPermissionCollection = (typeof apiKeyPermissionCollections)[number];

export const apiKeyPermissionOperations = ["read", "update"] as const;

export type ApiKeyPermissionOperation = (typeof apiKeyPermissionOperations)[number];

export type ApiKeyPermissions = {
  readonly [Collection in ApiKeyPermissionCollection]: {
    readonly [Operation in ApiKeyPermissionOperation]: boolean;
  };
};

/** Defaults for a key created after the permission columns exist. */
export const newApiKeyPermissions = {
  blog: { read: true, update: true },
  note: { read: true, update: true },
  journal: { read: false, update: false },
} as const satisfies ApiKeyPermissions;

export const apiKeyPermissionsIntro =
  "Read is list and get. Update changes an existing entry. Both need the scope above and the toggle. Create still follows the scopes above. A new key can read and update blog posts and notes when those scopes are on. Journal read and journal update start off.";

export const offForNewKey = "Off for a new key.";

type PermissionField = {
  readonly name: "blogRead" | "blogUpdate" | "journalRead" | "journalUpdate" | "noteRead" | "noteUpdate";
  readonly operation: ApiKeyPermissionOperation;
  readonly label: "Read" | "Update";
  readonly description: string;
  readonly defaultValue: boolean;
};

export type ApiKeyPermissionGroup = {
  readonly id: ApiKeyPermissionCollection;
  readonly heading: "Blog" | "Journal" | "Notes";
  readonly uiName: "blogPermissions" | "journalPermissions" | "notePermissions";
  readonly fields: readonly [PermissionField, PermissionField];
};

export const apiKeyPermissionCatalog = [
  {
    id: "blog",
    heading: "Blog",
    uiName: "blogPermissions",
    fields: [
      {
        name: "blogRead",
        operation: "read",
        label: "Read",
        description: "List and get blog posts. Needs the blog scope.",
        defaultValue: true,
      },
      {
        name: "blogUpdate",
        operation: "update",
        label: "Update",
        description: "Update blog posts. Needs the blog scope.",
        defaultValue: true,
      },
    ],
  },
  {
    id: "note",
    heading: "Notes",
    uiName: "notePermissions",
    fields: [
      {
        name: "noteRead",
        operation: "read",
        label: "Read",
        description: "List and get notes. Needs the note scope.",
        defaultValue: true,
      },
      {
        name: "noteUpdate",
        operation: "update",
        label: "Update",
        description: "Update notes. Needs the note scope.",
        defaultValue: true,
      },
    ],
  },
  {
    id: "journal",
    heading: "Journal",
    uiName: "journalPermissions",
    fields: [
      {
        name: "journalRead",
        operation: "read",
        label: "Read",
        description: "List and get journal entries. Needs the journal scope.",
        defaultValue: false,
      },
      {
        name: "journalUpdate",
        operation: "update",
        label: "Update",
        description: "Update journal entries. Needs the journal scope.",
        defaultValue: false,
      },
    ],
  },
] as const satisfies readonly ApiKeyPermissionGroup[];

export function isApiKeyPermissions(value: unknown): value is ApiKeyPermissions {
  if (typeof value !== "object" || value === null) return false;
  for (const group of apiKeyPermissionCatalog) {
    if (!Object.hasOwn(value, group.id)) return false;
    const entry = Object.getOwnPropertyDescriptor(value, group.id)?.value;
    if (typeof entry !== "object" || entry === null) return false;
    for (const field of group.fields) {
      if (!Object.hasOwn(entry, field.operation)) return false;
      if (typeof Object.getOwnPropertyDescriptor(entry, field.operation)?.value !== "boolean") return false;
    }
  }
  return true;
}

function permissionFlag(doc: object, name: string): boolean | undefined {
  if (!Object.hasOwn(doc, name)) return false;
  const value = Object.getOwnPropertyDescriptor(doc, name)?.value;
  if (value == null) return false;
  if (typeof value !== "boolean") return undefined;
  return value;
}

/** Flat checkbox columns in, nested permissions out. A non-boolean column rejects the row. */
export function permissionsFromDoc(doc: object): ApiKeyPermissions | undefined {
  const flags: Partial<Record<PermissionField["name"], boolean>> = {};
  for (const group of apiKeyPermissionCatalog) {
    for (const field of group.fields) {
      const flag = permissionFlag(doc, field.name);
      if (flag === undefined) return undefined;
      flags[field.name] = flag;
    }
  }
  const blogRead = flags.blogRead;
  const blogUpdate = flags.blogUpdate;
  const noteRead = flags.noteRead;
  const noteUpdate = flags.noteUpdate;
  const journalRead = flags.journalRead;
  const journalUpdate = flags.journalUpdate;
  if (
    blogRead === undefined ||
    blogUpdate === undefined ||
    noteRead === undefined ||
    noteUpdate === undefined ||
    journalRead === undefined ||
    journalUpdate === undefined
  ) {
    return undefined;
  }
  return {
    blog: { read: blogRead, update: blogUpdate },
    note: { read: noteRead, update: noteUpdate },
    journal: { read: journalRead, update: journalUpdate },
  };
}
