import type { GlobalAfterChangeHook, GlobalConfig } from "payload";
import { nowReadAccess, nowUpdateAccess } from "../access";
import { sendHomeRevalidate } from "../revalidate-home";

function logRevalidateError(detail: { readonly reason?: string }): void {
  console.error({ source: "revalidate-now", ...detail });
}

const revalidateHomeNow: GlobalAfterChangeHook = ({ doc }) => {
  void sendHomeRevalidate(process.env, globalThis.fetch).catch((error: unknown) => {
    logRevalidateError({ reason: error instanceof Error ? error.name : "Error" });
  });
  return doc;
};

export const Now: GlobalConfig = {
  slug: "now",
  label: "Now",
  access: {
    read: () => nowReadAccess(),
    update: ({ req }) => nowUpdateAccess(req.user),
  },
  hooks: {
    afterChange: [revalidateHomeNow],
  },
  fields: [
    {
      name: "lede",
      type: "textarea",
      required: true,
    },
    {
      name: "updatedAtLabel",
      type: "text",
      admin: {
        description: 'Shown as the "Last updated" line. Leave blank to use the save date.',
      },
    },
    {
      name: "items",
      type: "array",
      labels: { singular: "Item", plural: "Items" },
      fields: [
        {
          name: "category",
          type: "text",
          admin: { description: "Optional eyebrow, such as Building, Reading, or Focused on." },
        },
        { name: "title", type: "text", required: true },
        { name: "body", type: "textarea", required: true },
        { name: "href", type: "text" },
        { name: "linkLabel", type: "text" },
      ],
    },
  ],
};
