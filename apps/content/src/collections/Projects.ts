import type { CollectionBeforeChangeHook, CollectionConfig } from "payload";
import { canDeletePosts, canEditPosts, canReadVersions, canUpdatePosts, projectsReadAccess } from "../access";
import {
  rememberProjectPublishedBeforeChange,
  revalidatePortfolioAfterChange,
  revalidatePortfolioAfterDelete,
} from "../revalidate-portfolio";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const projectMotifIds = [
  "automated-insights",
  "design-system",
  "admin-console",
  "clabsi",
  "hcposh",
  "snicol-com",
  "nicol-family-story",
  "leisel-rose",
] as const;

export type ProjectMotifId = (typeof projectMotifIds)[number];

const fallbackMotif: ProjectMotifId = "automated-insights";

export function isProjectMotifId(value: unknown): value is ProjectMotifId {
  return projectMotifIds.some((id) => id === value);
}

export function motifForProject(motif: unknown, slug: unknown): ProjectMotifId {
  if (isProjectMotifId(motif)) return motif;
  if (isProjectMotifId(slug)) return slug;
  return fallbackMotif;
}

const fillMotif: CollectionBeforeChangeHook = ({ data }) => {
  if (!data) return data;
  return { ...data, motif: motifForProject(data.motif, data.slug) };
};

export const Projects: CollectionConfig = {
  slug: "projects",
  labels: { plural: "Projects", singular: "Project" },
  admin: {
    components: {
      Description: "/admin/document#CmsDocumentHeader",
      views: {
        list: {
          Component: "/admin/collection-list#CmsCollectionList",
        },
      },
    },
    defaultColumns: ["title", "slug", "sortOrder", "_status"],
    useAsTitle: "title",
  },
  access: {
    create: ({ req }) => canEditPosts(req.user),
    delete: ({ req }) => canDeletePosts(req.user),
    read: ({ req }) => projectsReadAccess(req.user),
    readVersions: ({ req }) => canReadVersions(req.user),
    update: ({ req }) => canUpdatePosts(req.user),
  },
  versions: {
    drafts: true,
  },
  hooks: {
    afterChange: [revalidatePortfolioAfterChange],
    afterDelete: [revalidatePortfolioAfterDelete],
    beforeChange: [rememberProjectPublishedBeforeChange, fillMotif],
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
    {
      name: "sortOrder",
      type: "number",
      defaultValue: 0,
      admin: { position: "sidebar" },
    },
    { name: "label", type: "text", required: true },
    { name: "summary", type: "textarea", required: true },
    { name: "did", type: "textarea", required: true },
    {
      name: "motif",
      type: "select",
      options: projectMotifIds.map((id) => ({ label: id, value: id })),
    },
    { name: "builtWith", type: "text", hasMany: true },
    {
      name: "readMore",
      type: "array",
      labels: { singular: "Link", plural: "Read more" },
      fields: [
        { name: "title", type: "text", required: true },
        { name: "href", type: "text", required: true },
      ],
    },
    {
      name: "link",
      type: "group",
      fields: [
        { name: "title", type: "text" },
        { name: "href", type: "text" },
      ],
    },
  ],
};
