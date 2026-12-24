import type { GlobalAfterChangeHook, GlobalConfig } from "payload";
import { resumeReadAccess, resumeUpdateAccess } from "../access";
import { sendHomeRevalidate } from "../revalidate-home";

function logRevalidateError(detail: { readonly reason?: string }): void {
  console.error({ source: "revalidate-resume", ...detail });
}

const revalidateHomeResume: GlobalAfterChangeHook = ({ doc }) => {
  void sendHomeRevalidate(process.env, globalThis.fetch).catch((error: unknown) => {
    logRevalidateError({ reason: error instanceof Error ? error.name : "Error" });
  });
  return doc;
};

const roleFields = [
  { name: "title", type: "text" as const, required: true },
  { name: "company", type: "text" as const, required: true },
  { name: "meta", type: "text" as const, required: true },
  {
    name: "bullets",
    type: "array" as const,
    labels: { singular: "Bullet", plural: "Bullets" },
    fields: [{ name: "text", type: "textarea" as const, required: true }],
  },
];

export const Resume: GlobalConfig = {
  slug: "resume",
  label: "Resume",
  access: {
    read: () => resumeReadAccess(),
    update: ({ req }) => resumeUpdateAccess(req.user),
  },
  hooks: {
    afterChange: [revalidateHomeResume],
  },
  fields: [
    {
      name: "tagline",
      type: "text",
      required: true,
    },
    {
      name: "summary",
      type: "textarea",
      required: true,
    },
    {
      name: "pdfUrl",
      type: "text",
      admin: {
        description: "Leave blank to use /resume.pdf.",
      },
    },
    {
      name: "skills",
      type: "textarea",
      required: true,
    },
    {
      name: "experience",
      type: "array",
      labels: { singular: "Role", plural: "Experience" },
      fields: roleFields,
    },
    {
      name: "education",
      type: "array",
      labels: { singular: "Line", plural: "Education" },
      fields: [{ name: "line", type: "text", required: true }],
    },
    {
      name: "publications",
      type: "array",
      labels: { singular: "Publication", plural: "Publications" },
      fields: [
        { name: "title", type: "text", required: true },
        { name: "venue", type: "text", required: true },
        { name: "url", type: "text", required: true },
        {
          name: "bullets",
          type: "array",
          labels: { singular: "Bullet", plural: "Bullets" },
          fields: [{ name: "text", type: "textarea", required: true }],
        },
      ],
    },
    {
      name: "volunteering",
      type: "array",
      labels: { singular: "Role", plural: "Volunteering" },
      fields: roleFields,
    },
  ],
};
