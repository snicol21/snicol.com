import path from "node:path";
import { fileURLToPath } from "node:url";
import type { CollectionConfig } from "payload";
import { adminOnly, canEditPosts, mediaReadAccess } from "../access";

const mediaDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../media");

export const Media: CollectionConfig = {
  slug: "media",
  admin: {
    components: {
      views: {
        edit: {
          root: {
            Component: "/admin/document#CmsDocumentView",
          },
        },
        list: {
          Component: "/admin/collection-list#CmsCollectionList",
        },
      },
    },
  },
  access: {
    create: ({ req }) => canEditPosts(req.user),
    delete: ({ req }) => adminOnly(req.user),
    read: (args) => mediaReadAccess(args),
    update: ({ req }) => canEditPosts(req.user),
  },
  upload: {
    mimeTypes: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif"],
    staticDir: mediaDir,
  },
  fields: [{ name: "alt", type: "text", required: true }],
};
