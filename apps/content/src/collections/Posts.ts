import type { CollectionBeforeChangeHook, CollectionConfig } from "payload";
import { canDeletePosts, canEditPosts, canReadVersions, canUpdatePosts, postsReadAccess } from "../access";
import { rememberBlogSlugBeforeChange } from "../revalidate-blog";
import {
  rememberPublishedBeforeChange,
  revalidateHomeAfterChange,
  revalidateHomeAfterDelete,
} from "../revalidate-home";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const stampPublishedAt: CollectionBeforeChangeHook = ({ data, originalDoc }) => {
  if (!data) return data;
  const publishedAt = data.publishedAt ?? originalDoc?.publishedAt;
  if (data._status === "published" && !publishedAt) {
    return { ...data, publishedAt: new Date().toISOString() };
  }
  return data;
};

export const Posts: CollectionConfig = {
  slug: "posts",
  admin: {
    components: {
      Description: "/admin/document#CmsDocumentHeader",
      views: {
        list: {
          Component: "/admin/collection-list#CmsCollectionList",
        },
      },
    },
    defaultColumns: ["title", "_status", "publishedAt", "viewPost"],
    useAsTitle: "title",
  },
  access: {
    create: ({ req }) => canEditPosts(req.user),
    delete: ({ req }) => canDeletePosts(req.user),
    read: ({ req }) => postsReadAccess(req.user),
    readVersions: ({ req }) => canReadVersions(req.user),
    update: ({ req }) => canUpdatePosts(req.user),
  },
  versions: {
    drafts: true,
  },
  hooks: {
    afterChange: [revalidateHomeAfterChange],
    afterDelete: [revalidateHomeAfterDelete],
    beforeChange: [rememberPublishedBeforeChange, rememberBlogSlugBeforeChange, stampPublishedAt],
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
    { name: "excerpt", type: "textarea", required: true },
    { name: "author", type: "text" },
    { name: "content", type: "richText", required: true },
    {
      name: "publishedAt",
      type: "date",
      admin: {
        date: { pickerAppearance: "dayAndTime" },
        position: "sidebar",
      },
    },
    { name: "tags", type: "text", hasMany: true },
    { name: "cover", type: "upload", relationTo: "media" },
    {
      name: "viewPost",
      type: "ui",
      label: "View post",
      admin: {
        components: {
          Cell: "/admin/view-post#ViewPostCell",
        },
      },
    },
  ],
};
