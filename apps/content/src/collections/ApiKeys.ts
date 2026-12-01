import type { CollectionBeforeValidateHook, CollectionConfig } from "payload";
import { adminOnly } from "../access";
import { requestContextReadsHash } from "../agent-auth";
import { apiKeyScopes, isApiKeyScope, mintApiKey } from "../api-key";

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
    return {
      ...next,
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
    description: "The secret is shown once, after you save a new key. Check Revoked and save to refuse the key.",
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
      admin: { readOnly: true, description: "A short label for this key. It is not a secret." },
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
        description: "Journal allows create only. Blog and note allow create, update, list, and get.",
      },
      validate: (value: unknown) =>
        Array.isArray(value) && value.length > 0 && value.every(isApiKeyScope) ? true : "Choose a scope.",
    },
    {
      name: "revoked",
      type: "checkbox",
      defaultValue: false,
      admin: { description: "A revoked key receives 401 on every call. Revocation stays on." },
    },
    {
      name: "token",
      type: "text",
      virtual: true,
      admin: {
        readOnly: true,
        description: "Copy this key after you save. It is shown once.",
        components: {
          Field: "/admin/api-key-token#ApiKeyTokenField",
        },
      },
    },
  ],
};
