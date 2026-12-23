import type { CollectionBeforeChangeHook, CollectionConfig } from "payload";
import { canDeletePosts, canEditPosts, canReadVersions, canUpdatePosts, tilReadAccess } from "../access";
import { revalidateTilAfterChange, revalidateTilAfterDelete } from "../revalidate-til";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const stampPublishedAt: CollectionBeforeChangeHook = ({ data, originalDoc }) => {
  if (!data) return data;
  const publishedAt = data.publishedAt ?? originalDoc?.publishedAt;
  if (data._status === "published" && !publishedAt) {
    return { ...data, publishedAt: new Date().toISOString() };
  }
  return data;
};

export const Til: CollectionConfig = {
  slug: "til",
  labels: { plural: "Today I Learned", singular: "Quick note" },
  admin: {
    components: {
      Description: "/admin/document#CmsDocumentHeader",
      views: {
        list: {
          Component: "/admin/collection-list#CmsCollectionList",
        },
      },
    },
    defaultColumns: ["title", "_status", "publishedAt"],
    useAsTitle: "title",
  },
  access: {
    create: ({ req }) => canEditPosts(req.user),
    delete: ({ req }) => canDeletePosts(req.user),
    read: ({ req }) => tilReadAccess(req.user),
    readVersions: ({ req }) => canReadVersions(req.user),
    update: ({ req }) => canUpdatePosts(req.user),
  },
  versions: {
    drafts: true,
  },
  hooks: {
    afterChange: [revalidateTilAfterChange],
    afterDelete: [revalidateTilAfterDelete],
    beforeChange: [stampPublishedAt],
  },
  fields: [
    { name: "title", type: "text", required: true },
    {
      name: "slug",
      type: "text",
      required: true,
      unique: true,
      index: true,
      admin: { position: "sidebar" },
      validate: (value: unknown) =>
        typeof value === "string" && slugPattern.test(value) ? true : "Use lowercase letters, numbers, and hyphens.",
    },
    { name: "body", type: "textarea", required: true },
    { name: "link", type: "text" },
    { name: "linkLabel", type: "text" },
    { name: "tags", type: "text", hasMany: true },
    {
      name: "publishedAt",
      type: "date",
      admin: {
        date: { pickerAppearance: "dayAndTime" },
        position: "sidebar",
      },
    },
  ],
};
