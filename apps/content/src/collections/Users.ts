import type { CollectionConfig } from "payload";
import { adminOnly, canAccessAdmin, usersReadAccess } from "../access";
import { apiKeyStrategy } from "../auth/api-key-strategy";
import { snicolSessionStrategy } from "../auth/strategy";

export const Users: CollectionConfig = {
  slug: "users",
  admin: {
    components: {
      Description: "/admin/document#CmsDocumentHeader",
      views: {
        list: {
          Component: "/admin/collection-list#CmsCollectionList",
        },
      },
    },
    useAsTitle: "name",
  },
  auth: {
    disableLocalStrategy: true,
    strategies: [apiKeyStrategy, snicolSessionStrategy],
  },
  access: {
    admin: ({ req }) => canAccessAdmin(req.user),
    create: ({ req }) => adminOnly(req.user),
    delete: ({ req }) => adminOnly(req.user),
    read: ({ req }) => usersReadAccess(req.user),
    update: ({ req }) => adminOnly(req.user),
  },
  fields: [
    { name: "name", type: "text", required: true },
    { name: "email", type: "email", required: true, unique: true },
    {
      name: "sub",
      type: "text",
      required: true,
      unique: true,
      index: true,
      admin: { readOnly: true },
    },
    {
      name: "roles",
      type: "select",
      hasMany: true,
      required: true,
      defaultValue: ["viewer"],
      options: [
        { label: "Admin", value: "admin" },
        { label: "Editor", value: "editor" },
        { label: "Viewer", value: "viewer" },
      ],
    },
  ],
};
