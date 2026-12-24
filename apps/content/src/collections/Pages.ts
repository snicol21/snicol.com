import type { Block, CollectionConfig, Field } from "payload";
import { canDeletePosts, canEditPosts, canReadVersions, canUpdatePosts, pagesReadAccess } from "../access";
import {
  rememberPagePublishedBeforeChange,
  revalidatePagesAfterChange,
  revalidatePagesAfterDelete,
} from "../revalidate-pages";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const homePortraitKeys = [
  "profile",
  "couple",
  "gym",
  "family",
  "stadium",
  "fishing",
  "cardshow",
  "pumpkin",
  "desk",
] as const;

export type HomePortraitKey = (typeof homePortraitKeys)[number];

export function isHomePortraitKey(value: unknown): value is HomePortraitKey {
  return homePortraitKeys.some((key) => key === value);
}

const portraitOptions = homePortraitKeys.map((key) => ({ label: key, value: key }));

function photoFields(): Field[] {
  return [
    {
      name: "portrait",
      type: "select",
      options: portraitOptions,
      admin: { description: "A static portrait already on the site." },
    },
    {
      name: "media",
      type: "upload",
      relationTo: "media",
      admin: { description: "Used when no portrait key is set." },
    },
    { name: "alt", type: "text" },
  ];
}

const textBlock: Block = {
  slug: "text",
  labels: { singular: "Text", plural: "Text" },
  fields: [
    { name: "heading", type: "text" },
    { name: "aside", type: "text", admin: { description: "Handwritten note above the body." } },
    { name: "subtitle", type: "text" },
    { name: "meta", type: "text" },
    {
      name: "paragraphs",
      type: "array",
      labels: { singular: "Paragraph", plural: "Paragraphs" },
      fields: [{ name: "text", type: "textarea", required: true }],
    },
    {
      name: "bullets",
      type: "array",
      labels: { singular: "Bullet", plural: "Bullets" },
      fields: [{ name: "text", type: "textarea", required: true }],
    },
    {
      name: "entries",
      type: "array",
      labels: { singular: "Entry", plural: "Entries" },
      fields: [
        { name: "title", type: "text", required: true },
        { name: "organization", type: "text", required: true },
        { name: "meta", type: "text" },
        { name: "body", type: "textarea" },
      ],
    },
  ],
};

const imageBlock: Block = {
  slug: "image",
  labels: { singular: "Image", plural: "Images" },
  fields: [
    {
      name: "images",
      type: "array",
      minRows: 1,
      maxRows: 2,
      labels: { singular: "Image", plural: "Images" },
      fields: [
        ...photoFields(),
        { name: "caption", type: "text" },
        { name: "framed", type: "checkbox", defaultValue: false },
      ],
    },
  ],
};

const ctaBlock: Block = {
  slug: "cta",
  labels: { singular: "Call to action", plural: "Calls to action" },
  fields: [
    { name: "heading", type: "text" },
    { name: "body", type: "textarea" },
    {
      name: "links",
      type: "array",
      labels: { singular: "Link", plural: "Links" },
      fields: [
        { name: "label", type: "text", required: true },
        { name: "href", type: "text", required: true },
        { name: "external", type: "checkbox", defaultValue: false },
      ],
    },
  ],
};

export const Pages: CollectionConfig = {
  slug: "pages",
  labels: { plural: "Pages", singular: "Page" },
  admin: {
    components: {
      Description: "/admin/document#CmsDocumentHeader",
      views: {
        list: {
          Component: "/admin/collection-list#CmsCollectionList",
        },
      },
    },
    defaultColumns: ["title", "slug", "_status"],
    useAsTitle: "title",
  },
  access: {
    create: ({ req }) => canEditPosts(req.user),
    delete: ({ req }) => canDeletePosts(req.user),
    read: ({ req }) => pagesReadAccess(req.user),
    readVersions: ({ req }) => canReadVersions(req.user),
    update: ({ req }) => canUpdatePosts(req.user),
  },
  versions: {
    drafts: true,
  },
  hooks: {
    afterChange: [revalidatePagesAfterChange],
    afterDelete: [revalidatePagesAfterDelete],
    beforeChange: [rememberPagePublishedBeforeChange],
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
    { name: "subtitle", type: "text", admin: { description: "Rendered as the page lede." } },
    { name: "metaDescription", type: "text" },
    {
      name: "leadPhoto",
      type: "group",
      fields: photoFields(),
    },
    {
      name: "sidebarPhoto",
      type: "group",
      fields: photoFields(),
    },
    {
      name: "sections",
      type: "blocks",
      blocks: [textBlock, imageBlock, ctaBlock],
    },
  ],
};
