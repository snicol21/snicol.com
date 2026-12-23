import type { GlobalAfterChangeHook, GlobalConfig } from "payload";
import { usesReadAccess, usesUpdateAccess } from "../access";
import { sendHomeRevalidate } from "../revalidate-home";

function logRevalidateError(detail: { readonly reason?: string }): void {
  console.error({ source: "revalidate-uses", ...detail });
}

const revalidateHomeUses: GlobalAfterChangeHook = ({ doc }) => {
  void sendHomeRevalidate(process.env, globalThis.fetch).catch((error: unknown) => {
    logRevalidateError({ reason: error instanceof Error ? error.name : "Error" });
  });
  return doc;
};

export const Uses: GlobalConfig = {
  slug: "uses",
  label: "Uses",
  access: {
    read: () => usesReadAccess(),
    update: ({ req }) => usesUpdateAccess(req.user),
  },
  hooks: {
    afterChange: [revalidateHomeUses],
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
      name: "groups",
      type: "array",
      labels: { singular: "Group", plural: "Groups" },
      fields: [
        {
          name: "title",
          type: "text",
          required: true,
          admin: { description: "Group heading, such as Software & Stack or Workflow." },
        },
        {
          name: "items",
          type: "array",
          labels: { singular: "Item", plural: "Items" },
          fields: [
            { name: "name", type: "text", required: true },
            { name: "description", type: "textarea", required: true },
            { name: "href", type: "text" },
          ],
        },
      ],
    },
  ],
};
