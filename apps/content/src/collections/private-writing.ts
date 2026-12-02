import type { CollectionConfig } from "payload";
import {
  journalAdminAccess,
  journalCreateAccess,
  journalReadAccess,
  journalUpdateAccess,
  notesCreateAccess,
  notesDeleteAccess,
  notesReadAccess,
  notesUpdateAccess,
} from "../access";
import { entryDateField } from "../entry-date";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function writingCollection(options: {
  readonly access: CollectionConfig["access"];
  readonly plural: string;
  readonly singular: string;
  readonly slug: "journal" | "notes";
}): CollectionConfig {
  return {
    slug: options.slug,
    labels: { plural: options.plural, singular: options.singular },
    admin: {
      components: {
        Description: "/admin/document#CmsDocumentHeader",
        views: {
          list: {
            Component: "/admin/collection-list#CmsCollectionList",
          },
        },
      },
      defaultColumns: ["title", "slug", "updatedAt"],
      useAsTitle: "title",
    },
    access: options.access,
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
      { name: "excerpt", type: "textarea" },
      entryDateField(),
      { name: "content", type: "richText", required: true },
      { name: "cover", type: "upload", relationTo: "media" },
    ],
  };
}

export const Notes: CollectionConfig = writingCollection({
  slug: "notes",
  singular: "Note",
  plural: "Notes",
  access: {
    create: ({ req }) => notesCreateAccess(req.user),
    delete: ({ req }) => notesDeleteAccess(req.user),
    read: ({ req }) => notesReadAccess(req.user),
    update: ({ req }) => notesUpdateAccess(req.user),
  },
});

export const Journal: CollectionConfig = writingCollection({
  slug: "journal",
  singular: "Journal entry",
  plural: "Journal",
  access: {
    create: ({ req }) => journalCreateAccess(req.user),
    delete: ({ req }) => journalAdminAccess(req.user),
    read: ({ req }) => journalReadAccess(req.user),
    update: ({ req }) => journalUpdateAccess(req.user),
  },
});
