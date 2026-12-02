import type { CheckboxField, CollectionBeforeValidateHook, CollectionConfig, UIField } from "payload";
import { adminOnly } from "../access";
import { requestContextReadsHash } from "../agent-auth";
import { apiKeyScopes, isApiKeyScope, mintApiKey } from "../api-key";
import { apiKeyPermissionCatalog, type ApiKeyPermissionGroup } from "../api-key-permissions";

const permissionField = "/admin/api-key-permissions#ApiKeyPermissionField";

function permissionCheckbox(field: ApiKeyPermissionGroup["fields"][number]): CheckboxField {
  return {
    name: field.name,
    type: "checkbox",
    label: field.label,
    defaultValue: field.defaultValue,
    admin: {
      description: field.description,
      components: { Field: permissionField },
    },
  };
}

function permissionHeading(group: ApiKeyPermissionGroup): UIField {
  return {
    name: group.uiName,
    type: "ui",
    label: group.heading,
    admin: {
      components: { Field: "/admin/api-key-permissions#ApiKeyPermissionCollection" },
    },
  };
}

const permissionFields: CollectionConfig["fields"] = [
  {
    name: "keyPermissions",
    type: "ui",
    admin: {
      components: { Field: "/admin/api-key-permissions#ApiKeyPermissionsIntro" },
    },
  },
  ...apiKeyPermissionCatalog.flatMap((group) => [permissionHeading(group), ...group.fields.map(permissionCheckbox)]),
];

const plaintextKey = "apiKeyPlaintext";

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  return { ...value };
}

const prepareKey: CollectionBeforeValidateHook = ({ data, operation, originalDoc, req }) => {
  const next = record(data);
  delete next.token;
  if (operation === "create") {
    const minted = mintApiKey();
    req.context[plaintextKey] = minted.token;
    const permissions: Record<string, boolean> = {};
    for (const group of apiKeyPermissionCatalog) {
      for (const field of group.fields) {
        const current = next[field.name];
        permissions[field.name] = typeof current === "boolean" ? current : field.defaultValue;
      }
    }
    return {
      ...next,
      ...permissions,
      prefix: minted.prefix,
      revoked: false,
      tokenHash: minted.tokenHash,
    };
  }
  const previous = record(originalDoc);
  return {
    ...next,
    prefix: previous.prefix,
    revoked: previous.revoked === true ? true : next.revoked === true,
    tokenHash: previous.tokenHash,
  };
};

export const ApiKeys: CollectionConfig = {
  slug: "api-keys",
  labels: { plural: "API keys", singular: "API key" },
  admin: {
    components: {
      Description: "/admin/document#CmsDocumentHeader",
      views: {
        list: {
          Component: "/admin/collection-list#CmsCollectionList",
        },
      },
    },
    defaultColumns: ["name", "prefix", "scopes", "revoked"],
    description: "The key is shown once, after you save a new key. To revoke a key, choose Revoke and save.",
    useAsTitle: "name",
  },
  access: {
    create: ({ req }) => adminOnly(req.user),
    delete: ({ req }) => adminOnly(req.user),
    read: ({ req }) => adminOnly(req.user),
    update: ({ req }) => adminOnly(req.user),
  },
  hooks: {
    afterChange: [
      ({ doc, operation, req }) => {
        if (operation !== "create") return doc;
        const token = req.context[plaintextKey];
        delete req.context[plaintextKey];
        if (typeof token !== "string") return doc;
        return { ...doc, token };
      },
    ],
    beforeValidate: [prepareKey],
  },
  fields: [
    { name: "name", type: "text", required: true },
    {
      name: "prefix",
      type: "text",
      required: true,
      index: true,
      admin: {
        condition: (_data, _sibling, { operation }) => operation === "update",
        description: "A short label for this key.",
        readOnly: true,
      },
    },
    {
      name: "tokenHash",
      type: "text",
      required: true,
      unique: true,
      index: true,
      admin: { hidden: true, readOnly: true },
      access: {
        read: ({ req }) => requestContextReadsHash(req),
        update: () => false,
      },
    },
    {
      name: "scopes",
      type: "select",
      hasMany: true,
      required: true,
      options: apiKeyScopes.map((scope) => ({ label: scope, value: scope })),
      admin: {
        description: "Create follows this list. Choose at least one. Read and update need this scope and the toggle below.",
      },
      validate: (value: unknown) =>
        Array.isArray(value) && value.length > 0 && value.every(isApiKeyScope) ? true : "Choose a scope.",
    },
    ...permissionFields,
    {
      name: "revoked",
      type: "checkbox",
      defaultValue: false,
      label: "Status",
      admin: {
        condition: (_data, _sibling, { operation }) => operation === "update",
        description: "You cannot undo a revoke.",
        components: {
          Cell: "/admin/api-key-revoke#ApiKeyStatusCell",
          Field: "/admin/api-key-revoke#ApiKeyRevokeField",
        },
      },
    },
    {
      name: "token",
      type: "text",
      virtual: true,
      admin: {
        components: {
          Field: "/admin/api-key-token#ApiKeyTokenField",
        },
      },
    },
  ],
};
